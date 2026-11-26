from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, Field

class ReservationStatusOut(BaseModel):
    id: int
    codigo: str
    nombre: str
    descripcion: Optional[str] = None

    class Config:
        from_attributes = True

class ReservationOriginOut(BaseModel):
    id: int
    codigo: str
    nombre: str

    class Config:
        from_attributes = True

class ReservationMemberOut(BaseModel):
    id: int
    usuario_id: Optional[int] = None
    codigo_estudiante: Optional[str] = None
    codigo_institucional: Optional[str] = None
    nombre_completo: Optional[str] = None
    asistio: bool

    class Config:
        from_attributes = True

class ReservationCreate(BaseModel):
    sala_id: int
    usuario_id: Optional[int] = None # Si es omitido, usa el usuario autenticado
    cantidad_integrantes: int = Field(default=1, ge=1)
    hora_inicio: datetime
    hora_fin: datetime
    notas: Optional[str] = None
    integrantes_ids: Optional[List[int]] = []
    # Soporte para reserva presencial indicando códigos de estudiantes
    codigo_estudiante: Optional[str] = None
    nombre_estudiante: Optional[str] = None
    integrantes_secundarios: Optional[List[str]] = []

class ReservationAddMember(BaseModel):
    codigo_estudiante: str = Field(..., description="Código institucional UTP del estudiante (ej: U202110456)")

class ReservationUpdate(BaseModel):
    hora_inicio: Optional[datetime] = None
    hora_fin: Optional[datetime] = None
    cantidad_integrantes: Optional[int] = None
    notas: Optional[str] = None
    estado_id: Optional[int] = None

class ReservationCancel(BaseModel):
    motivo: str = Field(default="Cancelación voluntaria", description="Motivo de la cancelación")

class ReservationOut(BaseModel):
    id: int
    id_reserva_externa: Optional[str] = None
    sala_id: int
    sala_codigo: Optional[str] = None
    sala_nombre: Optional[str] = None
    usuario_id: int
    titular_nombre: Optional[str] = None
    titular_codigo: Optional[str] = None
    estado_id: int
    estado: Optional[ReservationStatusOut] = None
    origen_id: int
    origen: Optional[ReservationOriginOut] = None
    cantidad_integrantes: int
    hora_inicio: datetime
    hora_fin: datetime
    hora_entrada: Optional[datetime] = None
    hora_salida: Optional[datetime] = None
    motivo_liberacion: Optional[str] = None
    notas: Optional[str] = None
    creado_en: datetime
    integrantes: Optional[List[ReservationMemberOut]] = []

    class Config:
        from_attributes = True

