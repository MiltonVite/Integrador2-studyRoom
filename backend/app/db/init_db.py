import logging
from datetime import datetime, timedelta
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.db.base import Base
from app.core.security import get_password_hash
from app.models.user import Role, Permission, RolePermission, User
from app.models.room import Pavilion, RoomType, RoomStatus, Room, Camera
from app.models.reservation import (
    ReservationStatus,
    ReservationOrigin,
    Reservation,
    WaitingListStatus,
    WaitingList,
)
from app.models.alert import AlertType, AlertStatus, Alert, SystemConfig

logger = logging.getLogger("studyroom.init_db")

def ensure_schema_migrations(db: Session, engine) -> None:
    """Garantiza la presencia de columnas recientes en PostgreSQL y SQLite si la BD ya existía."""
    try:
        dialect = engine.dialect.name
        cols = [
            ("reservas", "codigo_estudiante", "VARCHAR(50)"),
            ("lista_espera", "codigo_estudiante", "VARCHAR(50)"),
            ("lista_espera", "nombre_estudiante", "VARCHAR(150)"),
            ("reserva_integrantes", "codigo_estudiante", "VARCHAR(50)"),
        ]
        for table, col, col_type in cols:
            try:
                if dialect == "postgresql":
                    db.execute(text(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {col} {col_type};"))
                else:
                    db.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {col_type};"))
                db.commit()
            except Exception:
                db.rollback()

        if dialect == "postgresql":
            try:
                db.execute(text("ALTER TABLE reserva_integrantes ALTER COLUMN usuario_id DROP NOT NULL;"))
                db.commit()
            except Exception:
                db.rollback()
    except Exception as e:
        logger.warning(f"Aviso durante validación de columnas: {e}")

def init_db(db: Session, engine) -> None:
    # 0. Crear tablas y asegurar columnas si ya existen
    Base.metadata.create_all(bind=engine)
    ensure_schema_migrations(db, engine)

    # 1. ROLES
    roles_data = [
        ("ADMINISTRADOR", "Acceso total a gestión de salas, personal, configuraciones y reportes"),
        ("SUPERVISOR", "Monitoreo de salas, revisión de alertas y gestión de incidencias"),
        ("OPERADOR", "Monitoreo de cámaras, protocolo de liberación de salas y visualización"),
        ("SEGURIDAD", "Recepción de alertas de convivencia y presencia de alimentos en tiempo real"),
        ("RECEPCION_BIBLIOTECA", "Atención en módulo, consulta de salas y gestión de lista de espera"),
        ("BIBLIOTECARIO", "Gestión de biblioteca, confirmación de ingreso a salas y control de reservas"),
    ]
    roles_map = {}
    for nombre, descripcion in roles_data:
        rol = db.query(Role).filter(Role.nombre == nombre).first()
        if not rol:
            rol = Role(nombre=nombre, descripcion=descripcion)
            db.add(rol)
            db.flush()
        roles_map[nombre] = rol

    # 2. PERMISOS
    permisos_data = [
        ("VER_DASHBOARD", "Visualizar Dashboard General", "DASHBOARD", "Acceso a métricas KPI y estado general de salas"),
        ("VER_RESERVAS", "Consultar Calendario de Reservas", "RESERVAS", "Visualizar la matriz de reservas programadas"),
        ("CREAR_RESERVA", "Registrar Nueva Reserva Presencial", "RESERVAS", "Crear reservas manuales en módulo de atención"),
        ("CONFIRMAR_INGRESO", "Confirmar Llegada de Alumnos a Sala", "RESERVAS", "Permite al bibliotecario dar el check-in e iniciar el tiempo de la sala"),
        ("LIBERAR_SALA", "Ejecutar Liberación de Sala", "SALAS", "Liberar salas por protocolo de abandono o acción manual"),
        ("VER_CAMARAS", "Visualizar Cámaras en Tiempo Real", "CAMARAS", "Monitoreo de streaming RTSP y cajas delimitadoras IA"),
        ("VER_LISTA_ESPERA", "Consultar Lista de Espera", "ESPERA", "Ver estudiantes en cola de espera prioritaria"),
        ("ASIGNAR_LISTA_ESPERA", "Asignar Salas a Lista de Espera", "ESPERA", "Asignar espacios liberados a postulantes en cola"),
        ("VER_INCIDENCIAS_IA", "Consultar Auditoría e Incidencias IA", "ALERTAS", "Ver alertas de comida, desocupación o aforo"),
        ("RESOLVER_INCIDENCIA", "Resolver o Descartar Incidencias", "ALERTAS", "Confirmar liberación de sala o descartar falsos positivos"),
        ("VER_USUARIOS", "Consultar Directorio de Personal", "USUARIOS", "Ver lista de personal institucional autorizado"),
        ("GESTIONAR_USUARIOS", "Crear y Modificar Personal", "USUARIOS", "Registrar, editar y suspender cuentas de personal"),
        ("VER_CONFIGURACION", "Visualizar Configuración del Sistema", "CONFIGURACION", "Ver parámetros de tiempos y modelos de visión"),
        ("EDITAR_CONFIGURACION", "Modificar Parámetros y Tolerancias", "CONFIGURACION", "Ajustar minutos de tolerancia y umbrales IA"),
        ("USAR_SIMULADOR", "Ejecutar Simulador de Eventos IA", "SIMULADOR", "Disparar eventos sintéticos para pruebas de integración"),
    ]
    permisos_map = {}
    for codigo, nombre, modulo, descripcion in permisos_data:
        perm = db.query(Permission).filter(Permission.codigo == codigo).first()
        if not perm:
            perm = Permission(codigo=codigo, nombre=nombre, modulo=modulo, descripcion=descripcion)
            db.add(perm)
            db.flush()
        permisos_map[codigo] = perm

    # 3. MATRIZ ROL_PERMISOS
    matriz_asignaciones = {
        "ADMINISTRADOR": list(permisos_map.keys()),
        "SUPERVISOR": [
            "VER_DASHBOARD", "VER_RESERVAS", "CREAR_RESERVA", "LIBERAR_SALA",
            "VER_CAMARAS", "VER_LISTA_ESPERA", "ASIGNAR_LISTA_ESPERA",
            "VER_INCIDENCIAS_IA", "RESOLVER_INCIDENCIA", "USAR_SIMULADOR"
        ],
        "OPERADOR": [
            "VER_DASHBOARD", "VER_RESERVAS", "LIBERAR_SALA",
            "VER_CAMARAS", "VER_INCIDENCIAS_IA", "RESOLVER_INCIDENCIA", "USAR_SIMULADOR"
        ],
        "SEGURIDAD": [
            "VER_DASHBOARD", "VER_CAMARAS", "VER_INCIDENCIAS_IA"
        ],
        "RECEPCION_BIBLIOTECA": [
            "VER_DASHBOARD", "VER_RESERVAS", "CREAR_RESERVA", "CONFIRMAR_INGRESO",
            "LIBERAR_SALA", "VER_LISTA_ESPERA", "ASIGNAR_LISTA_ESPERA", "VER_CAMARAS"
        ],
        "BIBLIOTECARIO": [
            "VER_DASHBOARD", "VER_RESERVAS", "CREAR_RESERVA", "CONFIRMAR_INGRESO",
            "LIBERAR_SALA", "VER_LISTA_ESPERA", "ASIGNAR_LISTA_ESPERA", "VER_CAMARAS"
        ],
    }
    for rol_nombre, perms in matriz_asignaciones.items():
        rol = roles_map[rol_nombre]
        for p_code in perms:
            p = permisos_map[p_code]
            rp = db.query(RolePermission).filter(
                RolePermission.rol_id == rol.id,
                RolePermission.permiso_id == p.id
            ).first()
            if not rp:
                db.add(RolePermission(rol_id=rol.id, permiso_id=p.id))

    # 4. CUENTAS DE PERSONAL PRINCIPALES (ADMINISTRADOR Y BIBLIOTECARIO)
    default_password_hash = get_password_hash("123456")

    # 4.1 Super Administrador
    admin_user = db.query(User).filter(User.codigo_institucional == "ADM001").first()
    if not admin_user:
        admin_user = User(
            codigo_institucional="ADM001",
            nombre_completo="Administrador General",
            correo="admin@universidad.edu.pe",
            password_hash=default_password_hash,
            rol_id=roles_map["ADMINISTRADOR"].id,
            departamento="Dirección de Tecnologías de la Información",
            telefono="+51987654321",
            esta_activo=True
        )
        db.add(admin_user)
    else:
        admin_user.password_hash = default_password_hash
        admin_user.esta_activo = True
        admin_user.eliminado_en = None

    # 4.2 Bibliotecario de Campus
    rol_biblio = roles_map.get("BIBLIOTECARIO") or roles_map["RECEPCION_BIBLIOTECA"]
    biblio_user = db.query(User).filter(User.codigo_institucional == "BIB001").first()
    if not biblio_user:
        biblio_user = User(
            codigo_institucional="BIB001",
            nombre_completo="Lic. Rosa Bibliotecaria",
            correo="biblioteca@utp.edu.pe",
            password_hash=default_password_hash,
            rol_id=rol_biblio.id,
            departamento="Biblioteca y Salas de Estudio",
            telefono="+51987112233",
            esta_activo=True
        )
        db.add(biblio_user)
    else:
        biblio_user.password_hash = default_password_hash
        biblio_user.rol_id = rol_biblio.id
        biblio_user.esta_activo = True
        biblio_user.eliminado_en = None

    # Limpieza segura: Reasignar reservas de estudiantes previos al admin y removerlos del directorio de personal
    try:
        estudiantes_erroneos = db.query(User).filter(User.departamento == "Estudiante UTP").all()
        for est in estudiantes_erroneos:
            db.query(Reservation).filter(Reservation.usuario_id == est.id).update(
                {"usuario_id": admin_user.id, "codigo_estudiante": est.codigo_institucional},
                synchronize_session=False
            )
            db.query(WaitingList).filter(WaitingList.usuario_id == est.id).update(
                {"usuario_id": admin_user.id, "codigo_estudiante": est.codigo_institucional},
                synchronize_session=False
            )
            db.delete(est)
        db.flush()
    except Exception as ex_clean:
        logger.warning(f"Aviso durante sanitización de usuarios: {ex_clean}")
        db.rollback()

    # 5. PABELLONES
    pab = db.query(Pavilion).filter(Pavilion.codigo == "PAB-A").first()
    if not pab:
        pab = Pavilion(nombre="Pabellón A", codigo="PAB-A", ubicacion="Campus Piura")
        db.add(pab)
        db.flush()

    # 6. TIPOS DE SALA
    tipos_data = [
        ("SALA_GRUPAL", "Sala equipada para trabajo en equipo, con pizarra y monitor"),
        ("SALA_SILENCIOSA", "Espacio individual diseñado para lectura y concentración"),
        ("SALA_PROYECTOS", "Sala con mesas colaborativas y tomas para laptops"),
    ]
    tipos_map = {}
    for nombre, desc in tipos_data:
        ts = db.query(RoomType).filter(RoomType.nombre == nombre).first()
        if not ts:
            ts = RoomType(nombre=nombre, descripcion=desc)
            db.add(ts)
            db.flush()
        tipos_map[nombre] = ts

    # 7. ESTADOS DE SALA
    estados_sala_data = [
        ("DISPONIBLE", "Disponible", "La sala está libre y lista para su uso"),
        ("RESERVADA", "Reservada", "La sala cuenta con una reserva activa próxima a iniciar"),
        ("OCUPADA", "Ocupada", "La sala se encuentra actualmente con estudiantes dentro"),
        ("MANTENIMIENTO", "En Mantenimiento", "La sala no está disponible por reparaciones"),
        ("LIMPIEZA", "En Limpieza", "La sala está en proceso de limpieza y desinfección"),
        ("DESHABILITADA", "Deshabilitada", "La sala se encuentra fuera de servicio"),
    ]
    estados_sala_map = {}
    for codigo, nom, desc in estados_sala_data:
        es = db.query(RoomStatus).filter(RoomStatus.codigo == codigo).first()
        if not es:
            es = RoomStatus(codigo=codigo, nombre=nom, descripcion=desc)
            db.add(es)
            db.flush()
        estados_sala_map[codigo] = es

    # 8. SALAS FÍSICAS (Salas 101 a 106 - Todas Disponibles para su Uso)
    salas_data = [
        ("Sala 101", "SALA-A101", 1, 1, 6, "DISPONIBLE", "CAM-A101"),
        ("Sala 102", "SALA-A102", 1, 1, 6, "DISPONIBLE", "CAM-A102"),
        ("Sala 103", "SALA-A103", 1, 1, 6, "DISPONIBLE", "CAM-A103"),
        ("Sala 104", "SALA-A104", 1, 1, 6, "DISPONIBLE", "CAM-A104"),
        ("Sala 105", "SALA-A105", 1, 1, 6, "DISPONIBLE", "CAM-A105"),
        ("Sala 106", "SALA-A106", 1, 1, 6, "DISPONIBLE", "CAM-A106"),
    ]
    salas_map = {}
    for nom, cod, piso, c_min, c_max, est_cod, cam_cod in salas_data:
        sala = db.query(Room).filter(Room.codigo == cod).first()
        if not sala:
            sala = Room(
                pabellon_id=pab.id,
                tipo_sala_id=tipos_map["SALA_GRUPAL"].id,
                estado_id=estados_sala_map[est_cod].id,
                nombre=nom,
                codigo=cod,
                piso=piso,
                capacidad_minima=c_min,
                capacidad_maxima=c_max,
                descripcion="Equipada con PC, pizarra acrílica y tomas eléctricas."
            )
            db.add(sala)
            db.flush()

            # Cámara asociada
            cam = Camera(
                sala_id=sala.id,
                codigo_camara=cam_cod,
                ip_camara=f"192.168.1.{100 + sala.id}",
                url_stream=f"rtsp://admin:stream2026@192.168.1.{100 + sala.id}:554/live/ch1",
                resolucion="1920x1080",
                fps=30
            )
            db.add(cam)
        salas_map[cod] = sala

    # 9. ESTADOS DE RESERVA
    estados_reserva_data = [
        ("CONFIRMADA", "Confirmada", "Reserva confirmada a la espera de inicio"),
        ("EN_USO", "En Uso", "Reserva activa con ocupantes en la sala"),
        ("COMPLETADA", "Completada", "Reserva finalizada satisfactoriamente"),
        ("CANCELADA", "Cancelada", "Reserva cancelada por el usuario o administrador"),
        ("LIBERADA_AUTOMATICA", "Liberada Automáticamente", "Liberada por el sistema tras detectar sala vacía"),
        ("NO_ASISTIO", "No Asistió", "Cancelada automáticamente por no presentarse"),
    ]
    estados_reserva_map = {}
    for codigo, nom, desc in estados_reserva_data:
        er = db.query(ReservationStatus).filter(ReservationStatus.codigo == codigo).first()
        if not er:
            er = ReservationStatus(codigo=codigo, nombre=nom, descripcion=desc)
            db.add(er)
            db.flush()
        estados_reserva_map[codigo] = er

    # 10. ORÍGENES DE RESERVA
    origenes_data = [
        ("APP_UNIVERSIDAD", "App Universitaria", "Sincronizada desde app externa"),
        ("MANUAL", "Asignación Manual", "Generada presencialmente en módulo"),
        ("LISTA_ESPERA_AUTO", "Lista de Espera Automática", "Reasignada automáticamente"),
    ]
    origenes_map = {}
    for codigo, nom, desc in origenes_data:
        orig = db.query(ReservationOrigin).filter(ReservationOrigin.codigo == codigo).first()
        if not orig:
            orig = ReservationOrigin(codigo=codigo, nombre=nom, descripcion=desc)
            db.add(orig)
            db.flush()
        origenes_map[codigo] = orig

    # 11. ESTADOS DE LISTA DE ESPERA
    estados_lista_data = [
        ("EN_ESPERA", "En Espera", "Estudiante esperando asignación"),
        ("NOTIFICADO", "Notificado", "Espacio liberado y notificado"),
        ("ASIGNADO", "Asignado", "Aceptó y convertido en reserva"),
        ("EXPIRADO", "Expirado", "No respondió a tiempo"),
        ("CANCELADO", "Cancelado", "Solicitud cancelada"),
    ]
    estados_lista_map = {}
    for codigo, nom, desc in estados_lista_data:
        el = db.query(WaitingListStatus).filter(WaitingListStatus.codigo == codigo).first()
        if not el:
            el = WaitingListStatus(codigo=codigo, nombre=nom, descripcion=desc)
            db.add(el)
            db.flush()
        estados_lista_map[codigo] = el

    # 12. TIPOS DE ALERTA
    tipos_alerta_data = [
        ("COMIDA_PROHIBIDA", "Detección de Alimentos Prohibidos", "ALTA", "Consumo de alimentos o bebidas no permitidas"),
        ("SOBREPOBLACION", "Exceso de Aforo", "MEDIA", "Personas detectadas superan capacidad máxima"),
        ("SALA_ABANDONADA", "Sala de Estudio Abandonada", "CRITICA", "Sala vacía con reserva activa"),
        ("INGRESO_NO_AUTORIZADO", "Ocupación sin Reserva", "ALTA", "Personas en sala sin reserva activa"),
        ("NO_PRESENTACION", "No Presentación (No-Show)", "BAJA", "Titular no asistió dentro de los minutos de gracia"),
    ]
    tipos_alerta_map = {}
    for codigo, nom, sev, desc in tipos_alerta_data:
        ta = db.query(AlertType).filter(AlertType.codigo == codigo).first()
        if not ta:
            ta = AlertType(codigo=codigo, nombre=nom, severidad_defecto=sev, descripcion=desc)
            db.add(ta)
            db.flush()
        tipos_alerta_map[codigo] = ta

    # 13. ESTADOS DE ALERTA
    estados_alerta_data = [
        ("PENDIENTE", "Pendiente", "Alerta recién generada"),
        ("NOTIFICADA", "Notificada", "Alerta enviada a personal"),
        ("RESUELTA", "Resuelta", "Incidencia resuelta"),
        ("DESCARTADA", "Descartada", "Falso positivo descartado"),
    ]
    estados_alerta_map = {}
    for codigo, nom, desc in estados_alerta_data:
        ea = db.query(AlertStatus).filter(AlertStatus.codigo == codigo).first()
        if not ea:
            ea = AlertStatus(codigo=codigo, nombre=nom, descripcion=desc)
            db.add(ea)
            db.flush()
        estados_alerta_map[codigo] = ea

    # 14. CONFIGURACIONES DEL SISTEMA
    configs_data = [
        ("MINUTOS_TOLERANCIA_ABANDONO", "10", "Tiempo en minutos con sala vacía antes de liberarla automáticamente"),
        ("MINUTOS_GRACIA_NO_ASISTENCIA", "10", "Tolerancia máxima de 10 minutos para iniciar la sala tras la hora de inicio"),
        ("MINUTOS_RESPUESTA_LISTA_ESPERA", "5", "Tiempo otorgado al estudiante en cola para aceptar"),
        ("UMBRAL_CONFIANZA_DETECCION_COMIDA", "0.65", "Confianza mínima de detección de comida/bebida"),
        ("INTERVALO_ANALISIS_SEGUNDOS", "10", "Frecuencia de captura y procesamiento en segundos"),
        ("DURACION_MIN_MINUTOS", "60", "Duración mínima permitida para una reserva"),
        ("DURACION_MAX_MINUTOS", "120", "Duración máxima permitida para una reserva"),
        ("DETECTAR_MOCHILAS", "true", "Habilitar detección de pertenencias personales"),
        ("AUTO_NOTIFICAR_ESPERA", "true", "Notificar y reasignar automáticamente a lista de espera"),
    ]
    for clave, valor, desc in configs_data:
        cfg = db.query(SystemConfig).filter(SystemConfig.clave == clave).first()
        if not cfg:
            cfg = SystemConfig(clave=clave, valor=valor, descripcion=desc)
            db.add(cfg)

    db.commit()
    logger.info("Base de datos inicializada limpiamente con superusuario y catálogos esenciales.")

