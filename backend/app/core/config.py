import os
from typing import List, Optional
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Sistema Inteligente de Gestión de Salas de Estudio"
    ENVIRONMENT: str = "development"
    API_V1_STR: str = "/api/v1"
    
    # Base de Datos
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str = "studyroom_db"
    POSTGRES_USER: str = "studyroom_user"
    POSTGRES_PASSWORD: str = "studyroom_password"
    DATABASE_URL: Optional[str] = None

    # Simulación App Externa
    EXTERNAL_UNIVERSITY_API_KEY: str = "sim_secret_key_univ_2026"

    # Seguridad JWT
    SECRET_KEY: str = "super_secret_jwt_key_studyroom_2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480 # 8 horas

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "*"
    ]

    class Config:
        env_file = ".env"
        extra = "allow"

    @property
    def get_database_url(self) -> str:
        if self.DATABASE_URL:
            return self.DATABASE_URL
        return f"postgresql+psycopg2://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"

settings = Settings()

