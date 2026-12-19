from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks  # 1. Import BackgroundTasks
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.db.session import get_db
from app.models.user import User
from app.core.security import hash_password,verify_password,create_access_token
from app.schemas.user import UserCreate,UserResponse
from app.api.deps import get_current_user

router = APIRouter()

@router.post("/register",response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register_user(
    user_data: UserCreate,
    db: AsyncSession = Depends(get_db)
):
    user_email = user_data.email.lower().strip()
    hashed_password = hash_password(user_data.password)

    
    user = User(
        name=user_data.name,
        email=user_email,
        hashed_password=hashed_password
    )

    try:
        db.add(user)
        await db.commit()
        await db.refresh(user)
        return user
    
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Email already registered"
                )

@router.post("/login")
async def login_user(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db)
):
    user_email = form_data.username.lower().strip()

    result = await db.execute(
        select(User).where(User.email == user_email)
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(data={"sub": str(user.id)})
    return {"access_token": access_token, "token_type": "bearer"}

@router.get("/me", response_model=UserResponse)
async def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user