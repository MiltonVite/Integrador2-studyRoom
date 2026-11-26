import logging
import time
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.core.config import settings
from app.db.base import Base
# Import all models to register them on Base.metadata
import app.models  # noqa

logger = logging.getLogger("studyroom.db")

def create_db_engine():
    db_url = settings.get_database_url
    if db_url.startswith("sqlite"):
        return create_engine(db_url, connect_args={"check_same_thread": False})

    # Crear motor de PostgreSQL con pool_pre_ping para reconexión automática resiliente
    try:
        return create_engine(db_url, pool_pre_ping=True, pool_recycle=300)
    except Exception as e:
        logger.warning(f"Error al instanciar motor PostgreSQL: {e}. Fallback a SQLite local.")
        return create_engine("sqlite:///./studyroom.db", connect_args={"check_same_thread": False})

engine = create_db_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

