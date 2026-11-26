from datetime import datetime
from typing import List, Optional, Any
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.security import get_current_user, require_permission
from app.models.reservation import WaitingList, WaitingListStatus, Reservation
from app.models.room import Room
from app.models.user import User
from app.schemas.alert import WaitingListCreate, WaitingListAssign, WaitingListOut
from app.services.queue_service import QueueService

router = APIRouter()

@router.get("", response_model=List[WaitingListOut])
def list_waiting_list(
    estado: Optional[str] = Query("EN_ESPERA", description="Filtrar por código de estado"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("VER_LISTA_ESPERA"))
) -> Any:
    query = db.query(WaitingList).filter(WaitingList.eliminado_en.is_(None))
    
    if estado and estado != "TODOS":
        query = query.join(WaitingListStatus).filter(WaitingListStatus.codigo == estado)

    solicitudes = query.order_by(
        WaitingList.puntuacion_prioridad.desc(),
        WaitingList.creado_en.asc()
    ).all()

    resultado = []
    for s in solicitudes:
        resultado.append({
            "id": s.id,
            "usuario_id": s.usuario_id,
            "codigo_estudiante": s.codigo_estudiante or (s.usuario.codigo_institucional if s.usuario else "U00000000"),
            "nombre_estudiante": s.nombre_estudiante or (s.usuario.nombre_completo if s.usuario else "Estudiante en Cola"),
            "sala_id": s.sala_id,
            "sala_deseada": s.sala.nombre if s.sala else "Cualquiera",
            "tipo_sala_id": s.tipo_sala_id,
            "cantidad_integrantes": s.cantidad_integrantes,
            "puntuacion_prioridad": s.puntuacion_prioridad,
            "estado": s.estado,
            "notificado_en": s.notificado_en,
            "oferta_expira_en": s.oferta_expira_en,
            "creado_en": s.creado_en
        })

    return resultado

@router.post("", response_model=WaitingListOut, status_code=status.HTTP_201_CREATED)
def create_waiting_list_entry(
    wl_in: WaitingListCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> Any:
    # El usuario_id representa al personal institucional que registra en cola
    usuario_id = current_user.id
    codigo_est = (wl_in.codigo_estudiante or "U00000000").strip().upper()
    nombre_est = wl_in.nombre_estudiante or f"Alumno {codigo_est}"

    estado_espera = db.query(WaitingListStatus).filter(WaitingListStatus.codigo == "EN_ESPERA").first()

    nueva_solicitud = WaitingList(
        usuario_id=usuario_id,
        codigo_estudiante=codigo_est,
        nombre_estudiante=nombre_est,
        sala_id=wl_in.sala_id,
        tipo_sala_id=wl_in.tipo_sala_id,
        estado_id=estado_espera.id if estado_espera else 1,
        cantidad_integrantes=wl_in.cantidad_integrantes,
        puntuacion_prioridad=wl_in.puntuacion_prioridad or 0
    )
    db.add(nueva_solicitud)
    db.commit()
    db.refresh(nueva_solicitud)

    return {
        "id": nueva_solicitud.id,
        "usuario_id": nueva_solicitud.usuario_id,
        "codigo_estudiante": nueva_solicitud.codigo_estudiante,
        "nombre_estudiante": nueva_solicitud.nombre_estudiante,
        "sala_id": nueva_solicitud.sala_id,
        "sala_deseada": nueva_solicitud.sala.nombre if nueva_solicitud.sala else "Cualquiera",
        "tipo_sala_id": nueva_solicitud.tipo_sala_id,
        "cantidad_integrantes": nueva_solicitud.cantidad_integrantes,
        "puntuacion_prioridad": nueva_solicitud.puntuacion_prioridad,
        "estado": nueva_solicitud.estado,
        "notificado_en": nueva_solicitud.notificado_en,
        "oferta_expira_en": nueva_solicitud.oferta_expira_en,
        "creado_en": nueva_solicitud.creado_en
    }

@router.post("/{id}/assign")
def assign_waiting_list_entry(
    id: int,
    assign_in: WaitingListAssign,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("ASIGNAR_LISTA_ESPERA"))
) -> Any:
    try:
        reserva = QueueService.assign_manually(db, waiting_id=id, sala_id=assign_in.sala_id, duracion_minutos=assign_in.duracion_minutos or 60)
        return {
            "mensaje": "Sala asignada con éxito al estudiante en cola",
            "reserva_id": reserva.id,
            "sala_id": reserva.sala_id,
            "hora_inicio": reserva.hora_inicio,
            "hora_fin": reserva.hora_fin
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/{id}/cancel")
def cancel_waiting_list_entry(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> Any:
    wl = db.query(WaitingList).filter(WaitingList.id == id, WaitingList.eliminado_en.is_(None)).first()
    if not wl:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada")

    estado_cancelado = db.query(WaitingListStatus).filter(WaitingListStatus.codigo == "CANCELADO").first()
    if estado_cancelado:
        wl.estado_id = estado_cancelado.id
    wl.actualizado_en = datetime.utcnow()
    db.commit()
    return {"mensaje": "Solicitud de lista de espera cancelada"}

