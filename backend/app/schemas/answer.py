from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class AnswerCreate(BaseModel):
    session_id: int
    question_text: str
    question_index: int
    transcript: Optional[str] = None
    duration_seconds: Optional[float] = None


class AnswerResponse(BaseModel):
    id: int
    session_id: int
    question_text: str
    question_index: int
    transcript: Optional[str]
    duration_seconds: Optional[float]
    technical_score: Optional[float]
    communication_score: Optional[float]
    confidence_score: Optional[float]
    completeness_score: Optional[float]
    filler_words_used: Optional[int]
    ai_feedback: Optional[dict]
    follow_up_question: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class EvaluateRequest(BaseModel):
    session_id: int
    question: str
    answer: str
    domain: str


class TranscribeResponse(BaseModel):
    transcript: str
    confidence: Optional[float] = None
    duration: Optional[float] = None


class EvaluateResponse(BaseModel):
    technical_score: float
    communication_score: float
    confidence_score: float
    completeness_score: float
    filler_words_used: int
    strengths: list[str]
    improvements: list[str]
    follow_up_question: Optional[str]
    detailed_feedback: str
