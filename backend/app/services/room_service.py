from datetime import datetime, timedelta, timezone
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.room import Room, RoomStatus
from app.models.reservation import Reservation, ReservationStatus
from app.models.alert import SystemConfig
from app.services.queue_service import QueueService

def _to_naive_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if getattr(dt, "tzinfo", None) is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt

class RoomService:
    @staticmethod
    def get_rooms_with_operations(db: Session) -> List[Dict[str, Any]]:
        salas = db.query(Room).filter(Room.eliminado_en.is_(None)).order_by(Room.id.asc()).all()
        now_local = datetime.now()
        now_naive = now_local
        now_aware = now_local.astimezone()
        result = []

        # Obtener minutos de tolerancia configurados
        config_abandono = db.query(SystemConfig).filter(SystemConfig.clave == "MINUTOS_TOLERANCIA_ABANDONO").first()
        minutos_abandono = int(config_abandono.valor) if config_abandono and config_abandono.valor.isdigit() else 10

        estado_en_uso = db.query(ReservationStatus).filter(ReservationStatus.codigo == "EN_USO").first()
        estado_confirmada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "CONFIRMADA").first()

        for s in salas:
            # Buscar si tiene reserva activa o programada próxima
            reserva_activa = None
            if estado_en_uso or estado_confirmada:
                # 1. Primero buscar reserva en curso ahora mismo
                reserva_activa = db.query(Reservation).filter(
                    Reservation.sala_id == s.id,
                    Reservation.eliminado_en.is_(None),
                    Reservation.estado_id.in_([e.id for e in [estado_en_uso, estado_confirmada] if e is not None]),
                    Reservation.hora_inicio <= now_aware,
                    Reservation.hora_fin >= now_aware
                ).order_by(Reservation.hora_inicio.asc()).first()

                # Fallback para SQLite si now_aware no coincide
                if not reserva_activa:
                    reserva_activa = db.query(Reservation).filter(
                        Reservation.sala_id == s.id,
                        Reservation.eliminado_en.is_(None),
                        Reservation.estado_id.in_([e.id for e in [estado_en_uso, estado_confirmada] if e is not None]),
                        Reservation.hora_inicio <= now_naive,
                        Reservation.hora_fin >= now_naive
                    ).order_by(Reservation.hora_inicio.asc()).first()

                # 2. Si no hay en curso, buscar la reserva más próxima del día
                if not reserva_activa:
                    reserva_activa = db.query(Reservation).filter(
                        Reservation.sala_id == s.id,
                        Reservation.eliminado_en.is_(None),
                        Reservation.estado_id.in_([e.id for e in [estado_en_uso, estado_confirmada] if e is not None]),
                        Reservation.hora_inicio >= now_aware - timedelta(hours=2)
                    ).order_by(Reservation.hora_inicio.asc()).first()

                if not reserva_activa:
                    reserva_activa = db.query(Reservation).filter(
                        Reservation.sala_id == s.id,
                        Reservation.eliminado_en.is_(None),
                        Reservation.estado_id.in_([e.id for e in [estado_en_uso, estado_confirmada] if e is not None]),
                        Reservation.hora_inicio >= now_naive - timedelta(hours=2)
                    ).order_by(Reservation.hora_inicio.asc()).first()

            tiempo_restante_min = 0
            reserva_data = None
            ocupantes_actuales = 0

            if reserva_activa:
                hf_naive = _to_naive_utc(reserva_activa.hora_fin)
                hi_naive = _to_naive_utc(reserva_activa.hora_inicio)
                if hf_naive:
                    delta = hf_naive - now_naive
                    tiempo_restante_min = max(0, int(delta.total_seconds() // 60))
                ocupantes_actuales = reserva_activa.cantidad_integrantes
                acompanantes_codigos = [
                    m.codigo_estudiante
                    for m in reserva_activa.integrantes
                    if m.codigo_estudiante and m.eliminado_en is None
                ]
                codigo_clean = reserva_activa.codigo_estudiante or (reserva_activa.usuario.codigo_institucional if reserva_activa.usuario else "U22233718")
                nombre_clean = f"Alumno {codigo_clean}" if reserva_activa.codigo_estudiante else (reserva_activa.usuario.nombre_completo if reserva_activa.usuario else "Alumno UTP")
                
                reserva_data = {
                    "id": reserva_activa.id_reserva_externa or f"RES-{reserva_activa.id}",
                    "reserva_db_id": reserva_activa.id,
                    "estudiante": nombre_clean,
                    "codigo_alumno": codigo_clean,
                    "codigo_estudiante": codigo_clean,
                    "titular_codigo": codigo_clean,
                    "integrantes": reserva_activa.cantidad_integrantes,
                    "acompanantes": acompanantes_codigos,
                    "hora_inicio": reserva_activa.hora_inicio.strftime("%H:%M") if reserva_activa.hora_inicio else "",
                    "hora_fin": reserva_activa.hora_fin.strftime("%H:%M") if reserva_activa.hora_fin else "",
                    "fecha": reserva_activa.hora_inicio.strftime("%Y-%m-%d") if reserva_activa.hora_inicio else "",
                    "notas": reserva_activa.notas,
                    "validado_ia": True
                }

            codigo_estado = s.estado.codigo if s.estado else "DISPONIBLE"
            
            # Map room status to front convention
            front_estado = "LIBRE"
            protocolo_segundos = 0
            if codigo_estado in ["MANTENIMIENTO", "LIMPIEZA", "DESHABILITADA"]:
                front_estado = codigo_estado
            elif reserva_activa:
                reserva_codigo_estado = reserva_activa.estado.codigo if reserva_activa.estado else "CONFIRMADA"
                hi_naive = _to_naive_utc(reserva_activa.hora_inicio)
                hf_naive = _to_naive_utc(reserva_activa.hora_fin)
                # Solo pasa a OCUPADA si fue iniciada formalmente (EN_USO) y está en el rango de tiempo
                if reserva_codigo_estado == "EN_USO" and hi_naive and hf_naive and hi_naive <= now_naive <= hf_naive:
                    front_estado = "OCUPADA"
                else:
                    front_estado = "RESERVADA"
                    # Si no ha sido iniciada formalmente, no corre tiempo de uso aún
                    if reserva_codigo_estado != "EN_USO":
                        tiempo_restante_min = 0
            elif codigo_estado == "OCUPADA":
                front_estado = "OCUPADA"
            elif codigo_estado == "RESERVADA":
                front_estado = "RESERVADA"
            else:
                front_estado = "LIBRE"

            room_dict = {
                "id": s.id,
                "numero": s.id,
                "codigo": s.codigo,
                "nombre": s.nombre,
                "piso": s.piso,
                "capacidad_minima": s.capacidad_minima,
                "capacidad_maxima": s.capacidad_maxima,
                "capacidad": s.capacidad_maxima,
                "esta_activa": s.esta_activa,
                "descripcion": s.descripcion,
                "pabellon": {
                    "id": s.pabellon.id,
                    "nombre": s.pabellon.nombre,
                    "codigo": s.pabellon.codigo,
                    "ubicacion": s.pabellon.ubicacion,
                } if s.pabellon else None,
                "tipo_sala": {
                    "id": s.tipo_sala.id,
                    "nombre": s.tipo_sala.nombre,
                    "descripcion": s.tipo_sala.descripcion,
                } if s.tipo_sala else None,
                "estado": {
                    "id": s.estado.id,
                    "codigo": s.estado.codigo,
                    "nombre": s.estado.nombre,
                    "descripcion": s.estado.descripcion,
                } if s.estado else None,
                "camara": {
                    "id": s.camara.id,
                    "codigo_camara": s.camara.codigo_camara,
                    "ip_camara": s.camara.ip_camara,
                    "url_stream": s.camara.url_stream,
                    "resolucion": s.camara.resolucion,
                    "fps": s.camara.fps,
                    "esta_activa": s.camara.esta_activa,
                } if s.camara else None,
                "equipamiento": {
                    "pc": True,
                    "pizarra": True,
                    "sillas": s.capacidad_maxima
                },
                "estado_front": front_estado,
                "ocupantes_actuales": ocupantes_actuales,
                "tiempo_restante_min": tiempo_restante_min,
                "protocolo_segundos": protocolo_segundos,
                "rtsp_status": "OK/Conectado" if s.camara and s.camara.esta_activa else "Desconectado",
                "reserva_actual": reserva_data
            }
            result.append(room_dict)

        return result

    @staticmethod
    def release_room(db: Session, sala_id: int, motivo: str = "SALIDA_MANUAL", asignar_espera: bool = True) -> Dict[str, Any]:
        sala = db.query(Room).filter(Room.id == sala_id, Room.eliminado_en.is_(None)).first()
        if not sala:
            raise ValueError(f"Sala con ID {sala_id} no encontrada.")

        now = datetime.utcnow()
        # Buscar reservas en curso para esta sala
        estado_en_uso = db.query(ReservationStatus).filter(ReservationStatus.codigo == "EN_USO").first()
        estado_confirmada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "CONFIRMADA").first()
        estado_completada = db.query(ReservationStatus).filter(ReservationStatus.codigo == "COMPLETADA").first()
        estado_liberada_auto = db.query(ReservationStatus).filter(ReservationStatus.codigo == "LIBERADA_AUTOMATICA").first()

        reservas_activas = db.query(Reservation).filter(
            Reservation.sala_id == sala.id,
            Reservation.eliminado_en.is_(None),
            Reservation.estado_id.in_([e.id for e in [estado_en_uso, estado_confirmada] if e is not None])
        ).all()

        for r in reservas_activas:
            if "ABANDONO" in motivo or "AUTOMATICA" in motivo:
                r.estado_id = estado_liberada_auto.id if estado_liberada_auto else r.estado_id
            else:
                r.estado_id = estado_completada.id if estado_completada else r.estado_id
            r.hora_salida = now
            r.motivo_liberacion = motivo

        # Cambiar estado de sala a DISPONIBLE
        estado_disponible = db.query(RoomStatus).filter(RoomStatus.codigo == "DISPONIBLE").first()
        if estado_disponible:
            sala.estado_id = estado_disponible.id

        db.commit()

        # Reasignar a lista de espera si está habilitado
        nueva_reserva_espera = None
        if asignar_espera:
            nueva_reserva_espera = QueueService.process_waiting_list(db, sala_id)

        return {
            "mensaje": f"Sala {sala.nombre} liberada exitosamente.",
            "sala_id": sala.id,
            "nuevo_estado": "DISPONIBLE" if not nueva_reserva_espera else "OCUPADA",
            "reasignado_a_espera": bool(nueva_reserva_espera),
            "reserva_espera_id": nueva_reserva_espera.id if nueva_reserva_espera else None
        }

