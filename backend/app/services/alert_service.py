from datetime import datetime
from typing import Optional, Dict, Any, List
from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.models.alert import Alert, AlertType, AlertStatus
from app.models.room import Room
from app.models.reservation import Reservation
from app.schemas.alert import AlertCreate, AlertResolve
from app.services.room_service import RoomService

class AlertService:
    @staticmethod
    def create_alert(db: Session, alert_in: AlertCreate) -> Alert:
        tipo = db.query(AlertType).filter(AlertType.codigo == alert_in.tipo_alerta_codigo).first()
        if not tipo:
            tipo = db.query(AlertType).first()

        estado_pendiente = db.query(AlertStatus).filter(AlertStatus.codigo == "PENDIENTE").first()
        
        nueva_alerta = Alert(
            sala_id=alert_in.sala_id,
            tipo_alerta_id=tipo.id if tipo else 1,
            estado_id=estado_pendiente.id if estado_pendiente else 1,
            reserva_id=alert_in.reserva_id,
            descripcion=alert_in.descripcion,
            url_imagen_evidencia=alert_in.url_imagen_evidencia,
            metadatos=alert_in.metadatos or {}
        )
        db.add(nueva_alerta)
        db.commit()
        db.refresh(nueva_alerta)
        return nueva_alerta

    @staticmethod
    def resolve_alert(db: Session, alert_id: int, resolve_in: AlertResolve, user_id: int) -> Dict[str, Any]:
        alerta = db.query(Alert).filter(Alert.id == alert_id, Alert.eliminado_en.is_(None)).first()
        if not alerta:
            raise HTTPException(status_code=404, detail="Alerta no encontrada")

        now = datetime.utcnow()
        alerta.atendido_por_usuario_id = user_id
        alerta.resuelto_en = now

        resultado_liberacion = None
        if resolve_in.accion == "CONFIRMAR_LIBERACION":
            estado_resuelta = db.query(AlertStatus).filter(AlertStatus.codigo == "RESUELTA").first()
            if estado_resuelta:
                alerta.estado_id = estado_resuelta.id
            resultado_liberacion = RoomService.release_room(
                db, 
                sala_id=alerta.sala_id, 
                motivo="ABANDONO_CONFIRMADO_SUPERVISOR", 
                asignar_espera=True
            )
        elif resolve_in.accion == "DESCARTAR":
            estado_descartada = db.query(AlertStatus).filter(AlertStatus.codigo == "DESCARTADA").first()
            if estado_descartada:
                alerta.estado_id = estado_descartada.id
        else: # MANTENER_RESERVA
            estado_resuelta = db.query(AlertStatus).filter(AlertStatus.codigo == "RESUELTA").first()
            if estado_resuelta:
                alerta.estado_id = estado_resuelta.id

        db.commit()
        db.refresh(alerta)
        return {
            "mensaje": f"Alerta #{alerta.id} procesada con acción: {resolve_in.accion}",
            "alerta_id": alerta.id,
            "estado": alerta.estado.codigo if alerta.estado else "RESUELTA",
            "resultado_liberacion": resultado_liberacion
        }

