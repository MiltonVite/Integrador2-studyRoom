from datetime import datetime
from typing import List, Optional, Any
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.security import get_current_user, require_permission
from app.models.alert import Alert, AlertType, AlertStatus
from app.models.room import Room
from app.models.user import User
from app.schemas.alert import AlertCreate, AlertResolve, AlertOut, AlertTypeOut
from app.services.alert_service import AlertService

router = APIRouter()

@router.get("", response_model=List[AlertOut])
def list_alerts(
    estado: Optional[str] = Query(None, description="PENDIENTE, NOTIFICADA, RESUELTA, DESCARTADA"),
    severidad: Optional[str] = Query(None, description="INFO, BAJA, MEDIA, ALTA, CRITICA"),
    sala_id: Optional[int] = Query(None, description="Filtrar por ID de sala"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("VER_INCIDENCIAS_IA"))
) -> Any:
    query = db.query(Alert).filter(Alert.eliminado_en.is_(None))

    if estado and estado != "TODAS":
        query = query.join(AlertStatus).filter(AlertStatus.codigo == estado)

    if severidad and severidad != "TODAS":
        query = query.join(AlertType).filter(AlertType.severidad_defecto == severidad)

    if sala_id:
        query = query.filter(Alert.sala_id == sala_id)

    alertas = query.order_by(Alert.creado_en.desc()).all()

    resultado = []
    for a in alertas:
        resultado.append({
            "id": a.id,
            "sala_id": a.sala_id,
            "sala_codigo": a.sala.codigo if a.sala else None,
            "sala_nombre": a.sala.nombre if a.sala else None,
            "tipo": a.tipo,
            "estado": a.estado,
            "reserva_id": a.reserva_id,
            "descripcion": a.descripcion,
            "url_imagen_evidencia": a.url_imagen_evidencia,
            "metadatos": a.metadatos or {},
            "creado_en": a.creado_en,
            "resuelto_en": a.resuelto_en,
            "atendido_por_nombre": a.atendido_por.nombre_completo if a.atendido_por else None
        })

    return resultado

@router.post("", response_model=AlertOut, status_code=status.HTTP_201_CREATED)
def create_alert(
    alert_in: AlertCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> Any:
    nueva_alerta = AlertService.create_alert(db, alert_in)
    return {
        "id": nueva_alerta.id,
        "sala_id": nueva_alerta.sala_id,
        "sala_codigo": nueva_alerta.sala.codigo if nueva_alerta.sala else None,
        "sala_nombre": nueva_alerta.sala.nombre if nueva_alerta.sala else None,
        "tipo": nueva_alerta.tipo,
        "estado": nueva_alerta.estado,
        "reserva_id": nueva_alerta.reserva_id,
        "descripcion": nueva_alerta.descripcion,
        "url_imagen_evidencia": nueva_alerta.url_imagen_evidencia,
        "metadatos": nueva_alerta.metadatos or {},
        "creado_en": nueva_alerta.creado_en,
        "resuelto_en": nueva_alerta.resuelto_en,
        "atendido_por_nombre": None
    }

@router.patch("/{id}/resolve")
def resolve_alert(
    id: int,
    resolve_in: AlertResolve,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("RESOLVER_INCIDENCIA"))
) -> Any:
    return AlertService.resolve_alert(db, id, resolve_in, current_user.id)

@router.patch("/{id}/discard")
def discard_alert(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("RESOLVER_INCIDENCIA"))
) -> Any:
    resolve_in = AlertResolve(accion="DESCARTAR", motivo="Falso positivo descartado")
    return AlertService.resolve_alert(db, id, resolve_in, current_user.id)

@router.get("/types/all", response_model=List[AlertTypeOut])
def get_alert_types(db: Session = Depends(get_db)) -> Any:
    return db.query(AlertType).all()

