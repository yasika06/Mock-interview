from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.models.user import User
from app.models.interview import InterviewSession, SessionStatus
from app.models.answer import Answer
from app.models.report import Report
from app.schemas.report import ReportResponse
from app.api.auth import get_current_user
from app.services import openai_service

router = APIRouter(prefix="/reports", tags=["Reports"])


def calculate_rating(score: float) -> str:
    if score >= 85:
        return "Excellent"
    elif score >= 70:
        return "Good"
    elif score >= 55:
        return "Average"
    else:
        return "Needs Improvement"


@router.post("/{session_id}/generate", response_model=ReportResponse)
async def generate_report(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate the final interview report for a completed session."""
    result = await db.execute(
        select(InterviewSession).where(
            InterviewSession.id == session_id,
            InterviewSession.user_id == current_user.id,
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    # Get all answers
    answers_result = await db.execute(
        select(Answer)
        .where(Answer.session_id == session_id)
        .order_by(Answer.question_index)
    )
    answers = answers_result.scalars().all()

    if not answers:
        raise HTTPException(status_code=400, detail="No answers found for this session")

    # Calculate aggregate scores
    tech_scores = [a.technical_score for a in answers if a.technical_score is not None]
    comm_scores = [a.communication_score for a in answers if a.communication_score is not None]
    conf_scores = [a.confidence_score for a in answers if a.confidence_score is not None]

    avg_tech = round(sum(tech_scores) / len(tech_scores), 1) if tech_scores else 0
    avg_comm = round(sum(comm_scores) / len(comm_scores), 1) if comm_scores else 0
    avg_conf = round(sum(conf_scores) / len(conf_scores), 1) if conf_scores else 0

    # Weighted overall score
    overall = round(avg_tech * 0.4 + avg_comm * 0.35 + avg_conf * 0.25, 1)

    # Generate AI narrative report
    answer_dicts = [
        {
            "question_text": a.question_text,
            "transcript": a.transcript,
            "technical_score": a.technical_score,
            "communication_score": a.communication_score,
            "confidence_score": a.confidence_score,
        }
        for a in answers
    ]
    ai_report = await openai_service.generate_final_report(
        {"domain": session.domain.value, "difficulty": session.difficulty.value},
        answer_dicts,
    )

    # Delete existing report if exists
    existing_result = await db.execute(select(Report).where(Report.session_id == session_id))
    existing = existing_result.scalar_one_or_none()
    if existing:
        await db.delete(existing)

    # Create report
    report = Report(
        session_id=session_id,
        technical_score=avg_tech,
        communication_score=avg_comm,
        confidence_score=avg_conf,
        overall_score=overall,
        overall_rating=calculate_rating(overall),
        strengths=ai_report.get("strengths", []),
        improvements=ai_report.get("improvements", []),
        summary=ai_report.get("summary", ""),
        skill_breakdown=ai_report.get("skill_breakdown", {}),
    )
    db.add(report)

    # Update session scores
    session.technical_score = avg_tech
    session.communication_score = avg_comm
    session.confidence_score = avg_conf
    session.overall_score = overall
    session.status = SessionStatus.completed

    await db.commit()
    await db.refresh(report)
    return ReportResponse.model_validate(report)


@router.get("/{session_id}", response_model=ReportResponse)
async def get_report(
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

    report_result = await db.execute(select(Report).where(Report.session_id == session_id))
    report = report_result.scalar_one_or_none()
    if not report:
        raise HTTPException(status_code=404, detail="Report not generated yet")
    return ReportResponse.model_validate(report)
