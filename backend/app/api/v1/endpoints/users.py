from datetime import datetime
from typing import List, Optional, Any
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.security import get_current_user, require_permission, get_password_hash
from app.models.user import User, Role, Permission
from app.schemas.user import UserCreate, UserUpdate, UserOut, RoleOut

router = APIRouter()

@router.get("", response_model=List[UserOut])
def list_users(
    rol: Optional[str] = Query(None, description="Filtrar por rol"),
    estado: Optional[str] = Query(None, description="ACTIVO o INACTIVO"),
    busqueda: Optional[str] = Query(None, description="Búsqueda por código o nombre"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("VER_USUARIOS"))
) -> Any:
    # El Directorio de Usuarios es estrictamente para Personal y Operadores del Sistema
    query = db.query(User).filter(
        User.eliminado_en.is_(None),
        (User.departamento != "Estudiante UTP") | (User.departamento.is_(None))
    )

    if rol and rol != "TODOS":
        query = query.join(Role).filter(Role.nombre == rol)
    
    if estado:
        if estado.upper() == "ACTIVO":
            query = query.filter(User.esta_activo.is_(True))
        elif estado.upper() == "INACTIVO":
            query = query.filter(User.esta_activo.is_(False))

    if busqueda:
        pattern = f"%{busqueda.strip()}%"
        query = query.filter(
            (User.codigo_institucional.ilike(pattern)) |
            (User.nombre_completo.ilike(pattern)) |
            (User.correo.ilike(pattern)) |
            (User.departamento.ilike(pattern))
        )

    return query.order_by(User.id.asc()).all()

@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    user_in: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("GESTIONAR_USUARIOS"))
) -> Any:
    # Validar duplicados de código institucional o correo
    existente = db.query(User).filter(
        (User.codigo_institucional == user_in.codigo_institucional) |
        (User.correo == user_in.correo)
    ).first()
    if existente:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe un usuario con este código institucional o correo electrónico."
        )

    # Validar rol
    rol = db.query(Role).filter(Role.id == user_in.rol_id).first()
    if not rol:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El rol especificado no existe."
        )

    nuevo_usuario = User(
        codigo_institucional=user_in.codigo_institucional.strip(),
        nombre_completo=user_in.nombre_completo.strip(),
        correo=user_in.correo.lower().strip(),
        password_hash=get_password_hash(user_in.password),
        rol_id=user_in.rol_id,
        departamento=user_in.departamento,
        telefono=user_in.telefono,
        esta_activo=user_in.esta_activo if user_in.esta_activo is not None else True
    )
    db.add(nuevo_usuario)
    db.commit()
    db.refresh(nuevo_usuario)
    return nuevo_usuario

@router.get("/{id}", response_model=UserOut)
def get_user(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("VER_USUARIOS"))
) -> Any:
    user = db.query(User).filter(User.id == id, User.eliminado_en.is_(None)).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    return user

@router.put("/{id}", response_model=UserOut)
def update_user(
    id: int,
    user_in: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("GESTIONAR_USUARIOS"))
) -> Any:
    user = db.query(User).filter(User.id == id, User.eliminado_en.is_(None)).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    if user_in.nombre_completo is not None:
        user.nombre_completo = user_in.nombre_completo.strip()
    if user_in.correo is not None:
        user.correo = user_in.correo.lower().strip()
    if user_in.departamento is not None:
        user.departamento = user_in.departamento
    if user_in.telefono is not None:
        user.telefono = user_in.telefono
    if user_in.rol_id is not None:
        rol = db.query(Role).filter(Role.id == user_in.rol_id).first()
        if not rol:
            raise HTTPException(status_code=404, detail="Rol no encontrado")
        user.rol_id = user_in.rol_id
    if user_in.esta_activo is not None:
        user.esta_activo = user_in.esta_activo
    if user_in.password:
        user.password_hash = get_password_hash(user_in.password)

    user.actualizado_en = datetime.utcnow()
    db.commit()
    db.refresh(user)
    return user

@router.patch("/{id}/toggle-status", response_model=UserOut)
def toggle_user_status(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("GESTIONAR_USUARIOS"))
) -> Any:
    user = db.query(User).filter(User.id == id, User.eliminado_en.is_(None)).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    user.esta_activo = not user.esta_activo
    user.actualizado_en = datetime.utcnow()
    db.commit()
    db.refresh(user)
    return user

@router.delete("/{id}")
def delete_user(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("GESTIONAR_USUARIOS"))
) -> Any:
    user = db.query(User).filter(User.id == id, User.eliminado_en.is_(None)).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    # Soft delete
    user.eliminado_en = datetime.utcnow()
    user.esta_activo = False
    db.commit()
    return {"mensaje": f"Usuario {user.nombre_completo} eliminado lógicamente del sistema."}

@router.get("/roles/all", response_model=List[RoleOut])
def list_roles(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> Any:
    return db.query(Role).filter(Role.eliminado_en.is_(None)).all()

