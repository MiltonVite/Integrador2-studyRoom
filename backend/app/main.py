import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.v1.router import api_router
from app.db.session import SessionLocal, engine
from app.db.init_db import init_db

# Configurar logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("studyroom.main")

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Iniciando Sistema Inteligente de Gestión de Salas de Estudio...")
    import time
    max_retries = 5
    for attempt in range(1, max_retries + 1):
        try:
            db = SessionLocal()
            init_db(db, engine)
            db.close()
            logger.info("Base de datos conectada e inicializada correctamente.")
            break
        except Exception as e:
            logger.warning(f"Intento {attempt}/{max_retries} al inicializar BD: {e}")
            if attempt < max_retries:
                time.sleep(2)
            else:
                logger.error(f"Error definitivo al inicializar la base de datos: {e}")
    yield
    logger.info("Apagando Sistema de Salas de Estudio...")

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="API RESTful para la Gestión, Supervisión y Automatización de Salas de Estudio Universitarias (RBAC, CRUDs, Reservas y Reglas)",
    version="1.0.0",
    lifespan=lifespan
)

# Configurar CORS para permitir comunicación desde frontend React/Vite
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "sistema": settings.PROJECT_NAME,
        "version": "1.0.0",
        "api_docs": "/docs",
        "api_prefix": settings.API_V1_STR,
        "estado": "ACTIVO"
    }

@app.get("/health")
def health_check():
    return {"status": "ok"}

@app.get("/v1/models")
def mock_openai_models():
    """Silencia solicitudes de extensiones de navegador/IDE (Copilot, Sider, Cline, etc.) que buscan modelos de IA en el puerto 8000."""
    return {
        "object": "list",
        "data": []
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=False)

