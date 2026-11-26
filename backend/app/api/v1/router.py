from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth,
    users,
    rooms,
    reservations,
    waiting_list,
    alerts,
    settings,
    dashboard,
    integrations,
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Autenticación"])
api_router.include_router(users.router, prefix="/users", tags=["Usuarios & Roles"])
api_router.include_router(rooms.router, prefix="/rooms", tags=["Salas & Cámaras"])
api_router.include_router(reservations.router, prefix="/reservations", tags=["Reservas"])
api_router.include_router(waiting_list.router, prefix="/waiting-list", tags=["Lista de Espera"])
api_router.include_router(alerts.router, prefix="/alerts", tags=["Alertas e Incidencias"])
api_router.include_router(settings.router, prefix="/settings", tags=["Reglas y Configuración"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard & Métricas"])
api_router.include_router(integrations.router, prefix="/integrations", tags=["Integración y Simulador"])

