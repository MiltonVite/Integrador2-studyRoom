from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.db.base import Base

class Role(Base):
    __tablename__ = "roles"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(50), unique=True, nullable=False)
    descripcion = Column(String(255), nullable=True)
    esta_activo = Column(Boolean, default=True, nullable=False)
    creado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    eliminado_en = Column(DateTime(timezone=True), nullable=True)

    usuarios = relationship("User", back_populates="rol")
    permisos = relationship("RolePermission", back_populates="rol", cascade="all, delete-orphan")

class Permission(Base):
    __tablename__ = "permisos"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(50), unique=True, nullable=False, index=True)
    nombre = Column(String(100), nullable=False)
    modulo = Column(String(50), nullable=False, index=True)
    descripcion = Column(String(255), nullable=True)
    creado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    roles = relationship("RolePermission", back_populates="permiso", cascade="all, delete-orphan")

class RolePermission(Base):
    __tablename__ = "rol_permisos"

    id = Column(Integer, primary_key=True, index=True)
    rol_id = Column(Integer, ForeignKey("roles.id", ondelete="CASCADE"), nullable=False)
    permiso_id = Column(Integer, ForeignKey("permisos.id", ondelete="CASCADE"), nullable=False)
    asignado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    rol = relationship("Role", back_populates="permisos")
    permiso = relationship("Permission", back_populates="roles")

class User(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    codigo_institucional = Column(String(50), unique=True, nullable=False, index=True)
    nombre_completo = Column(String(150), nullable=False)
    correo = Column(String(150), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    rol_id = Column(Integer, ForeignKey("roles.id", ondelete="RESTRICT"), nullable=False)
    departamento = Column(String(150), nullable=True)
    telefono = Column(String(25), nullable=True)
    esta_activo = Column(Boolean, default=True, nullable=False)
    creado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    actualizado_en = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    eliminado_en = Column(DateTime(timezone=True), nullable=True, index=True)

    rol = relationship("Role", back_populates="usuarios")
    reservas = relationship("Reservation", back_populates="usuario")
    alertas_atendidas = relationship("Alert", back_populates="atendido_por")

