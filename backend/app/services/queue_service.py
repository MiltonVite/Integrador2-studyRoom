import logging
from datetime import datetime, timedelta
from typing import Optional
from sqlalchemy.orm import Session
from app.models.reservation import WaitingList, WaitingListStatus, Reservation, ReservationStatus, ReservationOrigin
from app.models.room import Room, RoomStatus
from app.models.user import User

logger = logging.getLogger("studyroom.queue_service")

class QueueService:
    @staticmethod
    def process_waiting_list(db: Session, sala_id: int) -> Optional[Reservation]:
        """
        Cuando una sala queda disponible, revisa si hay estudiantes esperando
        por esa sala en específico o por 'cualquiera', y le asigna la sala automáticamente.
        """
        estado_en_espera = db.query(WaitingListStatus).filter(WaitingListStatus.codigo == "EN_ESPERA").first()
        if not estado_en_espera:
            return None

        # Buscar el siguiente en la cola (ordenado por puntuacion_prioridad DESC, creado_en ASC)
        candidato = db.query(WaitingList).filter(
            WaitingList.estado_id == estado_en_espera.id,
            WaitingList.eliminado_en.is_(None),
            (WaitingList.sala_id == sala_id) | (WaitingList.sala_id.is_(None))
        ).order_by(
            WaitingList.puntuacion_prioridad.desc(),
            WaitingList.creado_en.asc()
        ).first()

        if not candidato:
            logger.info(f"No hay postulantes en lista de espera para la sala {sala_id}.")
            return None

        sala = db.query(Room).filter(Room.id == sala_id).first()
        if not sala:
            return None

        # Validar capacidad de la sala
        if candidato.cantidad_integrantes > sala.capacidad_maxima:
            logger.info(f"El postulante requiere {candidato.cantidad_integrantes} integrantes pero la sala soporta {sala.capacidad_maxima}.")
            return None

        # Convertir en Reserva Activa
        estado_en_uso = db.query(ReservationStatus).filter(ReservationStatus.codigo == "EN_USO").first()
        origen_auto = db.query(ReservationOrigin).filter(ReservationOrigin.codigo == "LISTA_ESPERA_AUTO").first()
        if not estado_en_uso or not origen_auto:
            return None

        ahora = datetime.utcnow()
        nueva_reserva = Reservation(
            id_reserva_externa=f"WL-RES-{int(ahora.timestamp())}",
            sala_id=sala.id,
            usuario_id=candidato.usuario_id,
            estado_id=estado_en_uso.id,
            origen_id=origen_auto.id,
            cantidad_integrantes=candidato.cantidad_integrantes,
            hora_inicio=ahora,
            hora_fin=ahora + timedelta(hours=1),
            hora_entrada=ahora,
            notas=f"Reasignado automáticamente desde lista de espera (Solicitud #{candidato.id})"
        )
        db.add(nueva_reserva)

        # Actualizar estado del candidato en lista de espera
        estado_asignado = db.query(WaitingListStatus).filter(WaitingListStatus.codigo == "ASIGNADO").first()
        if estado_asignado:
            candidato.estado_id = estado_asignado.id
            candidato.notificado_en = ahora

        # Cambiar estado de la sala a OCUPADA
        estado_sala_ocupada = db.query(RoomStatus).filter(RoomStatus.codigo == "OCUPADA").first()
        if estado_sala_ocupada:
            sala.estado_id = estado_sala_ocupada.id

        db.commit()
        db.refresh(nueva_reserva)
        logger.info(f"Sala {sala.codigo} asignada exitosamente a postulante #{candidato.id} desde lista de espera.")
        return nueva_reserva

    @staticmethod
    def assign_manually(db: Session, waiting_id: int, sala_id: int, duracion_minutos: int = 60) -> Reservation:
        candidato = db.query(WaitingList).filter(WaitingList.id == waiting_id).first()
        if not candidato:
            raise ValueError("Registro de lista de espera no encontrado")

        sala = db.query(Room).filter(Room.id == sala_id).first()
        if not sala:
            raise ValueError("Sala no encontrada")

        estado_en_uso = db.query(ReservationStatus).filter(ReservationStatus.codigo == "EN_USO").first()
        origen_manual = db.query(ReservationOrigin).filter(ReservationOrigin.codigo == "MANUAL").first()
        
        ahora = datetime.utcnow()
        nueva_reserva = Reservation(
            id_reserva_externa=f"MAN-WL-{int(ahora.timestamp())}",
            sala_id=sala.id,
            usuario_id=candidato.usuario_id,
            estado_id=estado_en_uso.id,
            origen_id=origen_manual.id,
            cantidad_integrantes=candidato.cantidad_integrantes,
            hora_inicio=ahora,
            hora_fin=ahora + timedelta(minutes=duracion_minutos),
            hora_entrada=ahora,
            notas=f"Asignación manual desde lista de espera #{candidato.id}"
        )
        db.add(nueva_reserva)

        estado_asignado = db.query(WaitingListStatus).filter(WaitingListStatus.codigo == "ASIGNADO").first()
        if estado_asignado:
            candidato.estado_id = estado_asignado.id
            candidato.notificado_en = ahora

        estado_sala_ocupada = db.query(RoomStatus).filter(RoomStatus.codigo == "OCUPADA").first()
        if estado_sala_ocupada:
            sala.estado_id = estado_sala_ocupada.id

        db.commit()
        db.refresh(nueva_reserva)
        return nueva_reserva

