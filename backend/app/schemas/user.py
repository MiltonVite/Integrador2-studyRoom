from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field

class LoginRequest(BaseModel):
    identificador: str = Field(..., description="Código institucional o correo electrónico")
    contrasena: str = Field(..., description="Contraseña de acceso")
    recordarme: Optional[bool] = False

class PermissionOut(BaseModel):
    id: int
    codigo: str
    nombre: str
    modulo: str
    descripcion: Optional[str] = None

    class Config:
        from_attributes = True

class RoleOut(BaseModel):
    id: int
    nombre: str
    descripcion: Optional[str] = None

    class Config:
        from_attributes = True

class UserBase(BaseModel):
    codigo_institucional: str
    nombre_completo: str
    correo: str
    departamento: Optional[str] = None
    telefono: Optional[str] = None
    rol_id: int
    esta_activo: Optional[bool] = True

class UserCreate(UserBase):
    password: Optional[str] = Field("password123", min_length=6)

class UserUpdate(BaseModel):
    nombre_completo: Optional[str] = None
    correo: Optional[str] = None
    departamento: Optional[str] = None
    telefono: Optional[str] = None
    rol_id: Optional[int] = None
    esta_activo: Optional[bool] = None
    password: Optional[str] = None

class UserOut(BaseModel):
    id: int
    codigo_institucional: str
    nombre_completo: str
    correo: str
    departamento: Optional[str] = None
    telefono: Optional[str] = None
    esta_activo: bool
    rol_id: int
    rol: Optional[RoleOut] = None
    creado_en: datetime
    actualizado_en: datetime

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    usuario: UserOut
    permisos: List[str] = []
