from datetime import datetime
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.room import Room, RoomStatus
from app.models.reservation import Reservation, ReservationStatus
from app.models.alert import SystemConfig
from app.services.queue_service import QueueService

class RoomService:
    @staticmethod
    def get_rooms_with_operations(db: Session) -> List[Dict[str, Any]]:
        salas = db.query(Room).filter(Room.eliminado_en.is_(None)).order_by(Room.id.asc()).all()
        now = datetime.utcnow()
        result = []

        # Obtener minutos de tolerancia configurados
        config_abandono = db.query(SystemConfig).filter(SystemConfig.clave == "MINUTOS_TOLERANCIA_ABANDONO").first()
        minutos_abandono = int(config_abandono.valor) if config_abandono and config_abandono.valor.isdigit() else 10

        estado_en_uso = db.query(ReservationStatus).filter(ReservationStatus.codigo == "EN_USO").first()
        estado_confirmada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "CONFIRMADA").first()

        for s in salas:
            # Buscar si tiene reserva activa
            reserva_activa = None
            if estado_en_uso or estado_confirmada:
                reserva_activa = db.query(Reservation).filter(
                    Reservation.sala_id == s.id,
                    Reservation.eliminado_en.is_(None),
                    Reservation.estado_id.in_([e.id for e in [estado_en_uso, estado_confirmada] if e is not None]),
                    Reservation.hora_inicio <= now,
                    Reservation.hora_fin >= now
                ).order_by(Reservation.hora_inicio.asc()).first()

            tiempo_restante_min = 0
            reserva_data = None
            ocupantes_actuales = 0

            if reserva_activa:
                hf = reserva_activa.hora_fin
                now_cmp = now
                if hf.tzinfo is not None and now_cmp.tzinfo is None:
                    hf = hf.replace(tzinfo=None)
                elif hf.tzinfo is None and now_cmp.tzinfo is not None:
                    now_cmp = now_cmp.replace(tzinfo=None)
                delta = hf - now_cmp
                tiempo_restante_min = max(0, int(delta.total_seconds() // 60))
                ocupantes_actuales = reserva_activa.cantidad_integrantes
                acompanantes_codigos = [
                    m.codigo_estudiante
                    for m in reserva_activa.integrantes
                    if m.codigo_estudiante and m.eliminado_en is None
                ]
                reserva_data = {
                    "id": reserva_activa.id_reserva_externa or f"RES-{reserva_activa.id}",
                    "reserva_db_id": reserva_activa.id,
                    "estudiante": f"Alumno {reserva_activa.codigo_estudiante}" if reserva_activa.codigo_estudiante else (reserva_activa.usuario.nombre_completo if reserva_activa.usuario else "Alumno UTP"),
                    "codigo_alumno": reserva_activa.codigo_estudiante or (reserva_activa.usuario.codigo_institucional if reserva_activa.usuario else "U00000000"),
                    "integrantes": reserva_activa.cantidad_integrantes,
                    "acompanantes": acompanantes_codigos,
                    "hora_inicio": reserva_activa.hora_inicio.strftime("%H:%M") if reserva_activa.hora_inicio else "",
                    "hora_fin": reserva_activa.hora_fin.strftime("%H:%M") if reserva_activa.hora_fin else "",
                    "notas": reserva_activa.notas,
                    "validado_ia": True
                }

            # Si la sala está en estado OCUPADA pero no tiene ocupantes según protocolo
            # o si está DISPONIBLE
            codigo_estado = s.estado.codigo if s.estado else "DISPONIBLE"
            
            # Map room status to front convention
            front_estado = "LIBRE"
            protocolo_segundos = 0
            if codigo_estado == "OCUPADA" or (reserva_activa and codigo_estado != "MANTENIMIENTO"):
                front_estado = "OCUPADA"
            elif codigo_estado == "RESERVADA":
                front_estado = "RESERVADA"
            elif codigo_estado in ["MANTENIMIENTO", "LIMPIEZA", "DESHABILITADA"]:
                front_estado = codigo_estado

            room_dict = {
                "id": s.id,
                "numero": s.id,
                "codigo": s.codigo,
                "nombre": s.nombre,
                "piso": s.piso,
                "capacidad_minima": s.capacidad_minima,
                "capacidad_maxima": s.capacidad_maxima,
                "capacidad": s.capacidad_maxima,
                "esta_activa": s.esta_activa,
                "descripcion": s.descripcion,
                "pabellon": {
                    "id": s.pabellon.id,
                    "nombre": s.pabellon.nombre,
                    "codigo": s.pabellon.codigo,
                    "ubicacion": s.pabellon.ubicacion,
                } if s.pabellon else None,
                "tipo_sala": {
                    "id": s.tipo_sala.id,
                    "nombre": s.tipo_sala.nombre,
                    "descripcion": s.tipo_sala.descripcion,
                } if s.tipo_sala else None,
                "estado": {
                    "id": s.estado.id,
                    "codigo": s.estado.codigo,
                    "nombre": s.estado.nombre,
                    "descripcion": s.estado.descripcion,
                } if s.estado else None,
                "camara": {
                    "id": s.camara.id,
                    "codigo_camara": s.camara.codigo_camara,
                    "ip_camara": s.camara.ip_camara,
                    "url_stream": s.camara.url_stream,
                    "resolucion": s.camara.resolucion,
                    "fps": s.camara.fps,
                    "esta_activa": s.camara.esta_activa,
                } if s.camara else None,
                "equipamiento": {
                    "pc": True,
                    "pizarra": True,
                    "sillas": s.capacidad_maxima
                },
                "estado_front": front_estado,
                "ocupantes_actuales": ocupantes_actuales,
                "tiempo_restante_min": tiempo_restante_min,
                "protocolo_segundos": protocolo_segundos,
                "rtsp_status": "OK/Conectado" if s.camara and s.camara.esta_activa else "Desconectado",
                "reserva_actual": reserva_data
            }
            result.append(room_dict)

        return result

    @staticmethod
    def release_room(db: Session, sala_id: int, motivo: str = "SALIDA_MANUAL", asignar_espera: bool = True) -> Dict[str, Any]:
        sala = db.query(Room).filter(Room.id == sala_id, Room.eliminado_en.is_(None)).first()
        if not sala:
            raise ValueError(f"Sala con ID {sala_id} no encontrada.")

        now = datetime.utcnow()
        # Buscar reservas en curso para esta sala
        estado_en_uso = db.query(ReservationStatus).filter(ReservationStatus.codigo == "EN_USO").first()
        estado_confirmada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "CONFIRMADA").first()
        estado_completada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "COMPLETADA").first()
        estado_liberada_auto = db.query(ReservationStatus).filter(ReservationStatus.codigo == "LIBERADA_AUTOMATICA").first()

        reservas_activas = db.query(Reservation).filter(
            Reservation.sala_id == sala.id,
            Reservation.eliminado_en.is_(None),
            Reservation.estado_id.in_([e.id for e in [estado_en_uso, estado_confirmada] if e is not None])
        ).all()

        for r in reservas_activas:
            if "ABANDONO" in motivo or "AUTOMATICA" in motivo:
                r.estado_id = estado_liberada_auto.id if estado_liberada_auto else r.estado_id
            else:
                r.estado_id = estado_completada.id if estado_completada else r.estado_id
            r.hora_salida = now
            r.motivo_liberacion = motivo

        # Cambiar estado de sala a DISPONIBLE
        estado_disponible = db.query(RoomStatus).filter(RoomStatus.codigo == "DISPONIBLE").first()
        if estado_disponible:
            sala.estado_id = estado_disponible.id

        db.commit()

        # Reasignar a lista de espera si está habilitado
        nueva_reserva_espera = None
        if asignar_espera:
            nueva_reserva_espera = QueueService.process_waiting_list(db, sala_id)

        return {
            "mensaje": f"Sala {sala.nombre} liberada exitosamente.",
            "sala_id": sala.id,
            "nuevo_estado": "DISPONIBLE" if not nueva_reserva_espera else "OCUPADA",
            "reasignado_a_espera": bool(nueva_reserva_espera),
            "reserva_espera_id": nueva_reserva_espera.id if nueva_reserva_espera else None
        }

