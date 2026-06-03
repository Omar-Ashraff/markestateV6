import os
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from database import get_db
from models import User, Role

_DEFAULT_SECRET = "markestate-jwt-secret-2025-change-in-prod"
SECRET_KEY  = os.getenv("JWT_SECRET", _DEFAULT_SECRET)
ALGORITHM   = "HS256"
TOKEN_HOURS = 24

# Warn loudly if the secret is weak or unset — runs once at import time
if SECRET_KEY == _DEFAULT_SECRET or len(SECRET_KEY) < 32:
    print(
        "\n\033[93m"
        "⚠  SECURITY WARNING: JWT_SECRET is using the insecure default value.\n"
        "   Generate a strong secret and set it in backend/.env:\n"
        "   python -c \"import secrets; print(secrets.token_hex(32))\"\n"
        "\033[0m"
    )

pwd_context   = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(data: dict) -> str:
    payload = {**data, "exp": datetime.utcnow() + timedelta(hours=TOKEN_HOURS)}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        token_version = int(payload.get("tv", 0))
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user = db.query(User).filter(User.id == int(user_id), User.is_active == True).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    if token_version != (user.token_version or 0):
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    return user


async def get_current_user_optional(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    if not credentials:
        return None
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        token_version = int(payload.get("tv", 0))
        if not user_id:
            return None
        user = db.query(User).filter(User.id == int(user_id), User.is_active == True).first()
        if not user or token_version != (user.token_version or 0):
            return None
        return user
    except Exception:
        return None


def require_roles(*roles: str):
    async def checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise HTTPException(status_code=403, detail=f"Access denied. Required: {roles}")
        return current_user
    return checker


require_admin      = require_roles(Role.MAIN_ADMIN, Role.ADMIN)
require_main_admin = require_roles(Role.MAIN_ADMIN)
require_moderator  = require_roles(Role.MAIN_ADMIN, Role.ADMIN, Role.MODERATOR)
require_rep        = require_roles(Role.MAIN_ADMIN, Role.ADMIN, Role.COMPANY_REP)
