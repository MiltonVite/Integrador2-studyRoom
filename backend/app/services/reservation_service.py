from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.models.reservation import Reservation, ReservationStatus, ReservationOrigin, ReservationMember
from app.models.room import Room, RoomStatus
from app.models.user import User, Role
from app.core.security import get_password_hash
from app.models.alert import SystemConfig
from app.schemas.reservation import ReservationCreate
from app.services.queue_service import QueueService

class ReservationService:
    @staticmethod
    def create_reservation(db: Session, res_in: ReservationCreate, current_user_id: int) -> Reservation:
        # 1. Validar existencia de sala
        sala = db.query(Room).filter(Room.id == res_in.sala_id, Room.eliminado_en.is_(None)).first()
        if not sala or not sala.esta_activa:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="La sala seleccionada no existe o se encuentra inactiva."
            )

        # 2. Validar que sala no esté en mantenimiento o deshabilitada
        if sala.estado and sala.estado.codigo in ["MANTENIMIENTO", "DESHABILITADA"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"La sala no está disponible para reservas (Estado actual: {sala.estado.nombre})."
            )

        # 3. Validar aforo mínimo y máximo
        if res_in.cantidad_integrantes < sala.capacidad_minima:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"El número de integrantes ({res_in.cantidad_integrantes}) es menor al aforo mínimo de la sala ({sala.capacidad_minima})."
            )
        if res_in.cantidad_integrantes > sala.capacidad_maxima:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"El número de integrantes ({res_in.cantidad_integrantes}) excede la capacidad máxima de la sala ({sala.capacidad_maxima})."
            )

        # 4. Validar coherencia de fechas y horas (normalizando zonas horarias)
        h_inicio = res_in.hora_inicio.replace(tzinfo=None) if res_in.hora_inicio.tzinfo else res_in.hora_inicio
        h_fin = res_in.hora_fin.replace(tzinfo=None) if res_in.hora_fin.tzinfo else res_in.hora_fin

        if h_fin <= h_inicio:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La hora de fin debe ser posterior a la hora de inicio."
            )

        # 5. Validar duración máxima según configuraciones del sistema
        config_max_dur = db.query(SystemConfig).filter(SystemConfig.clave == "DURACION_MAX_MINUTOS").first()
        max_minutos = int(config_max_dur.valor) if config_max_dur and config_max_dur.valor.isdigit() else 120
        duracion_minutos = (h_fin - h_inicio).total_seconds() / 60

        if duracion_minutos > max_minutos:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"La duración solicitada ({int(duracion_minutos)} min) excede el tiempo máximo permitido de {max_minutos} minutos."
            )

        # 6. Validar solapamiento / conflicto de horarios en la misma sala
        estado_cancelada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "CANCELADA").first()
        estado_liberada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "LIBERADA_AUTOMATICA").first()
        estado_completada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "COMPLETADA").first()
        
        estados_inactivos = [e.id for e in [estado_cancelada, estado_liberada, estado_completada] if e is not None]

        conflicto = db.query(Reservation).filter(
            Reservation.sala_id == res_in.sala_id,
            Reservation.eliminado_en.is_(None),
            ~Reservation.estado_id.in_(estados_inactivos),
            Reservation.hora_inicio < h_fin,
            Reservation.hora_fin > h_inicio
        ).first()

        if conflicto:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="La sala ya cuenta con una reserva programada en el horario solicitado."
            )

        # 7. Determinar código del estudiante y operador responsable
        # El estudiante NO se registra como usuario en la tabla de personal.
        # El usuario_id representa al personal que gestiona la reserva (current_user_id).
        titular_id = current_user_id
        if res_in.usuario_id:
            titular_id = res_in.usuario_id

        codigo_estudiante_clean = (
            res_in.codigo_estudiante.strip().upper()
            if res_in.codigo_estudiante
            else (res_in.nombre_estudiante.strip().upper() if res_in.nombre_estudiante else "U00000000")
        )

        # 8. Obtener estado inicial (CONFIRMADA o EN_USO si inicia ya)
        ahora = datetime.utcnow()
        if h_inicio <= ahora <= h_fin:
            estado_cod = "EN_USO"
            sala_estado_cod = "OCUPADA"
            hora_entrada = ahora
        else:
            estado_cod = "CONFIRMADA"
            sala_estado_cod = "RESERVADA"
            hora_entrada = None

        estado_res = db.query(ReservationStatus).filter(ReservationStatus.codigo == estado_cod).first()
        origen_manual = db.query(ReservationOrigin).filter(ReservationOrigin.codigo == "MANUAL").first()

        nueva_reserva = Reservation(
            id_reserva_externa=f"RES-{codigo_estudiante_clean}-{int(ahora.timestamp())}",
            sala_id=res_in.sala_id,
            usuario_id=titular_id,
            codigo_estudiante=codigo_estudiante_clean,
            estado_id=estado_res.id if estado_res else 1,
            origen_id=origen_manual.id if origen_manual else 1,
            cantidad_integrantes=res_in.cantidad_integrantes,
            hora_inicio=res_in.hora_inicio,
            hora_fin=res_in.hora_fin,
            hora_entrada=hora_entrada,
            notas=res_in.notas
        )
        db.add(nueva_reserva)
        db.flush()

        # Agregar acompañantes estudiantes provistos
        if res_in.integrantes_secundarios:
            for cod in res_in.integrantes_secundarios:
                cod_clean = cod.strip().upper()
                if cod_clean and cod_clean != codigo_estudiante_clean:
                    db.add(ReservationMember(reserva_id=nueva_reserva.id, usuario_id=titular_id, codigo_estudiante=cod_clean))

        if res_in.integrantes_ids:
            for uid in res_in.integrantes_ids:
                if uid != titular_id:
                    db.add(ReservationMember(reserva_id=nueva_reserva.id, usuario_id=uid))

        # Actualizar estado de sala si corresponde
        estado_sala_obj = db.query(RoomStatus).filter(RoomStatus.codigo == sala_estado_cod).first()
        if estado_sala_obj:
            sala.estado_id = estado_sala_obj.id

        db.commit()
        db.refresh(nueva_reserva)
        return nueva_reserva

    @staticmethod
    def add_member(db: Session, reserva_id: int, codigo_estudiante: str) -> Dict[str, Any]:
        reserva = db.query(Reservation).filter(Reservation.id == reserva_id, Reservation.eliminado_en.is_(None)).first()
        if not reserva:
            raise HTTPException(status_code=404, detail="Reserva no encontrada")

        sala = db.query(Room).filter(Room.id == reserva.sala_id).first()
        max_capacidad = sala.capacidad_maxima if sala else 6

        codigo_clean = codigo_estudiante.strip().upper()
        if reserva.codigo_estudiante == codigo_clean:
            raise HTTPException(status_code=400, detail="El estudiante ya es el titular de esta reserva.")

        existente = db.query(ReservationMember).filter(
            ReservationMember.reserva_id == reserva_id,
            ReservationMember.codigo_estudiante == codigo_clean,
            ReservationMember.eliminado_en.is_(None)
        ).first()
        if existente:
            raise HTTPException(status_code=400, detail="El estudiante ya está registrado como integrante en esta sala.")

        # Contar total de integrantes actuales
        total_actual = 1 + db.query(ReservationMember).filter(
            ReservationMember.reserva_id == reserva_id,
            ReservationMember.eliminado_en.is_(None)
        ).count()

        if total_actual >= max_capacidad:
            raise HTTPException(
                status_code=400,
                detail=f"La sala ya alcanzó su capacidad máxima ({max_capacidad} personas)."
            )

        nuevo_miembro = ReservationMember(
            reserva_id=reserva_id,
            usuario_id=reserva.usuario_id,
            codigo_estudiante=codigo_clean
        )
        db.add(nuevo_miembro)
        reserva.cantidad_integrantes = total_actual + 1
        db.commit()
        db.refresh(reserva)

        return {
            "mensaje": f"Estudiante {codigo_clean} agregado con éxito a la sala.",
            "reserva_id": reserva.id,
            "codigo_estudiante": codigo_clean,
            "cantidad_integrantes": reserva.cantidad_integrantes
        }

    @staticmethod
    def check_in(db: Session, reserva_id: int) -> Reservation:
        reserva = db.query(Reservation).filter(Reservation.id == reserva_id, Reservation.eliminado_en.is_(None)).first()
        if not reserva:
            raise HTTPException(status_code=404, detail="Reserva no encontrada")

        estado_en_uso = db.query(ReservationStatus).filter(ReservationStatus.codigo == "EN_USO").first()
        estado_sala_ocupada = db.query(RoomStatus).filter(RoomStatus.codigo == "OCUPADA").first()

        reserva.estado_id = estado_en_uso.id
        reserva.hora_entrada = datetime.utcnow()
        if reserva.sala and estado_sala_ocupada:
            reserva.sala.estado_id = estado_sala_ocupada.id

        db.commit()
        db.refresh(reserva)
        return reserva

    @staticmethod
    def finish_reservation(db: Session, reserva_id: int) -> Reservation:
        reserva = db.query(Reservation).filter(Reservation.id == reserva_id, Reservation.eliminado_en.is_(None)).first()
        if not reserva:
            raise HTTPException(status_code=404, detail="Reserva no encontrada")

        estado_completada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "COMPLETADA").first()
        estado_sala_libre = db.query(RoomStatus).filter(RoomStatus.codigo == "DISPONIBLE").first()

        reserva.estado_id = estado_completada.id
        reserva.hora_salida = datetime.utcnow()
        reserva.motivo_liberacion = "FINALIZACION_REGULAR"
        
        sala_id = reserva.sala_id
        if reserva.sala and estado_sala_libre:
            reserva.sala.estado_id = estado_sala_libre.id

        db.commit()
        db.refresh(reserva)

        # Reasignar a lista de espera
        QueueService.process_waiting_list(db, sala_id)
        return reserva

    @staticmethod
    def cancel_reservation(db: Session, reserva_id: int, motivo: str = "Cancelación por usuario") -> Reservation:
        reserva = db.query(Reservation).filter(Reservation.id == reserva_id, Reservation.eliminado_en.is_(None)).first()
        if not reserva:
            raise HTTPException(status_code=404, detail="Reserva no encontrada")

        estado_cancelada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "CANCELADA").first()
        estado_sala_libre = db.query(RoomStatus).filter(RoomStatus.codigo == "DISPONIBLE").first()

        reserva.estado_id = estado_cancelada.id
        reserva.motivo_liberacion = motivo
        
        sala_id = reserva.sala_id
        if reserva.sala and estado_sala_libre:
            reserva.sala.estado_id = estado_sala_libre.id

        db.commit()
        db.refresh(reserva)

        # Reasignar a lista de espera
        QueueService.process_waiting_list(db, sala_id)
        return reserva

