from datetime import datetime, timedelta
from typing import Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Header, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.config import settings
from app.core.security import get_current_user, require_permission
from app.models.alert import SystemLog, Alert, AlertType, AlertStatus, SystemConfig
from app.models.room import Room, RoomStatus
from app.models.reservation import Reservation, ReservationStatus, ReservationOrigin, WaitingList, WaitingListStatus
from app.models.user import User

router = APIRouter()

class ExternalBookingPayload(BaseModel):
    id_reserva_externa: str
    codigo_estudiante: str
    nombre_estudiante: str
    sala_codigo: Optional[str] = None
    cantidad_integrantes: int = 2
    hora_inicio: Optional[datetime] = None
    hora_fin: Optional[datetime] = None

class SimulatorEventRequest(BaseModel):
    tipo_evento: str # "ABANDONO_SALA", "COMIDA_DETECTADA", "RESERVA_EXTERNA"
    sala_id: Optional[int] = 5
    sala_codigo: Optional[str] = None
    datos: Optional[Dict[str, Any]] = {}

@router.post("/university-booking")
def receive_university_booking(
    payload: ExternalBookingPayload,
    x_api_key: Optional[str] = Header(None),
    db: Session = Depends(get_db)
) -> Any:
    # 1. Registrar log inmutable de sincronización externa
    log_entry = SystemLog(
        tipo_evento="RESERVA_UNIVERSITARIA_RECIBIDA",
        id_reserva_externa=payload.id_reserva_externa,
        datos_evento=payload.dict(),
        estado="RECIBIDO"
    )
    db.add(log_entry)
    db.flush()

    # 2. Buscar o crear usuario estudiante
    estudiante = db.query(User).filter(User.codigo_institucional == payload.codigo_estudiante).first()
    if not estudiante:
        from app.core.security import get_password_hash
        from app.models.user import Role
        rol_est = db.query(Role).filter(Role.nombre == "RECEPCION_BIBLIOTECA").first()
        estudiante = User(
            codigo_institucional=payload.codigo_estudiante,
            nombre_completo=payload.nombre_estudiante,
            correo=f"{payload.codigo_estudiante.lower()}@utp.edu.pe",
            password_hash=get_password_hash("estudiante123"),
            rol_id=rol_est.id if rol_est else 1,
            departamento="Pregrado UTP"
        )
        db.add(estudiante)
        db.flush()

    # 3. Buscar sala libre
    sala = None
    if payload.sala_codigo:
        sala = db.query(Room).filter(Room.codigo == payload.sala_codigo).first()
    
    if not sala:
        estado_disp = db.query(RoomStatus).filter(RoomStatus.codigo == "DISPONIBLE").first()
        if estado_disp:
            sala = db.query(Room).filter(Room.estado_id == estado_disp.id, Room.eliminado_en.is_(None)).first()

    now = datetime.utcnow()
    h_inicio = payload.hora_inicio or now
    h_fin = payload.hora_fin or (now + timedelta(hours=1))

    if not sala:
        # Encolar en lista de espera
        estado_espera = db.query(WaitingListStatus).filter(WaitingListStatus.codigo == "EN_ESPERA").first()
        wl = WaitingList(
            usuario_id=estudiante.id,
            estado_id=estado_espera.id if estado_espera else 1,
            cantidad_integrantes=payload.cantidad_integrantes,
            puntuacion_prioridad=1
        )
        db.add(wl)
        log_entry.estado = "PROCESADO"
        log_entry.mensaje_error = "Salas llenas: Añadido automáticamente a lista de espera"
        db.commit()
        return {
            "mensaje": "No hay salas libres disponibles inmediatamente. Postulante agregado a la lista de espera con prioridad.",
            "en_lista_espera": True,
            "solicitud_id": wl.id
        }

    # Crear reserva confirmada
    estado_confirmada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "CONFIRMADA").first()
    origen_univ = db.query(ReservationOrigin).filter(ReservationOrigin.codigo == "APP_UNIVERSIDAD").first()
    nueva_reserva = Reservation(
        id_reserva_externa=payload.id_reserva_externa,
        sala_id=sala.id,
        usuario_id=estudiante.id,
        estado_id=estado_confirmada.id if estado_confirmada else 1,
        origen_id=origen_univ.id if origen_univ else 1,
        cantidad_integrantes=payload.cantidad_integrantes,
        hora_inicio=h_inicio,
        hora_fin=h_fin,
        notas="Sincronizada vía Webhook de App Universitaria"
    )
    db.add(nueva_reserva)
    
    # Marcar sala como reservada
    estado_sala_res = db.query(RoomStatus).filter(RoomStatus.codigo == "RESERVADA").first()
    if estado_sala_res:
        sala.estado_id = estado_sala_res.id

    log_entry.estado = "PROCESADO"
    db.commit()
    db.refresh(nueva_reserva)

    return {
        "mensaje": "Reserva externa universitaria procesada exitosamente",
        "reserva_id": nueva_reserva.id,
        "id_reserva_externa": nueva_reserva.id_reserva_externa,
        "sala_codigo": sala.codigo,
        "estudiante": estudiante.nombre_completo
    }

@router.post("/simulator/event")
def trigger_simulator_event(
    event: SimulatorEventRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("USAR_SIMULADOR"))
) -> Any:
    sala_id = event.sala_id or 5
    sala = db.query(Room).filter(Room.id == sala_id).first()
    if not sala:
        sala = db.query(Room).first()
        if sala:
            sala_id = sala.id

    now = datetime.utcnow()

    if event.tipo_evento == "ABANDONO_SALA":
        # Disparar alerta de abandono de sala y activar temporizador
        tipo_abandono = db.query(AlertType).filter(AlertType.codigo == "SALA_ABANDONADA").first()
        estado_pendiente = db.query(AlertStatus).filter(AlertStatus.codigo == "PENDIENTE").first()
        
        cfg_abandono = db.query(SystemConfig).filter(SystemConfig.clave == "MINUTOS_TOLERANCIA_ABANDONO").first()
        mins = cfg_abandono.valor if cfg_abandono else "10"

        alerta = Alert(
            sala_id=sala_id,
            tipo_alerta_id=tipo_abandono.id if tipo_abandono else 1,
            estado_id=estado_pendiente.id if estado_pendiente else 1,
            descripcion=f"Protocolo Sala Libre: Alumnos salieron antes en {sala.nombre}. Temporizador de liberación automática activado ({mins} min).",
            url_imagen_evidencia="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80",
            metadatos={"tags_ia": ["0 Personas Detectadas", "PC Monitor Detectado", "Liberación en curso"]}
        )
        db.add(alerta)
        db.commit()
        return {
            "mensaje": f"Simulación de abandono activada en {sala.nombre}. Alerta generada y temporizador iniciado.",
            "alerta_id": alerta.id,
            "minutos_tolerancia": int(mins)
        }

    elif event.tipo_evento == "COMIDA_DETECTADA":
        tipo_comida = db.query(AlertType).filter(AlertType.codigo == "COMIDA_PROHIBIDA").first()
        estado_pendiente = db.query(AlertStatus).filter(AlertStatus.codigo == "PENDIENTE").first()

        alerta = Alert(
            sala_id=sala_id,
            tipo_alerta_id=tipo_comida.id if tipo_comida else 1,
            estado_id=estado_pendiente.id if estado_pendiente else 1,
            descripcion=f"Visión artificial detectó alimentos o bebidas prohibidas en {sala.nombre}.",
            url_imagen_evidencia="https://images.unsplash.com/photo-1517502884422-41eaead166d4?auto=format&fit=crop&w=800&q=80",
            metadatos={"tags_ia": ["Snack / Comida Detectada (94%)", "Bebida Detectada"]}
        )
        db.add(alerta)
        db.commit()
        return {
            "mensaje": f"Simulación de alimentos no permitidos disparada en {sala.nombre}.",
            "alerta_id": alerta.id
        }

    elif event.tipo_evento == "RESERVA_EXTERNA":
        codigo_random = f"U20{int(datetime.utcnow().timestamp()) % 1000000:06d}"
        payload = ExternalBookingPayload(
            id_reserva_externa=f"EXT-SIM-{int(now.timestamp())}",
            codigo_estudiante=codigo_random,
            nombre_estudiante=f"Estudiante Simulado {codigo_random}",
            sala_codigo=sala.codigo if sala else None,
            cantidad_integrantes=3
        )
        return receive_university_booking(payload, db=db)

    else:
        raise HTTPException(status_code=400, detail=f"Tipo de evento simulado desconocido: {event.tipo_evento}")

