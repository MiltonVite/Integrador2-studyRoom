from datetime import datetime
from sqlalchemy import Column, Integer, BigInteger, String, Boolean, DateTime, ForeignKey, Text, Numeric, JSON
from sqlalchemy.orm import relationship
from app.db.base import Base

class AlertType(Base):
    __tablename__ = "tipos_alerta"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(50), unique=True, nullable=False)
    nombre = Column(String(100), nullable=False)
    severidad_defecto = Column(String(20), default="MEDIA", nullable=False)
    descripcion = Column(String(255), nullable=True)

    alertas = relationship("Alert", back_populates="tipo")

class AlertStatus(Base):
    __tablename__ = "estados_alerta"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(30), unique=True, nullable=False)
    nombre = Column(String(50), nullable=False)
    descripcion = Column(String(255), nullable=True)

    alertas = relationship("Alert", back_populates="estado")

class Alert(Base):
    __tablename__ = "alertas"

    id = Column(Integer, primary_key=True, index=True)
    sala_id = Column(Integer, ForeignKey("salas.id", ondelete="RESTRICT"), nullable=False, index=True)
    tipo_alerta_id = Column(Integer, ForeignKey("tipos_alerta.id", ondelete="RESTRICT"), nullable=False)
    estado_id = Column(Integer, ForeignKey("estados_alerta.id", ondelete="RESTRICT"), nullable=False, index=True)
    reserva_id = Column(Integer, ForeignKey("reservas.id", ondelete="SET NULL"), nullable=True)
    atendido_por_usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="RESTRICT"), nullable=True)
    descripcion = Column(Text, nullable=False)
    url_imagen_evidencia = Column(String(255), nullable=True)
    metadatos = Column(JSON, default=dict)
    creado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False, index=True)
    resuelto_en = Column(DateTime(timezone=True), nullable=True)
    eliminado_en = Column(DateTime(timezone=True), nullable=True)

    sala = relationship("Room", back_populates="alertas")
    tipo = relationship("AlertType", back_populates="alertas")
    estado = relationship("AlertStatus", back_populates="alertas")
    reserva = relationship("Reservation", back_populates="alertas")
    atendido_por = relationship("User", back_populates="alertas_atendidas")

class OccupancyRecord(Base):
    __tablename__ = "registros_ocupacion"

    id = Column(BigInteger, primary_key=True, index=True)
    sala_id = Column(Integer, ForeignKey("salas.id", ondelete="RESTRICT"), nullable=False, index=True)
    camara_id = Column(Integer, ForeignKey("camaras.id", ondelete="SET NULL"), nullable=True)
    ocupantes_detectados = Column(Integer, default=0, nullable=False)
    comida_detectada = Column(Boolean, default=False, nullable=False)
    nivel_confianza = Column(Numeric(5, 4), nullable=True)
    detalle_detecciones = Column(JSON, default=list)
    url_captura = Column(String(255), nullable=True)
    registrado_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False, index=True)

    sala = relationship("Room", back_populates="registros_ocupacion")

class SystemLog(Base):
    __tablename__ = "logs_sincronizacion_externa"

    id = Column(BigInteger, primary_key=True, index=True)
    tipo_evento = Column(String(60), nullable=False)
    id_reserva_externa = Column(String(100), nullable=True, index=True)
    datos_evento = Column(JSON, nullable=False)
    estado = Column(String(30), default="PROCESADO", nullable=False)
    mensaje_error = Column(Text, nullable=True)
    recibido_en = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False, index=True)

class SystemConfig(Base):
    __tablename__ = "configuraciones_sistema"

    clave = Column(String(80), primary_key=True, index=True)
    valor = Column(String(255), nullable=False)
    descripcion = Column(Text, nullable=True)
    actualizado_en = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

