from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field

class PavilionOut(BaseModel):
    id: int
    nombre: str
    codigo: str
    ubicacion: Optional[str] = None

    class Config:
        from_attributes = True

class RoomTypeOut(BaseModel):
    id: int
    nombre: str
    descripcion: Optional[str] = None

    class Config:
        from_attributes = True

class RoomStatusOut(BaseModel):
    id: int
    codigo: str
    nombre: str
    descripcion: Optional[str] = None

    class Config:
        from_attributes = True

class CameraOut(BaseModel):
    id: int
    codigo_camara: str
    ip_camara: Optional[str] = None
    url_stream: str
    resolucion: Optional[str] = "1920x1080"
    fps: Optional[int] = 30
    esta_activa: bool

    class Config:
        from_attributes = True

class RoomBase(BaseModel):
    nombre: str
    codigo: str
    pabellon_id: int
    tipo_sala_id: int
    piso: int = 1
    capacidad_minima: int = 1
    capacidad_maxima: int = 6
    descripcion: Optional[str] = None

class RoomCreate(RoomBase):
    pass

class RoomUpdate(BaseModel):
    nombre: Optional[str] = None
    pabellon_id: Optional[int] = None
    tipo_sala_id: Optional[int] = None
    estado_id: Optional[int] = None
    piso: Optional[int] = None
    capacidad_minima: Optional[int] = None
    capacidad_maxima: Optional[int] = None
    esta_activa: Optional[bool] = None
    descripcion: Optional[str] = None

class RoomStatusUpdate(BaseModel):
    estado_codigo: str

class ReleaseRoomRequest(BaseModel):
    motivo: str = Field(default="SALIDA_MANUAL", description="Motivo de la liberación: SALIDA_MANUAL, ABANDONO_TIEMPO_EXCEDIDO, NO_ASISTENCIA, etc.")
    asignar_espera: bool = Field(default=True, description="Reasignar automáticamente a lista de espera")

class RoomOut(BaseModel):
    id: int
    nombre: str
    codigo: str
    piso: int
    capacidad_minima: int
    capacidad_maxima: int
    esta_activa: bool
    descripcion: Optional[str] = None
    pabellon: Optional[PavilionOut] = None
    tipo_sala: Optional[RoomTypeOut] = None
    estado: Optional[RoomStatusOut] = None
    camara: Optional[CameraOut] = None
    
    # Propiedades dinámicas operacionales para el frontend
    ocupantes_actuales: int = 0
    tiempo_restante_min: int = 0
    protocolo_segundos: int = 0
    rtsp_status: str = "OK/Conectado"
    reserva_actual: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True

class RoomCatalogOut(BaseModel):
    pabellones: List[PavilionOut]
    tipos_sala: List[RoomTypeOut]
    estados_sala: List[RoomStatusOut]

