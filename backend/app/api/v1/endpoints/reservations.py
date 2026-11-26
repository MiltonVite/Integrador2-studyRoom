from datetime import datetime
from typing import List, Optional, Any
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.security import get_current_user, require_permission
from app.models.reservation import Reservation, ReservationStatus, ReservationOrigin, ReservationMember
from app.models.room import Room
from app.models.user import User
from app.schemas.reservation import (
    ReservationCreate,
    ReservationUpdate,
    ReservationCancel,
    ReservationAddMember,
    ReservationOut,
    ReservationStatusOut,
)
from app.services.reservation_service import ReservationService

router = APIRouter()

@router.get("", response_model=List[ReservationOut])
def list_reservations(
    sala_id: Optional[int] = Query(None, description="Filtrar por ID de sala"),
    estado: Optional[str] = Query(None, description="Filtrar por código de estado"),
    fecha: Optional[str] = Query(None, description="Filtrar por fecha (YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("VER_RESERVAS"))
) -> Any:
    query = db.query(Reservation).filter(Reservation.eliminado_en.is_(None))

    if sala_id:
        query = query.filter(Reservation.sala_id == sala_id)

    if estado and estado != "TODOS":
        query = query.join(ReservationStatus).filter(ReservationStatus.codigo == estado)

    if fecha:
        try:
            target_date = datetime.strptime(fecha, "%Y-%m-%d").date()
            query = query.filter(
                Reservation.hora_inicio >= datetime.combine(target_date, datetime.min.time()),
                Reservation.hora_inicio <= datetime.combine(target_date, datetime.max.time())
            )
        except ValueError:
            pass

    reservas = query.order_by(Reservation.hora_inicio.desc()).all()
    
    # Mapear datos enriquecidos para el DTO
    resultado = []
    for r in reservas:
        res_dto = {
            "id": r.id,
            "id_reserva_externa": r.id_reserva_externa,
            "sala_id": r.sala_id,
            "sala_codigo": r.sala.codigo if r.sala else None,
            "sala_nombre": r.sala.nombre if r.sala else None,
            "usuario_id": r.usuario_id,
            "titular_nombre": f"Alumno {r.codigo_estudiante}" if r.codigo_estudiante else (r.usuario.nombre_completo if r.usuario else "Alumno UTP"),
            "titular_codigo": r.codigo_estudiante or (r.usuario.codigo_institucional if r.usuario else "U00000000"),
            "estado_id": r.estado_id,
            "estado": r.estado,
            "origen_id": r.origen_id,
            "origen": r.origen,
            "cantidad_integrantes": r.cantidad_integrantes,
            "hora_inicio": r.hora_inicio,
            "hora_fin": r.hora_fin,
            "hora_entrada": r.hora_entrada,
            "hora_salida": r.hora_salida,
            "motivo_liberacion": r.motivo_liberacion,
            "notas": r.notas,
            "creado_en": r.creado_en,
            "integrantes": [
                {
                    "id": m.id,
                    "usuario_id": m.usuario_id,
                    "codigo_estudiante": m.codigo_estudiante or (m.usuario.codigo_institucional if m.usuario else None),
                    "codigo_institucional": m.codigo_estudiante or (m.usuario.codigo_institucional if m.usuario else None),
                    "nombre_completo": f"Alumno {m.codigo_estudiante}" if m.codigo_estudiante else (m.usuario.nombre_completo if m.usuario else "Compañero UTP"),
                    "asistio": m.asistio
                }
                for m in r.integrantes if m.eliminado_en is None
            ]
        }
        resultado.append(res_dto)

    return resultado

@router.post("", response_model=ReservationOut, status_code=status.HTTP_201_CREATED)
def create_reservation(
    res_in: ReservationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("CREAR_RESERVA"))
) -> Any:
    nueva_reserva = ReservationService.create_reservation(db, res_in, current_user.id)
    return {
        "id": nueva_reserva.id,
        "id_reserva_externa": nueva_reserva.id_reserva_externa,
        "sala_id": nueva_reserva.sala_id,
        "sala_codigo": nueva_reserva.sala.codigo if nueva_reserva.sala else None,
        "sala_nombre": nueva_reserva.sala.nombre if nueva_reserva.sala else None,
        "usuario_id": nueva_reserva.usuario_id,
        "titular_nombre": f"Alumno {nueva_reserva.codigo_estudiante}" if nueva_reserva.codigo_estudiante else (nueva_reserva.usuario.nombre_completo if nueva_reserva.usuario else "Alumno UTP"),
        "titular_codigo": nueva_reserva.codigo_estudiante or (nueva_reserva.usuario.codigo_institucional if nueva_reserva.usuario else "U00000000"),
        "estado_id": nueva_reserva.estado_id,
        "estado": nueva_reserva.estado,
        "origen_id": nueva_reserva.origen_id,
        "origen": nueva_reserva.origen,
        "cantidad_integrantes": nueva_reserva.cantidad_integrantes,
        "hora_inicio": nueva_reserva.hora_inicio,
        "hora_fin": nueva_reserva.hora_fin,
        "hora_entrada": nueva_reserva.hora_entrada,
        "hora_salida": nueva_reserva.hora_salida,
        "motivo_liberacion": nueva_reserva.motivo_liberacion,
        "notas": nueva_reserva.notas,
        "creado_en": nueva_reserva.creado_en,
        "integrantes": []
    }

@router.get("/statuses/all", response_model=List[ReservationStatusOut])
def get_reservation_statuses(db: Session = Depends(get_db)) -> Any:
    return db.query(ReservationStatus).all()

@router.get("/{id}", response_model=ReservationOut)
def get_reservation(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("VER_RESERVAS"))
) -> Any:
    r = db.query(Reservation).filter(Reservation.id == id, Reservation.eliminado_en.is_(None)).first()
    if not r:
        raise HTTPException(status_code=404, detail="Reserva no encontrada")
    
    return {
        "id": r.id,
        "id_reserva_externa": r.id_reserva_externa,
        "sala_id": r.sala_id,
        "sala_codigo": r.sala.codigo if r.sala else None,
        "sala_nombre": r.sala.nombre if r.sala else None,
        "usuario_id": r.usuario_id,
        "titular_nombre": f"Alumno {r.codigo_estudiante}" if r.codigo_estudiante else (r.usuario.nombre_completo if r.usuario else "Alumno UTP"),
        "titular_codigo": r.codigo_estudiante or (r.usuario.codigo_institucional if r.usuario else "U00000000"),
        "estado_id": r.estado_id,
        "estado": r.estado,
        "origen_id": r.origen_id,
        "origen": r.origen,
        "cantidad_integrantes": r.cantidad_integrantes,
        "hora_inicio": r.hora_inicio,
        "hora_fin": r.hora_fin,
        "hora_entrada": r.hora_entrada,
        "hora_salida": r.hora_salida,
        "motivo_liberacion": r.motivo_liberacion,
        "notas": r.notas,
        "creado_en": r.creado_en,
        "integrantes": [
            {
                "id": m.id,
                "usuario_id": m.usuario_id,
                "codigo_institucional": m.usuario.codigo_institucional if m.usuario else None,
                "nombre_completo": m.usuario.nombre_completo if m.usuario else None,
                "asistio": m.asistio
            }
            for m in r.integrantes if m.eliminado_en is None
        ]
    }

@router.post("/{id}/check-in")
def check_in_reservation(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("CREAR_RESERVA"))
) -> Any:
    r = ReservationService.check_in(db, id)
    return {"mensaje": "Check-in realizado satisfactoriamente", "reserva_id": r.id, "hora_entrada": r.hora_entrada}

@router.post("/{id}/finish")
def finish_reservation(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("LIBERAR_SALA"))
) -> Any:
    r = ReservationService.finish_reservation(db, id)
    return {"mensaje": "Reserva completada y sala liberada", "reserva_id": r.id, "hora_salida": r.hora_salida}

@router.post("/{id}/cancel")
def cancel_reservation(
    id: int,
    cancel_in: Optional[ReservationCancel] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("CREAR_RESERVA"))
) -> Any:
    motivo = cancel_in.motivo if cancel_in else "Cancelación solicitada"
    r = ReservationService.cancel_reservation(db, id, motivo)
    return {"mensaje": "Reserva cancelada correctamente", "reserva_id": r.id, "motivo": r.motivo_liberacion}

@router.post("/{id}/members")
def add_member_to_reservation(
    id: int,
    member_in: ReservationAddMember,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("CREAR_RESERVA"))
) -> Any:
    return ReservationService.add_member(db, id, member_in.codigo_estudiante)

