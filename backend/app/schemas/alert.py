from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field

class AlertTypeOut(BaseModel):
    id: int
    codigo: str
    nombre: str
    severidad_defecto: str
    descripcion: Optional[str] = None

    class Config:
        from_attributes = True

class AlertStatusOut(BaseModel):
    id: int
    codigo: str
    nombre: str

    class Config:
        from_attributes = True

class AlertCreate(BaseModel):
    sala_id: int
    tipo_alerta_codigo: str
    descripcion: str
    url_imagen_evidencia: Optional[str] = None
    metadatos: Optional[Dict[str, Any]] = {}
    reserva_id: Optional[int] = None

class AlertResolve(BaseModel):
    accion: str = Field(default="CONFIRMAR_LIBERACION", description="CONFIRMAR_LIBERACION, MANTENER_RESERVA, o DESCARTAR")
    motivo: Optional[str] = "Revisado por personal de supervisión"

class AlertOut(BaseModel):
    id: int
    sala_id: int
    sala_codigo: Optional[str] = None
    sala_nombre: Optional[str] = None
    tipo: Optional[AlertTypeOut] = None
    estado: Optional[AlertStatusOut] = None
    reserva_id: Optional[int] = None
    descripcion: str
    url_imagen_evidencia: Optional[str] = None
    metadatos: Optional[Dict[str, Any]] = {}
    creado_en: datetime
    resuelto_en: Optional[datetime] = None
    atendido_por_nombre: Optional[str] = None

    class Config:
        from_attributes = True

class SystemConfigOut(BaseModel):
    clave: str
    valor: str
    descripcion: Optional[str] = None
    actualizado_en: datetime

    class Config:
        from_attributes = True

class SystemConfigBatchUpdate(BaseModel):
    configs: Dict[str, str]

class WaitingListStatusOut(BaseModel):
    id: int
    codigo: str
    nombre: str

    class Config:
        from_attributes = True

class WaitingListCreate(BaseModel):
    usuario_id: Optional[int] = None
    codigo_estudiante: Optional[str] = None
    nombre_estudiante: Optional[str] = None
    sala_id: Optional[int] = None
    tipo_sala_id: Optional[int] = None
    cantidad_integrantes: int = Field(default=1, ge=1)
    puntuacion_prioridad: Optional[int] = 0

class WaitingListAssign(BaseModel):
    sala_id: int
    duracion_minutos: Optional[int] = 60

class WaitingListOut(BaseModel):
    id: int
    usuario_id: int
    codigo_estudiante: Optional[str] = None
    nombre_estudiante: Optional[str] = None
    sala_id: Optional[int] = None
    sala_deseada: Optional[str] = None
    tipo_sala_id: Optional[int] = None
    cantidad_integrantes: int
    puntuacion_prioridad: int
    estado: Optional[WaitingListStatusOut] = None
    notificado_en: Optional[datetime] = None
    oferta_expira_en: Optional[datetime] = None
    creado_en: datetime

    class Config:
        from_attributes = True

