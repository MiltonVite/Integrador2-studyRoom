from fastapi import FastAPI

app = FastAPI(
    title="AI Vision & Telemetry Service",
    description="Servicio de Visión Artificial para Salas de Estudio (En desarrollo)",
    version="0.1.0"
)

@app.get("/")
def root():
    return {
        "service": "ai_service",
        "status": "en_desarrollo",
        "mensaje": "Servicio de Visión Artificial e IA preparado para integración futura con YOLO y streaming de video."
    }

@app.get("/health")
def health():
    return {"status": "ok", "service": "ai_service"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("src.main:app", host="0.0.0.0", port=5000, reload=True)

