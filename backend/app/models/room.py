from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.db.base import Base

class Pavilion(Base):
    __tablename__ = "pabellones"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), unique=True, nullable=False)
    codigo = Column(String(20), unique=True, nullable=False)
    ubicacion = Column(String(255), nullable=True)
    esta_activo = Column(Boolean, default=True, nullable=False)
    creado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    eliminado_en = Column(DateTime(timezone=True), nullable=True)

    salas = relationship("Room", back_populates="pabellon")

class RoomType(Base):
    __tablename__ = "tipos_sala"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(50), unique=True, nullable=False)
    descripcion = Column(String(255), nullable=True)
    esta_activo = Column(Boolean, default=True, nullable=False)
    creado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    eliminado_en = Column(DateTime(timezone=True), nullable=True)

    salas = relationship("Room", back_populates="tipo_sala")

class RoomStatus(Base):
    __tablename__ = "estados_sala"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(30), unique=True, nullable=False)
    nombre = Column(String(50), nullable=False)
    descripcion = Column(String(255), nullable=True)

    salas = relationship("Room", back_populates="estado")

class Room(Base):
    __tablename__ = "salas"

    id = Column(Integer, primary_key=True, index=True)
    pabellon_id = Column(Integer, ForeignKey("pabellones.id", ondelete="RESTRICT"), nullable=False, index=True)
    tipo_sala_id = Column(Integer, ForeignKey("tipos_sala.id", ondelete="RESTRICT"), nullable=False)
    estado_id = Column(Integer, ForeignKey("estados_sala.id", ondelete="RESTRICT"), nullable=False, index=True)
    nombre = Column(String(100), nullable=False)
    codigo = Column(String(30), unique=True, nullable=False, index=True)
    piso = Column(Integer, default=1, nullable=False)
    capacidad_minima = Column(Integer, default=1, nullable=False)
    capacidad_maxima = Column(Integer, nullable=False)
    esta_activa = Column(Boolean, default=True, nullable=False)
    descripcion = Column(Text, nullable=True)
    creado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    actualizado_en = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    eliminado_en = Column(DateTime(timezone=True), nullable=True, index=True)

    pabellon = relationship("Pavilion", back_populates="salas")
    tipo_sala = relationship("RoomType", back_populates="salas")
    estado = relationship("RoomStatus", back_populates="salas")
    camara = relationship("Camera", uselist=False, back_populates="sala")
    reservas = relationship("Reservation", back_populates="sala")
    alertas = relationship("Alert", back_populates="sala")
    registros_ocupacion = relationship("OccupancyRecord", back_populates="sala")

class Camera(Base):
    __tablename__ = "camaras"

    id = Column(Integer, primary_key=True, index=True)
    sala_id = Column(Integer, ForeignKey("salas.id", ondelete="RESTRICT"), unique=True, nullable=False, index=True)
    codigo_camara = Column(String(50), unique=True, nullable=False)
    ip_camara = Column(String(45), nullable=True)
    url_stream = Column(String(255), nullable=False)
    resolucion = Column(String(20), default="1920x1080")
    fps = Column(Integer, default=30)
    esta_activa = Column(Boolean, default=True, nullable=False)
    creado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    actualizado_en = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    eliminado_en = Column(DateTime(timezone=True), nullable=True)

    sala = relationship("Room", back_populates="camara")

