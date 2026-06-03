from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import get_db
from models import User, Company, ModeratorCompany, APIUsage, Role
from auth_utils import get_current_user, require_admin, require_main_admin, hash_password
from schemas import (
    CreateUserRequest, UpdateUserRequest,
    CreateCompanyRequest, UpdateCompanyRequest,
    AssignModeratorRequest,
)

router = APIRouter(prefix="/admin", tags=["admin"])


# ── Users ─────────────────────────────────────────────────────────────────────

@router.get("/users")
def list_users(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    users = db.query(User).all()
    return [
        {
            "id": u.id, "email": u.email, "name": u.name, "role": u.role,
            "company_id": u.company_id,
            "company_name": u.company.name if u.company else None,
            "is_active": u.is_active,
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@router.post("/users", status_code=201)
def create_user(body: CreateUserRequest, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    if body.role in [Role.MAIN_ADMIN, Role.ADMIN] and current_user.role != Role.MAIN_ADMIN:
        raise HTTPException(status_code=403, detail="Only main admin can create admin accounts")
    if db.query(User).filter(User.email == body.email.lower()).first():
        raise HTTPException(status_code=409, detail="Email already exists")
    user = User(
        email=body.email.lower(),
        name=body.name,
        password_hash=hash_password(body.password),
        role=body.role,
        company_id=body.company_id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"id": user.id, "email": user.email, "name": user.name, "role": user.role}


@router.patch("/users/{user_id}")
def update_user(user_id: int, body: UpdateUserRequest, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role == Role.MAIN_ADMIN and current_user.role != Role.MAIN_ADMIN:
        raise HTTPException(status_code=403, detail="Cannot modify main admin")
    if body.role is not None:
        if body.role in [Role.MAIN_ADMIN, Role.ADMIN] and current_user.role != Role.MAIN_ADMIN:
            raise HTTPException(status_code=403, detail="Only main admin can assign admin roles")
        user.role = body.role
    if body.name is not None:
        user.name = body.name
    if body.is_active is not None:
        user.is_active = body.is_active
    if body.company_id is not None:
        user.company_id = body.company_id
    if body.password is not None:
        user.password_hash  = hash_password(body.password)
        user.token_version  = (user.token_version or 0) + 1  # invalidate existing sessions
    db.commit()
    return {"message": "Updated"}


@router.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_main_admin)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role == Role.MAIN_ADMIN:
        raise HTTPException(status_code=403, detail="Cannot delete main admin")
    db.delete(user)
    db.commit()
    return {"message": "Deleted"}


# ── Companies ──────────────────────────────────────────────────────────────────

@router.get("/companies")
def list_companies(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    companies = db.query(Company).all()
    result = []
    for c in companies:
        user_count = db.query(User).filter(User.company_id == c.id).count()
        mods = db.query(ModeratorCompany).filter(ModeratorCompany.company_id == c.id).all()
        result.append({
            "id": c.id, "name": c.name,
            "subscription_tier": c.subscription_tier,
            "subscription_status": c.subscription_status,
            "billing_email": c.billing_email,
            "api_calls_limit": c.api_calls_limit,
            "api_calls_used": c.api_calls_used,
            "user_count": user_count,
            "moderator_count": len(mods),
            "created_at": c.created_at.isoformat(),
        })
    return result


@router.post("/companies", status_code=201)
def create_company(body: CreateCompanyRequest, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    company = Company(
        name=body.name,
        subscription_tier=body.subscription_tier,
        billing_email=body.billing_email,
        api_calls_limit=body.api_calls_limit,
    )
    db.add(company)
    db.commit()
    db.refresh(company)
    return {"id": company.id, "name": company.name}


@router.patch("/companies/{company_id}")
def update_company(company_id: int, body: UpdateCompanyRequest, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(company, field, value)
    db.commit()
    return {"message": "Updated"}


@router.delete("/companies/{company_id}")
def delete_company(company_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    db.delete(company)
    db.commit()
    return {"message": "Deleted"}


# ── Moderator assignments ──────────────────────────────────────────────────────

@router.post("/assign-moderator")
def assign_moderator(body: AssignModeratorRequest, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    moderator = db.query(User).filter(User.id == body.moderator_id, User.role == Role.MODERATOR).first()
    if not moderator:
        raise HTTPException(status_code=404, detail="Moderator not found")
    if not db.query(Company).filter(Company.id == body.company_id).first():
        raise HTTPException(status_code=404, detail="Company not found")
    if db.query(ModeratorCompany).filter(
        ModeratorCompany.moderator_id == body.moderator_id,
        ModeratorCompany.company_id == body.company_id,
    ).first():
        raise HTTPException(status_code=409, detail="Already assigned")
    db.add(ModeratorCompany(moderator_id=body.moderator_id, company_id=body.company_id))
    db.commit()
    return {"message": "Moderator assigned"}


@router.delete("/assign-moderator/{moderator_id}/{company_id}")
def remove_assignment(moderator_id: int, company_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    assignment = db.query(ModeratorCompany).filter(
        ModeratorCompany.moderator_id == moderator_id,
        ModeratorCompany.company_id == company_id,
    ).first()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    db.delete(assignment)
    db.commit()
    return {"message": "Assignment removed"}


# ── API Usage ──────────────────────────────────────────────────────────────────

@router.get("/api-usage")
def api_usage(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    since = datetime.utcnow() - timedelta(days=30)
    total_calls  = db.query(APIUsage).filter(APIUsage.created_at >= since).count()
    total_cost   = db.query(func.sum(APIUsage.cost_egp)).filter(APIUsage.created_at >= since).scalar() or 0.0
    total_tokens = db.query(func.sum(APIUsage.tokens_used)).filter(APIUsage.created_at >= since).scalar() or 0

    companies = db.query(Company).all()
    by_company = []
    for c in companies:
        calls = db.query(APIUsage).filter(APIUsage.company_id == c.id, APIUsage.created_at >= since).count()
        cost  = db.query(func.sum(APIUsage.cost_egp)).filter(APIUsage.company_id == c.id, APIUsage.created_at >= since).scalar() or 0.0
        by_company.append({"company_id": c.id, "company_name": c.name, "calls": calls, "cost_egp": round(cost, 2)})

    daily = []
    for i in range(6, -1, -1):
        day_start = (datetime.utcnow() - timedelta(days=i)).replace(hour=0, minute=0, second=0, microsecond=0)
        day_end   = day_start + timedelta(days=1)
        calls = db.query(APIUsage).filter(APIUsage.created_at >= day_start, APIUsage.created_at < day_end).count()
        daily.append({"date": day_start.strftime("%m/%d"), "calls": calls})

    return {
        "period": "last_30_days",
        "total_calls": total_calls,
        "total_cost_egp": round(total_cost, 2),
        "total_tokens": total_tokens,
        "by_company": by_company,
        "daily_last_7": daily,
    }


# ── Stats overview ─────────────────────────────────────────────────────────────

@router.get("/stats")
def stats(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return {
        "companies": db.query(Company).count(),
        "users":     db.query(User).count(),
        "moderators": db.query(User).filter(User.role == Role.MODERATOR).count(),
        "active_users": db.query(User).filter(User.is_active == True).count(),
    }
