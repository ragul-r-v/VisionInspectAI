from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

from backend.models.schemas import UserResponse
from backend.models.database import get_db
from backend.models.user import User

from backend.auth.security import hash_password, verify_password
from backend.auth.jwt_handler import (
    create_access_token,
    get_current_user,
    require_admin,
)

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


# -----------------------------
# Models
# -----------------------------

class LoginRequest(BaseModel):
    username: EmailStr
    password: str
    login_mode: str = "quality_engineer"


class CreateUserRequest(BaseModel):
    username: EmailStr
    password: str
    role: str = "user"


class UpdateUserRequest(BaseModel):
    username: EmailStr | None = None
    password: str | None = None
    role: str | None = None


class UpdateProfileRequest(BaseModel):
    current_password: str
    new_email: EmailStr | None = None
    new_password: str | None = None


# -----------------------------
# Login API
# -----------------------------

@router.post("/login")
def login(
    data: LoginRequest,
    db: Session = Depends(get_db),
):
    email = data.username.lower().strip()

    # ---------------------------------
    # Factory Supervisor (Admin) Login
    # ---------------------------------

    if data.login_mode == "factory_supervisor":
        user = (
            db.query(User)
            .filter(User.username == email)
            .first()
        )

        if (
            not user
            or user.role != "admin"
            or not verify_password(
                data.password,
                user.password,
            )
        ):
            raise HTTPException(
                status_code=401,
                detail="Invalid admin credentials",
            )

        token = create_access_token(
            {
                "sub": user.username,
                "role": "admin",
            }
        )

        return {
            "message": "Login Successful",
            "access_token": token,
            "token_type": "bearer",
            "role": "factory_supervisor",
            "email": user.username,
        }

    # ---------------------------------
    # Quality Engineer Login
    # ---------------------------------

    if data.login_mode != "quality_engineer":
        raise HTTPException(
            status_code=400,
            detail="Invalid login mode",
        )

    user = (
        db.query(User)
        .filter(User.username == email)
        .first()
    )

    if not user:
        user = User(
            username=email,
            password=hash_password(data.password),
            role="user",
        )

        db.add(user)
        db.commit()
        db.refresh(user)
    else:
        if user.role == "admin":
            raise HTTPException(
                status_code=401,
                detail="Use Factory Supervisor login for this account",
            )

        if not verify_password(
            data.password,
            user.password,
        ):
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password",
            )

    token = create_access_token(
        {
            "sub": user.username,
            "role": user.role,
        }
    )

    return {
        "message": "Login Successful",
        "access_token": token,
        "token_type": "bearer",
        "role": "quality_engineer",
        "email": user.username,
    }


# -----------------------------
# Protected Profile & Credential APIs
# -----------------------------

@router.get(
    "/profile",
    response_model=UserResponse,
)
def profile(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .filter(User.username == current_user["sub"])
        .first()
    )

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    return user


@router.put("/profile")
def update_own_credentials(
    data: UpdateProfileRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Allow the signed-in user/admin to securely update their own email and/or password."""
    user = (
        db.query(User)
        .filter(User.username == current_user["sub"])
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if not verify_password(data.current_password, user.password):
        raise HTTPException(status_code=401, detail="Current password is incorrect")

    if not data.new_email and not data.new_password:
        raise HTTPException(status_code=400, detail="Provide a new email or password to update")

    if data.new_email:
        normalized = data.new_email.lower().strip()
        if normalized != user.username:
            conflict = db.query(User).filter(User.username == normalized).first()
            if conflict:
                raise HTTPException(status_code=409, detail="Email address is already in use")
            user.username = normalized

    if data.new_password:
        if len(data.new_password) < 6:
            raise HTTPException(status_code=400, detail="New password must be at least 6 characters")
        user.password = hash_password(data.new_password)

    db.commit()
    db.refresh(user)

    new_token = create_access_token({"sub": user.username, "role": user.role})
    return {
        "message": "Credentials updated successfully",
        "access_token": new_token,
        "token_type": "bearer",
        "email": user.username,
        "role": "factory_supervisor" if user.role == "admin" else "quality_engineer",
    }


# -----------------------------
# Admin Only APIs
# -----------------------------

@router.get(
    "/users",
    response_model=list[UserResponse],
)
def get_all_users(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    return db.query(User).order_by(User.id.asc()).all()


@router.post(
    "/users",
    response_model=UserResponse,
    status_code=201,
)
def create_user(
    data: CreateUserRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    email = data.username.lower().strip()
    if data.role not in ("user", "admin"):
        raise HTTPException(status_code=400, detail="Role must be 'user' or 'admin'")
    if len(data.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    existing = db.query(User).filter(User.username == email).first()
    if existing:
        raise HTTPException(status_code=409, detail="Account with this email already exists")

    user = User(
        username=email,
        password=hash_password(data.password),
        role=data.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.get(
    "/users/{user_id}",
    response_model=UserResponse,
)
def get_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    user = (
        db.query(User)
        .filter(User.id == user_id)
        .first()
    )

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    return user


@router.put(
    "/users/{user_id}",
    response_model=UserResponse,
)
def update_user(
    user_id: int,
    data: UpdateUserRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    user = (
        db.query(User)
        .filter(User.id == user_id)
        .first()
    )

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    if data.role and data.role not in ("user", "admin"):
        raise HTTPException(status_code=400, detail="Role must be 'user' or 'admin'")

    if user.username == current_user.get("sub") and data.role and data.role != "admin":
        raise HTTPException(status_code=400, detail="You cannot demote your own admin account")

    if data.username:
        normalized = data.username.lower().strip()
        if normalized != user.username:
            conflict = db.query(User).filter(User.username == normalized).first()
            if conflict:
                raise HTTPException(status_code=409, detail="Email address is already in use")
            user.username = normalized

    if data.password:
        if len(data.password) < 6:
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
        user.password = hash_password(data.password)

    if data.role:
        user.role = data.role

    db.commit()
    db.refresh(user)

    return user


@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_admin),
):
    user = (
        db.query(User)
        .filter(User.id == user_id)
        .first()
    )

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    if user.username == current_user.get("sub"):
        raise HTTPException(status_code=400, detail="You cannot delete your own active session account")

    db.delete(user)
    db.commit()

    return {
        "message": "User deleted successfully",
    }


@router.get("/admin")
def admin_dashboard(
    current_user: dict = Depends(require_admin),
):
    return {
        "message": "Welcome Admin!",
        "user": current_user,
    }
