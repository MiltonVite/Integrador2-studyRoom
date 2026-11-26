from datetime import datetime
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.security import get_current_user, require_permission
from app.models.alert import SystemConfig
from app.models.user import User
from app.schemas.alert import SystemConfigOut, SystemConfigBatchUpdate

router = APIRouter()

@router.get("", response_model=List[SystemConfigOut])
def get_all_settings(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("VER_CONFIGURACION"))
) -> Any:
    return db.query(SystemConfig).all()

@router.put("")
def update_settings(
    batch_in: SystemConfigBatchUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("EDITAR_CONFIGURACION"))
) -> Any:
    now = datetime.utcnow()
    updated_keys = []
    for clave, valor in batch_in.configs.items():
        cfg = db.query(SystemConfig).filter(SystemConfig.clave == clave).first()
        if cfg:
            cfg.valor = str(valor)
            cfg.actualizado_en = now
            updated_keys.append(clave)
        else:
            nuevo_cfg = SystemConfig(clave=clave, valor=str(valor), actualizado_en=now)
            db.add(nuevo_cfg)
            updated_keys.append(clave)

    db.commit()
    return {"mensaje": f"Se actualizaron {len(updated_keys)} parámetros del sistema correctamente.", "claves": updated_keys}

