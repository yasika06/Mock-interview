from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class ReportResponse(BaseModel):
    id: int
    session_id: int
    technical_score: float
    communication_score: float
    confidence_score: float
    overall_score: float
    overall_rating: str
    strengths: Optional[list[str]]
    improvements: Optional[list[str]]
    summary: Optional[str]
    skill_breakdown: Optional[dict]
    generated_at: datetime

    model_config = {"from_attributes": True}


class FaceDetectResponse(BaseModel):
    face_count: int
    attention_score: float
    eye_contact: bool
    emotion: Optional[str] = None
    warning: Optional[str] = None
