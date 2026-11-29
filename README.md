# Sistema Inteligente de Gestión de Salas de Estudio (UTP)

Plataforma integral para la supervisión, reserva y automatización de salas de estudio universitarias, implementando control de acceso basado en roles (**RBAC**), política de **Borrado Lógico (Soft Delete)** y reglas de negocio automatizadas.

---

## 🏛️ Arquitectura del Sistema

El proyecto está diseñado bajo una arquitectura modular y desacoplada:

1. **Frontend Web:** React 18 + Vite 5 + Lucide Icons + React Hook Form + Zod.
2. **Backend REST API:** FastAPI + SQLAlchemy 2.0 + Pydantic v2 + JWT (OAuth2) + Bcrypt.
3. **Base de Datos:** PostgreSQL 16 (Normalizada en 3FN con Borrado Lógico e integridad referencial `ON DELETE RESTRICT`) con soporte de fallback SQLite en desarrollo local.
4. **Contenerización:** Docker y Docker Compose para orquestación de servicios (`db`, `backend`, `frontend`).

---

## 🚀 Módulos Implementados

### 1. Autenticación & Permisos (RBAC)
- Login institucional mediante **Código UTP** (ej. `ADM001`, `U20211045`) o **Correo Institucional** (`@utp.edu.pe`).
- Emisión y validación de tokens **JWT** con expiración configurable.
- Roles configurados: `ADMINISTRADOR`, `SUPERVISOR`, `OPERADOR`, `SEGURIDAD`, `RECEPCION_BIBLIOTECA`.
- Catálogo de 14 permisos atómicos: `VER_DASHBOARD`, `VER_RESERVAS`, `CREAR_RESERVA`, `LIBERAR_SALA`, `VER_CAMARAS`, `VER_LISTA_ESPERA`, `ASIGNAR_LISTA_ESPERA`, `VER_INCIDENCIAS_IA`, `RESOLVER_INCIDENCIA`, `VER_USUARIOS`, `GESTIONAR_USUARIOS`, `VER_CONFIGURACION`, `EDITAR_CONFIGURACION`, `USAR_SIMULADOR`.

### 2. CRUD y Directorio de Personal
- Listado con filtros por rol, estado (`ACTIVO` / `INACTIVO`) y búsqueda por texto.
- Registro y actualización de cuentas con validación Zod / Pydantic.
- Activación y suspensión rápida de usuarios (`PATCH /users/{id}/toggle-status`).
- Borrado lógico (`DELETE /users/{id}` preserva registro en BD con `eliminado_en`).

### 3. Infraestructura y Gestión de Salas
- Listado de salas físicas (Salas 101 a 106) con aforo mínimo y máximo, equipamiento y cámara asociada.
- Protocolo de Liberación de Salas (`POST /rooms/{id}/release`) con registro de motivo de auditoría y reasignación automática a lista de espera.
- Actualización de estado operativo (`DISPONIBLE`, `RESERVADA`, `OCUPADA`, `MANTENIMIENTO`, `LIMPIEZA`, `DESHABILITADA`).

### 4. Reservas de Salas
- Creación de reservas presenciales o externas con validación de:
  - Aforo (`capacidad_minima <= integrantes <= capacidad_maxima`).
  - Solapamiento de horarios (prevención de reservas simultáneas en la misma sala).
  - Duración máxima permitida (según parámetro `DURACION_MAX_MINUTOS`).
- Flujo de Check-in (`POST /reservations/{id}/check-in`).
- Finalización de reserva y cancelación con liberación de sala.

### 5. Lista de Espera Inteligente
- Registro de solicitudes en cola por prioridad y orden de llegada.
- Algoritmo de asignación automática cuando una sala se libera.
- Asignación manual asistida por el operador desde el panel.

### 6. Reglas del Sistema y Configuración
- Parámetros dinámicos en base de datos (`configuraciones_sistema`):
  - `MINUTOS_TOLERANCIA_ABANDONO`: Tolerancia sin ocupantes antes de la liberación automática.
  - `MINUTOS_GRACIA_NO_ASISTENCIA`: Tiempo de espera para No-Shows.
  - `DURACION_MIN_MINUTOS` y `DURACION_MAX_MINUTOS`: Límites de reserva.
  - `AUTO_NOTIFICAR_ESPERA`: Asignación automática a lista de espera.
  - `UMBRAL_CONFIANZA_DETECCION_COMIDA`: Sensibilidad para reportar incidencias.

### 7. Centro de Alertas e Incidencias
- Listado filtrado por severidad (`CRITICA`, `ALTA`, `MEDIA`, `BAJA`, `INFO`).
- Resolución con acciones: `CONFIRMAR_LIBERACION`, `MANTENER_RESERVA`, `DESCARTAR`.
- Trazabilidad del usuario que atendió la alerta (`atendido_por_usuario_id`).

### 8. Simulador de Integración y Webhooks
- Webhook para recepción de reservas externas desde la app universitaria.
- Simulador interactivo en el frontend para probar:
  1. Abandono de sala (activa cuenta regresiva de liberación).
  2. Detección de alimentos prohibidos.
  3. Reserva entrante desde la app móvil.

---

## 🔑 Credenciales de Acceso Oficiales (2 Roles Principales)

El sistema opera con dos perfiles oficiales preconfigurados para la administración y operación diaria del campus:

| Perfil / Cargo | Código Institucional | Correo UTP | Contraseña | Rol en Sistema | Funciones y Permisos Clave |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Super Administrador** | `ADM001` | `admin@universidad.edu.pe` | `123456` | `ADMINISTRADOR` | **Acceso Total**: Control total del campus, configuración de reglas y tolerancias, gestión de personal, reportes y supervisión integral. |
| **Bibliotecario de Campus** | `BIB001` | `biblioteca@utp.edu.pe` | `123456` | `BIBLIOTECARIO` | **Operación de Salas**: Confirmación e inicio de sala (**Opción de Iniciar Sala con tolerancia máxima de 10 min**), reservas presenciales, control de aforo, monitoreo de cámaras y asignación de lista de espera. |

> [!IMPORTANT]
> **Protocolo de Inicio de Sala y Tolerancia de 10 Minutos:**
> El sistema sincroniza en tiempo real con la **hora local de la PC** (`new Date()` / local time) y aplica el siguiente flujo de negocio:
> 1. **Anticipación (> 5 minutos antes)**: La sala se mantiene en estado **`• RESERVADA`** (no ocupada). El botón **`Iniciar Sala`** permanece bloqueado con candado informando la hora exacta en que se habilitará (`5 min antes`).
> 2. **Habilitación (5 minutos antes de la hora de reserva)**: Exactamente **5 minutos antes** de la hora de inicio, el botón **`▶ Iniciar Sala`** se activa en verde esmeralda para permitir el ingreso anticipado o validación del grupo.
> 3. **Tolerancia y Liberación Automática (10 minutos después de la hora de reserva)**: Al llegar la hora de inicio de la reserva, corre una cuenta regresiva estricta de **10 minutos**. Si el bibliotecario no presiona **"Iniciar Sala"** dentro de esos 10 minutos, el sistema **libera la sala automáticamente**, cancela la reserva por inasistencia y la reasigna al primer postulante de la **Lista de Espera**.
> 4. **Tiempo de Uso**: El contador de **"Tiempo restante de uso"** se descuenta **únicamente cuando la sala es formalmente iniciada**, reflejando la duración real de permanencia de los alumnos.

---

## 🛠️ Ejecución del Proyecto con Docker

Todos los servicios están completamente desacoplados en sus respectivos contenedores (`db`, `backend`, `frontend`, `ai_service`):

```bash
docker compose up -d --build
```

### URLs de Acceso:
- **Frontend Web (React + Vite):** [http://localhost:3000](http://localhost:3000)
- **Backend REST API (FastAPI Docs):** [http://localhost:8000/docs](http://localhost:8000/docs)
- **AI Service (Stub en desarrollo):** [http://localhost:5000](http://localhost:5000)
- **Base de Datos PostgreSQL 16:** `localhost:5432` (Base: `studyroom_db`, Usuario: `studyroom_user`)

---

### Opción 2: Ejecución Local

#### 1. Iniciar el Backend (FastAPI):
```bash
cd backend
python -m uvicorn app.main:app --reload --port 8000
```
La API estará disponible en `http://localhost:8000` con documentación interactiva en `/docs`.

#### 2. Iniciar el Frontend (React + Vite):
```bash
cd frontend
npm run dev
```
La aplicación web estará disponible en `http://localhost:3000`.

---

## 🧪 Pruebas Unitarias y de Integración

El backend incluye una suite de pruebas automatizadas:

```bash
cd backend
python -m unittest tests/test_api.py
```
Las 11 pruebas cubren: autenticación, RBAC, CRUD de usuarios, salas, reservas con detección de solapamiento y aforo, lista de espera, alertas, parámetros del sistema y simulación.

