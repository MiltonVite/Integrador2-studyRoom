from datetime import datetime, date
from typing import Any
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.security import get_current_user, require_permission
from app.models.room import Room, RoomStatus
from app.models.reservation import Reservation, ReservationStatus, WaitingList, WaitingListStatus
from app.models.alert import Alert, AlertStatus
from app.models.user import User
from app.schemas.dashboard import DashboardMetricsOut
from app.services.room_service import RoomService

router = APIRouter()

@router.get("/metrics", response_model=DashboardMetricsOut)
def get_dashboard_metrics(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("VER_DASHBOARD"))
) -> Any:
    # 1. Salas
    salas_operational = RoomService.get_rooms_with_operations(db)
    total_salas = len(salas_operational)
    
    salas_ocupadas = sum(1 for s in salas_operational if s.get("estado_front") == "OCUPADA" or s.get("reserva_actual") is not None)
    salas_disponibles = max(0, total_salas - salas_ocupadas)
    porcentaje_ocupacion = int((salas_ocupadas / total_salas) * 100) if total_salas > 0 else 0

    # 2. Incidencias pendientes
    estado_pendiente = db.query(AlertStatus).filter(AlertStatus.codigo == "PENDIENTE").first()
    incidencias_activas = 0
    if estado_pendiente:
        incidencias_activas = db.query(Alert).filter(
            Alert.estado_id == estado_pendiente.id,
            Alert.eliminado_en.is_(None)
        ).count()

    # 3. Reservas de hoy
    hoy_inicio = datetime.combine(date.today(), datetime.min.time())
    hoy_fin = datetime.combine(date.today(), datetime.max.time())
    total_reservas_hoy = db.query(Reservation).filter(
        Reservation.hora_inicio >= hoy_inicio,
        Reservation.hora_inicio <= hoy_fin,
        Reservation.eliminado_en.is_(None)
    ).count()

    # 4. Reservas en curso
    now = datetime.utcnow()
    estado_en_uso = db.query(ReservationStatus).filter(ReservationStatus.codigo == "EN_USO").first()
    reservas_en_curso = 0
    if estado_en_uso:
        reservas_en_curso = db.query(Reservation).filter(
            Reservation.estado_id == estado_en_uso.id,
            Reservation.eliminado_en.is_(None)
        ).count()

    # 5. Estudiantes en lista de espera
    estado_espera = db.query(WaitingListStatus).filter(WaitingListStatus.codigo == "EN_ESPERA").first()
    estudiantes_en_espera = 0
    if estado_espera:
        estudiantes_en_espera = db.query(WaitingList).filter(
            WaitingList.estado_id == estado_espera.id,
            WaitingList.eliminado_en.is_(None)
        ).count()

    return {
        "total_salas": total_salas,
        "salas_disponibles": salas_disponibles,
        "salas_ocupadas": salas_ocupadas,
        "porcentaje_ocupacion": porcentaje_ocupacion,
        "incidencias_activas": incidencias_activas,
        "total_reservas_hoy": total_reservas_hoy,
        "reservas_en_curso": reservas_en_curso,
        "estudiantes_en_espera": estudiantes_en_espera,
        "salas": salas_operational
    }

