from datetime import timedelta
from typing import Any, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.config import settings
from app.core.security import verify_password, create_access_token, get_current_user
from app.models.user import User, RolePermission, Permission
from app.schemas.user import LoginRequest, TokenResponse, UserOut

router = APIRouter()

@router.post("/login", response_model=TokenResponse)
def login(login_data: LoginRequest, db: Session = Depends(get_db)) -> Any:
    # Permitir login con código institucional (ej: U20211045) o con correo institucional
    identificador = login_data.identificador.strip()
    
    user = db.query(User).filter(
        (User.codigo_institucional.ilike(identificador)) | (User.correo.ilike(identificador)),
        User.eliminado_en.is_(None)
    ).first()

    if not user or not verify_password(login_data.contrasena, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Código institucional / correo o contraseña incorrectos",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.esta_activo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="La cuenta institucional se encuentra suspendida o inactiva",
        )

    # Obtener lista de códigos de permisos del usuario
    permisos_codigos = []
    if user.rol:
        if user.rol.nombre == "ADMINISTRADOR":
            # Administrador tiene todos los permisos
            todos_permisos = db.query(Permission).all()
            permisos_codigos = [p.codigo for p in todos_permisos]
        else:
            role_perms = db.query(RolePermission).join(Permission).filter(
                RolePermission.rol_id == user.rol_id
            ).all()
            permisos_codigos = [rp.permiso.codigo for rp in role_perms if rp.permiso]

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    token = create_access_token(
        data={
            "sub": str(user.id),
            "codigo": user.codigo_institucional,
            "correo": user.correo,
            "rol": user.rol.nombre if user.rol else None,
            "permisos": permisos_codigos
        },
        expires_delta=access_token_expires
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "usuario": user,
        "permisos": permisos_codigos
    }

@router.get("/me")
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Any:
    permisos_codigos = []
    if current_user.rol:
        if current_user.rol.nombre == "ADMINISTRADOR":
            todos_permisos = db.query(Permission).all()
            permisos_codigos = [p.codigo for p in todos_permisos]
        else:
            role_perms = db.query(RolePermission).join(Permission).filter(
                RolePermission.rol_id == current_user.rol_id
            ).all()
            permisos_codigos = [rp.permiso.codigo for rp in role_perms if rp.permiso]

    return {
        "usuario": UserOut.model_validate(current_user),
        "permisos": permisos_codigos,
        "rol": current_user.rol.nombre if current_user.rol else None
    }
