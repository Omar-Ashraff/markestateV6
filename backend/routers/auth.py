import os
import secrets
from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session
from database import get_db
from models import User, PasswordResetToken
from auth_utils import verify_password, hash_password, create_access_token, get_current_user, get_current_user_optional
from schemas import LoginRequest
from email_utils import send_reset_email
from rate_limit import check_login_limit

router = APIRouter(prefix="/auth", tags=["auth"])


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


def _user_out(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "name": user.name,
        "role": user.role,
        "company_id": user.company_id,
    }


@router.post("/login")
def login(request: Request, body: LoginRequest, db: Session = Depends(get_db)):
    # Rate-limit before doing ANY DB work — keyed by IP and by email
    check_login_limit(request, body.email)

    user = db.query(User).filter(User.email == body.email.lower().strip()).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    token = create_access_token({
        "sub": str(user.id),
        "role": user.role,
        "tv": user.token_version or 0,   # token version — bump invalidates old JWTs
    })
    return {"access_token": token, "token_type": "bearer", "user": _user_out(user)}


@router.get("/me")
def me(current_user: User = Depends(get_current_user)):
    return _user_out(current_user)


@router.post("/logout")
def logout(
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    """Invalidate the current token by bumping token_version."""
    if current_user:
        current_user.token_version = (current_user.token_version or 0) + 1
        db.commit()
    return {"message": "Logged out"}


@router.post("/forgot-password")
def forgot_password(body: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email.lower().strip()).first()
    # Always 200 — don't reveal whether email exists
    if not user or not user.is_active:
        return {"message": "If that email exists, a reset link has been sent."}

    # Invalidate any existing unused tokens
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used == False,
    ).update({"used": True})

    token = secrets.token_urlsafe(32)
    db.add(PasswordResetToken(
        user_id=user.id,
        token=token,
        expires_at=datetime.utcnow() + timedelta(hours=1),
    ))
    db.commit()

    reset_link = send_reset_email(user.email, user.name, token)
    response: dict = {"message": "If that email exists, a reset link has been sent."}
    if not os.getenv("SMTP_HOST"):
        response["dev_link"] = reset_link
    return response


@router.post("/reset-password")
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    record = db.query(PasswordResetToken).filter(
        PasswordResetToken.token == body.token,
        PasswordResetToken.used == False,
    ).first()
    if not record:
        raise HTTPException(status_code=400, detail="Invalid or already-used reset token")
    if datetime.utcnow() > record.expires_at:
        raise HTTPException(status_code=400, detail="Reset token has expired")
    if len(body.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")

    user = db.query(User).filter(User.id == record.user_id).first()
    if not user:
        raise HTTPException(status_code=400, detail="User not found")

    user.password_hash   = hash_password(body.new_password)
    user.token_version   = (user.token_version or 0) + 1   # invalidate all existing sessions
    record.used          = True
    db.commit()
    return {"message": "Password updated. Please sign in with your new password."}
