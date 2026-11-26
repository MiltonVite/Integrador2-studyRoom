from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.db.base import Base

class ReservationStatus(Base):
    __tablename__ = "estados_reserva"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(30), unique=True, nullable=False)
    nombre = Column(String(50), nullable=False)
    descripcion = Column(String(255), nullable=True)

    reservas = relationship("Reservation", back_populates="estado")

class ReservationOrigin(Base):
    __tablename__ = "origenes_reserva"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(30), unique=True, nullable=False)
    nombre = Column(String(50), nullable=False)
    descripcion = Column(String(255), nullable=True)

    reservas = relationship("Reservation", back_populates="origen")

class Reservation(Base):
    __tablename__ = "reservas"

    id = Column(Integer, primary_key=True, index=True)
    id_reserva_externa = Column(String(100), unique=True, nullable=True, index=True)
    sala_id = Column(Integer, ForeignKey("salas.id", ondelete="RESTRICT"), nullable=False, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="RESTRICT"), nullable=False, index=True)
    codigo_estudiante = Column(String(50), nullable=True, index=True)
    estado_id = Column(Integer, ForeignKey("estados_reserva.id", ondelete="RESTRICT"), nullable=False, index=True)
    origen_id = Column(Integer, ForeignKey("origenes_reserva.id", ondelete="RESTRICT"), nullable=False)
    cantidad_integrantes = Column(Integer, default=1, nullable=False)
    hora_inicio = Column(DateTime(timezone=True), nullable=False)
    hora_fin = Column(DateTime(timezone=True), nullable=False)
    hora_entrada = Column(DateTime(timezone=True), nullable=True)
    hora_salida = Column(DateTime(timezone=True), nullable=True)
    motivo_liberacion = Column(String(150), nullable=True)
    notas = Column(Text, nullable=True)
    creado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    actualizado_en = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    eliminado_en = Column(DateTime(timezone=True), nullable=True, index=True)

    sala = relationship("Room", back_populates="reservas")
    usuario = relationship("User", back_populates="reservas")
    estado = relationship("ReservationStatus", back_populates="reservas")
    origen = relationship("ReservationOrigin", back_populates="reservas")
    integrantes = relationship("ReservationMember", back_populates="reserva", cascade="all, delete-orphan")
    alertas = relationship("Alert", back_populates="reserva")

class ReservationMember(Base):
    __tablename__ = "reserva_integrantes"

    id = Column(Integer, primary_key=True, index=True)
    reserva_id = Column(Integer, ForeignKey("reservas.id", ondelete="RESTRICT"), nullable=False, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="RESTRICT"), nullable=True)
    codigo_estudiante = Column(String(50), nullable=True, index=True)
    asistio = Column(Boolean, default=False)
    agregado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    eliminado_en = Column(DateTime(timezone=True), nullable=True)

    reserva = relationship("Reservation", back_populates="integrantes")
    usuario = relationship("User")

class WaitingListStatus(Base):
    __tablename__ = "estados_lista_espera"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(30), unique=True, nullable=False)
    nombre = Column(String(50), nullable=False)
    descripcion = Column(String(255), nullable=True)

    solicitudes = relationship("WaitingList", back_populates="estado")

class WaitingList(Base):
    __tablename__ = "lista_espera"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="RESTRICT"), nullable=False, index=True)
    codigo_estudiante = Column(String(50), nullable=True, index=True)
    nombre_estudiante = Column(String(150), nullable=True)
    sala_id = Column(Integer, ForeignKey("salas.id", ondelete="RESTRICT"), nullable=True)
    tipo_sala_id = Column(Integer, ForeignKey("tipos_sala.id", ondelete="RESTRICT"), nullable=True)
    estado_id = Column(Integer, ForeignKey("estados_lista_espera.id", ondelete="RESTRICT"), nullable=False, index=True)
    cantidad_integrantes = Column(Integer, default=1, nullable=False)
    puntuacion_prioridad = Column(Integer, default=0, nullable=False)
    notificado_en = Column(DateTime(timezone=True), nullable=True)
    oferta_expira_en = Column(DateTime(timezone=True), nullable=True)
    creado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    actualizado_en = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    eliminado_en = Column(DateTime(timezone=True), nullable=True)

    usuario = relationship("User")
    sala = relationship("Room")
    tipo_sala = relationship("RoomType")
    estado = relationship("WaitingListStatus", back_populates="solicitudes")

