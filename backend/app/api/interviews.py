from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Optional

from app.core.database import get_db
from app.models.user import User
from app.models.interview import InterviewSession, SessionStatus
from app.schemas.interview import SessionCreate, SessionUpdate, SessionResponse, SessionListResponse
from app.api.auth import get_current_user

router = APIRouter(prefix="/interviews", tags=["Interviews"])


@router.post("/", response_model=SessionResponse, status_code=201)
async def create_session(
    data: SessionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = InterviewSession(
        user_id=current_user.id,
        domain=data.domain,
        difficulty=data.difficulty,
        total_questions=data.total_questions,
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return SessionResponse.model_validate(session)


@router.get("/", response_model=SessionListResponse)
async def list_sessions(
    skip: int = 0,
    limit: int = 20,
    status: Optional[SessionStatus] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(InterviewSession).where(InterviewSession.user_id == current_user.id)
    if status:
        query = query.where(InterviewSession.status == status)
    query = query.order_by(InterviewSession.created_at.desc()).offset(skip).limit(limit)

    result = await db.execute(query)
    sessions = result.scalars().all()

    count_result = await db.execute(
        select(func.count()).select_from(InterviewSession).where(
            InterviewSession.user_id == current_user.id
        )
    )
    total = count_result.scalar()

    return SessionListResponse(
        sessions=[SessionResponse.model_validate(s) for s in sessions],
        total=total,
    )


@router.get("/{session_id}", response_model=SessionResponse)
async def get_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(InterviewSession).where(
            InterviewSession.id == session_id,
            InterviewSession.user_id == current_user.id,
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return SessionResponse.model_validate(session)


@router.patch("/{session_id}", response_model=SessionResponse)
async def update_session(
    session_id: int,
    data: SessionUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(InterviewSession).where(
            InterviewSession.id == session_id,
            InterviewSession.user_id == current_user.id,
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    if data.status:
        session.status = data.status
        if data.status == SessionStatus.in_progress and not session.start_time:
            session.start_time = datetime.utcnow()
        elif data.status in (SessionStatus.completed, SessionStatus.abandoned):
            session.end_time = datetime.utcnow()

    if data.current_question_index is not None:
        session.current_question_index = data.current_question_index

    if data.attention_data is not None:
        session.attention_data = data.attention_data

    await db.commit()
    await db.refresh(session)
    return SessionResponse.model_validate(session)


@router.delete("/{session_id}", status_code=204)
async def delete_session(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(InterviewSession).where(
            InterviewSession.id == session_id,
            InterviewSession.user_id == current_user.id,
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    await db.delete(session)
    await db.commit()


@router.get("/stats/summary")
async def get_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get interview statistics summary for the current user."""
    result = await db.execute(
        select(InterviewSession).where(
            InterviewSession.user_id == current_user.id,
            InterviewSession.status == SessionStatus.completed,
        )
    )
    sessions = result.scalars().all()

    if not sessions:
        return {
            "total_interviews": 0,
            "avg_overall_score": 0,
            "avg_technical_score": 0,
            "avg_communication_score": 0,
            "best_score": 0,
            "recent_scores": [],
        }

    scores = [s.overall_score for s in sessions if s.overall_score is not None]
    tech_scores = [s.technical_score for s in sessions if s.technical_score is not None]
    comm_scores = [s.communication_score for s in sessions if s.communication_score is not None]

    return {
        "total_interviews": len(sessions),
        "avg_overall_score": round(sum(scores) / len(scores), 1) if scores else 0,
        "avg_technical_score": round(sum(tech_scores) / len(tech_scores), 1) if tech_scores else 0,
        "avg_communication_score": round(sum(comm_scores) / len(comm_scores), 1) if comm_scores else 0,
        "best_score": round(max(scores), 1) if scores else 0,
        "recent_scores": [
            {"date": s.created_at.isoformat(), "score": s.overall_score, "domain": s.domain}
            for s in sorted(sessions, key=lambda x: x.created_at)[-10:]
        ],
    }
