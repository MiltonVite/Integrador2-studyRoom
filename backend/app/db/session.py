import os
import logging
import time
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.core.config import settings
from app.db.base import Base
# Import all models to register them on Base.metadata
import app.models  # noqa

logger = logging.getLogger("studyroom.db")

def get_sqlite_path():
    base_dir = Path(__file__).resolve().parent.parent.parent.parent
    sqlite_file = base_dir / "studyroom.db"
    return f"sqlite:///{sqlite_file.as_posix()}"

def create_db_engine():
    db_url = settings.get_database_url
    if db_url.startswith("sqlite"):
        return create_engine(db_url, connect_args={"check_same_thread": False})

    # Intentar conexión con PostgreSQL; si no está activo, fallback automático a SQLite local
    try:
        engine_pg = create_engine(db_url, pool_pre_ping=True, pool_recycle=300)
        with engine_pg.connect() as conn:
            pass
        return engine_pg
    except Exception as e:
        sqlite_url = get_sqlite_path()
        logger.warning(f"No se pudo conectar a PostgreSQL ({e}). Usando base de datos SQLite local: {sqlite_url}")
        return create_engine(sqlite_url, connect_args={"check_same_thread": False})

engine = create_db_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


