import re
from pydantic import BaseModel, field_validator
from typing import Optional


class LoginRequest(BaseModel):
    email: str
    password: str


class CreateUserRequest(BaseModel):
    email: str
    name: str
    password: str
    role: str
    company_id: Optional[int] = None

    @field_validator("email")
    @classmethod
    def email_valid(cls, v: str) -> str:
        v = v.lower().strip()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", v):
            raise ValueError("Invalid email address")
        return v

    @field_validator("name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Name cannot be empty")
        return v.strip()

    @field_validator("password")
    @classmethod
    def password_strong(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

    @field_validator("role")
    @classmethod
    def role_valid(cls, v: str) -> str:
        valid = ["main_admin", "admin", "moderator", "company_rep", "company_user"]
        if v not in valid:
            raise ValueError(f"Invalid role. Must be one of: {valid}")
        return v


class UpdateUserRequest(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    company_id: Optional[int] = None
    password: Optional[str] = None

    @field_validator("password")
    @classmethod
    def password_strong(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

    @field_validator("role")
    @classmethod
    def role_valid(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        valid = ["main_admin", "admin", "moderator", "company_rep", "company_user"]
        if v not in valid:
            raise ValueError(f"Invalid role. Must be one of: {valid}")
        return v


class CreateCompanyRequest(BaseModel):
    name: str
    subscription_tier: str = "starter"
    billing_email: Optional[str] = None
    api_calls_limit: int = 100


class UpdateCompanyRequest(BaseModel):
    name: Optional[str] = None
    subscription_tier: Optional[str] = None
    subscription_status: Optional[str] = None
    billing_email: Optional[str] = None
    api_calls_limit: Optional[int] = None


class AssignModeratorRequest(BaseModel):
    moderator_id: int
    company_id: int
