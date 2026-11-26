from typing import List, Dict, Any, Optional
from pydantic import BaseModel

class DashboardMetricsOut(BaseModel):
    total_salas: int
    salas_disponibles: int
    salas_ocupadas: int
    porcentaje_ocupacion: int
    incidencias_activas: int
    total_reservas_hoy: int
    reservas_en_curso: int
    estudiantes_en_espera: int
    salas: List[Dict[str, Any]]

