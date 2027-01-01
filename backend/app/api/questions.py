import random
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.models.user import User, UserRole
from app.models.question import Question
from app.models.interview import Domain, Difficulty
from app.schemas.question import (
    QuestionCreate, QuestionUpdate, QuestionResponse,
    GenerateQuestionsRequest, FollowUpRequest
)
from app.api.auth import get_current_user, get_admin_user
from app.services import openai_service

router = APIRouter(prefix="/questions", tags=["Questions"])


@router.post("/generate", response_model=list[QuestionResponse])
async def generate_questions(
    req: GenerateQuestionsRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate AI questions OR serve from DB question bank (with randomization)."""
    # Try to serve from question bank first
    result = await db.execute(
        select(Question).where(
            Question.domain == req.domain,
            Question.is_active == True,
        )
    )
    db_questions = result.scalars().all()

    if len(db_questions) >= req.count:
        selected = random.sample(db_questions, req.count)
        # Increment usage count
        for q in selected:
            q.usage_count += 1
        await db.commit()
        return [QuestionResponse.model_validate(q) for q in selected]

    # Generate with AI
    generated = await openai_service.generate_questions(req.domain, req.difficulty.value, req.count)

    questions = []
    for q_data in generated:
        q = Question(
            domain=req.domain,
            difficulty=req.difficulty,
            text=q_data.get("text", ""),
            expected_keywords=q_data.get("expected_keywords", []),
            follow_ups=q_data.get("follow_ups", []),
            usage_count=1,
        )
        db.add(q)
        questions.append(q)

    await db.commit()
    for q in questions:
        await db.refresh(q)

    return [QuestionResponse.model_validate(q) for q in questions]


@router.post("/followup")
async def get_followup(
    req: FollowUpRequest,
    current_user: User = Depends(get_current_user),
):
    follow_up = await openai_service.generate_followup(req.question, req.answer, req.domain)
    return {"follow_up": follow_up}


# Admin-only routes
@router.get("/", response_model=list[QuestionResponse])
async def list_questions(
    domain: Domain = None,
    difficulty: Difficulty = None,
    skip: int = 0,
    limit: int = 50,
    admin_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(Question)
    if domain:
        query = query.where(Question.domain == domain)
    if difficulty:
        query = query.where(Question.difficulty == difficulty)
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    return [QuestionResponse.model_validate(q) for q in result.scalars().all()]


@router.post("/", response_model=QuestionResponse, status_code=201)
async def create_question(
    data: QuestionCreate,
    admin_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
):
    q = Question(**data.model_dump(), is_custom=True, created_by=admin_user.id)
    db.add(q)
    await db.commit()
    await db.refresh(q)
    return QuestionResponse.model_validate(q)


@router.put("/{question_id}", response_model=QuestionResponse)
async def update_question(
    question_id: int,
    data: QuestionUpdate,
    admin_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Question).where(Question.id == question_id))
    q = result.scalar_one_or_none()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    for key, val in data.model_dump(exclude_none=True).items():
        setattr(q, key, val)
    await db.commit()
    await db.refresh(q)
    return QuestionResponse.model_validate(q)


@router.delete("/{question_id}", status_code=204)
async def delete_question(
    question_id: int,
    admin_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Question).where(Question.id == question_id))
    q = result.scalar_one_or_none()
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    await db.delete(q)
    await db.commit()
