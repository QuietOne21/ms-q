import os
import secrets


from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import sessionLocal

from app.models.user import User, UserRole
from app.schemas.user import UserCreate, UserResponse, AdminUserCreate, UserLogin, Token
from app.auth.security import hashed_pass

from app.schemas.user import UserCreate, UserResponse, UserLogin, Token
from app.auth.security import hashed_pass, verify_pass
from app.auth.jwt import create_access_token

from app.auth.dependencies import get_current_user

from app.auth.dependencies import require_role
from app.models.user import UserRole

from fastapi import Request
from app.rate_limit import limiter

import logging
from app.security_log import security_event

router = APIRouter(prefix="/auth", tags=["auth"])

def get_db():
    db = sessionLocal()
    try:
        yield db
    finally:
        db.close()

def _create_user(db: Session, user_data: UserCreate, role: UserRole) -> User:
    existing_user = db.query(User).filter(User.email == user_data.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    new_user = User(
        email=user_data.email,
        hashed_pass=hashed_pass(user_data.password),
        full_name=user_data.full_name,
        role=role,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@router.post("/register", response_model=UserResponse)
def register(user_data: UserCreate, db: Session = Depends(get_db)):
   return _create_user(db, user_data, UserRole.customer)


@router.post("/register/res-admin", response_model=UserResponse)
def register_restaurant_admin(
    request: Request,
    user_data: AdminUserCreate, 
    db: Session = Depends(get_db)
):
    expected_code = os.getenv("ADMIN_INVITE_CODE")
    if not expected_code or not secrets.compare_digest(
        user_data.invite_code.encode(), expected_code.encode()
    ):
        security_event("admin_invite_failed", request, email=user_data.email)
        raise HTTPException(status_code=403, detail="Invalid invite code")

    return _create_user(db, user_data, UserRole.res_admin)


@router.post("/login", response_model=Token)
@limiter.limit("5/minute")
def login(request: Request, credentials: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == credentials.email).first()

    if not user:
        security_event("login_failed", request, reason="unknown_email", email=credentials.email)
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if not verify_pass(credentials.password, user.hashed_pass):
        security_event(
            "login_failed", request, reason="bad_password",
            email=credentials.email, user_id=user.id,
        )
        raise HTTPException(status_code=401, detail="Invalid email or password")

    security_event("login_success", request, level=logging.INFO, user_id=user.id)
    access_token = create_access_token(data={"sub": str(user.id), "role": user.role.value})
    return Token(access_token=access_token)

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user