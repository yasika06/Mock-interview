from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.models.user import User
from app.models.answer import Answer
from app.models.interview import InterviewSession
from app.schemas.answer import AnswerCreate, AnswerResponse, EvaluateRequest, EvaluateResponse, TranscribeResponse
from app.api.auth import get_current_user
from app.services import openai_service, whisper_service

router = APIRouter(prefix="/analysis", tags=["Analysis"])


@router.post("/transcribe", response_model=TranscribeResponse)
async def transcribe_audio(
    audio: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """Transcribe uploaded audio using Whisper."""
    content = await audio.read()
    if len(content) > 25 * 1024 * 1024:  # 25MB limit
        raise HTTPException(status_code=413, detail="Audio file too large (max 25MB)")

    result = await whisper_service.transcribe_audio(content, audio.filename or "audio.webm")
    return TranscribeResponse(**result)


@router.post("/evaluate", response_model=EvaluateResponse)
async def evaluate_answer(
    req: EvaluateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Evaluate a candidate's answer using GPT-4."""
    # Verify session belongs to user
    result = await db.execute(
        select(InterviewSession).where(
            InterviewSession.id == req.session_id,
            InterviewSession.user_id == current_user.id,
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    evaluation = await openai_service.evaluate_answer(req.question, req.answer, req.domain)
    return EvaluateResponse(**evaluation)


@router.post("/answers", response_model=AnswerResponse, status_code=201)
async def save_answer(
    data: AnswerCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Save a transcribed and evaluated answer to the database."""
    # Verify session belongs to user
    result = await db.execute(
        select(InterviewSession).where(
            InterviewSession.id == data.session_id,
            InterviewSession.user_id == current_user.id,
        )
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Session not found")

    # Run evaluation
    evaluation = {}
    if data.transcript:
        evaluation = await openai_service.evaluate_answer(
            data.question_text, data.transcript, "general"
        )

    answer = Answer(
        session_id=data.session_id,
        question_text=data.question_text,
        question_index=data.question_index,
        transcript=data.transcript,
        duration_seconds=data.duration_seconds,
        technical_score=evaluation.get("technical_score"),
        communication_score=evaluation.get("communication_score"),
        confidence_score=evaluation.get("confidence_score"),
        completeness_score=evaluation.get("completeness_score"),
        ai_feedback={
            "strengths": evaluation.get("strengths", []),
            "improvements": evaluation.get("improvements", []),
            "detailed_feedback": evaluation.get("detailed_feedback", ""),
        },
        follow_up_question=evaluation.get("follow_up_question"),
    )
    db.add(answer)
    await db.commit()
    await db.refresh(answer)
    return AnswerResponse.model_validate(answer)


@router.get("/answers/{session_id}", response_model=list[AnswerResponse])
async def get_answers(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get all answers for a session."""
    result = await db.execute(
        select(InterviewSession).where(
            InterviewSession.id == session_id,
            InterviewSession.user_id == current_user.id,
        )
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Session not found")

    answers_result = await db.execute(
        select(Answer)
        .where(Answer.session_id == session_id)
        .order_by(Answer.question_index)
    )
    return [AnswerResponse.model_validate(a) for a in answers_result.scalars().all()]
