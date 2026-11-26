from datetime import datetime
from typing import List, Optional, Any, Dict
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.security import get_current_user, require_permission, require_roles
from app.models.room import Room, RoomStatus, Pavilion, RoomType, Camera
from app.models.user import User
from app.schemas.room import (
    RoomCreate,
    RoomUpdate,
    RoomStatusUpdate,
    ReleaseRoomRequest,
    RoomCatalogOut,
)
from app.services.room_service import RoomService

router = APIRouter()

@router.get("")
def list_rooms(db: Session = Depends(get_db)) -> Any:
    """Retorna todas las salas activas con su estado operacional y reservas en vivo."""
    return RoomService.get_rooms_with_operations(db)

@router.get("/catalogs", response_model=RoomCatalogOut)
def get_catalogs(db: Session = Depends(get_db)) -> Any:
    """Catálogos de soporte para salas (pabellones, tipos y estados)."""
    pabellones = db.query(Pavilion).filter(Pavilion.eliminado_en.is_(None)).all()
    tipos = db.query(RoomType).filter(RoomType.eliminado_en.is_(None)).all()
    estados = db.query(RoomStatus).all()
    return {
        "pabellones": pabellones,
        "tipos_sala": tipos,
        "estados_sala": estados
    }

@router.get("/{id}")
def get_room(id: int, db: Session = Depends(get_db)) -> Any:
    rooms = RoomService.get_rooms_with_operations(db)
    found = next((r for r in rooms if r["id"] == id), None)
    if not found:
        raise HTTPException(status_code=404, detail="Sala no encontrada")
    return found

@router.post("", status_code=status.HTTP_201_CREATED)
def create_room(
    room_in: RoomCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["ADMINISTRADOR"]))
) -> Any:
    existente = db.query(Room).filter(Room.codigo == room_in.codigo).first()
    if existente:
        raise HTTPException(status_code=400, detail="Ya existe una sala con este código.")

    estado_disponible = db.query(RoomStatus).filter(RoomStatus.codigo == "DISPONIBLE").first()
    nueva_sala = Room(
        pabellon_id=room_in.pabellon_id,
        tipo_sala_id=room_in.tipo_sala_id,
        estado_id=estado_disponible.id if estado_disponible else 1,
        nombre=room_in.nombre,
        codigo=room_in.codigo,
        piso=room_in.piso,
        capacidad_minima=room_in.capacidad_minima,
        capacidad_maxima=room_in.capacidad_maxima,
        descripcion=room_in.descripcion,
    )
    db.add(nueva_sala)
    db.flush()

    # Crear cámara asociada por defecto
    camara = Camera(
        sala_id=nueva_sala.id,
        codigo_camara=f"CAM-{nueva_sala.codigo.replace('SALA-', '')}",
        ip_camara=f"192.168.1.{100 + nueva_sala.id}",
        url_stream=f"rtsp://admin:stream2026@192.168.1.{100 + nueva_sala.id}:554/live/ch1"
    )
    db.add(camara)
    db.commit()
    db.refresh(nueva_sala)
    return nueva_sala

@router.put("/{id}")
def update_room(
    id: int,
    room_in: RoomUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["ADMINISTRADOR"]))
) -> Any:
    sala = db.query(Room).filter(Room.id == id, Room.eliminado_en.is_(None)).first()
    if not sala:
        raise HTTPException(status_code=404, detail="Sala no encontrada")

    if room_in.nombre is not None:
        sala.nombre = room_in.nombre
    if room_in.pabellon_id is not None:
        sala.pabellon_id = room_in.pabellon_id
    if room_in.tipo_sala_id is not None:
        sala.tipo_sala_id = room_in.tipo_sala_id
    if room_in.estado_id is not None:
        sala.estado_id = room_in.estado_id
    if room_in.piso is not None:
        sala.piso = room_in.piso
    if room_in.capacidad_minima is not None:
        sala.capacidad_minima = room_in.capacidad_minima
    if room_in.capacidad_maxima is not None:
        sala.capacidad_maxima = room_in.capacidad_maxima
    if room_in.descripcion is not None:
        sala.descripcion = room_in.descripcion
    if room_in.esta_activa is not None:
        sala.esta_activa = room_in.esta_activa

    sala.actualizado_en = datetime.utcnow()
    db.commit()
    db.refresh(sala)
    return sala

@router.delete("/{id}")
def delete_room(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["ADMINISTRADOR"]))
) -> Any:
    sala = db.query(Room).filter(Room.id == id, Room.eliminado_en.is_(None)).first()
    if not sala:
        raise HTTPException(status_code=404, detail="Sala no encontrada")

    sala.eliminado_en = datetime.utcnow()
    sala.esta_activa = False
    db.commit()
    return {"mensaje": f"Sala {sala.nombre} eliminada lógicamente."}

@router.post("/{id}/release")
def release_room(
    id: int,
    release_in: Optional[ReleaseRoomRequest] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("LIBERAR_SALA"))
) -> Any:
    motivo = release_in.motivo if release_in else "SALIDA_MANUAL"
    asignar_espera = release_in.asignar_espera if release_in else True
    try:
        return RoomService.release_room(db, sala_id=id, motivo=motivo, asignar_espera=asignar_espera)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.patch("/{id}/status")
def update_room_status(
    id: int,
    status_in: RoomStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("LIBERAR_SALA"))
) -> Any:
    sala = db.query(Room).filter(Room.id == id, Room.eliminado_en.is_(None)).first()
    if not sala:
        raise HTTPException(status_code=404, detail="Sala no encontrada")

    estado = db.query(RoomStatus).filter(RoomStatus.codigo == status_in.estado_codigo.upper()).first()
    if not estado:
        raise HTTPException(status_code=400, detail="Código de estado no válido")

    sala.estado_id = estado.id
    sala.actualizado_en = datetime.utcnow()
    db.commit()
    return {"mensaje": f"Estado de la sala actualizado a {estado.nombre}", "estado": estado.codigo}

