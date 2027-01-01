from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from app.models.interview import Domain, Difficulty, SessionStatus


class SessionCreate(BaseModel):
    domain: Domain
    difficulty: Difficulty = Difficulty.medium
    total_questions: int = 10


class SessionUpdate(BaseModel):
    status: Optional[SessionStatus] = None
    current_question_index: Optional[int] = None
    attention_data: Optional[dict] = None


class SessionResponse(BaseModel):
    id: int
    user_id: int
    domain: Domain
    difficulty: Difficulty
    status: SessionStatus
    total_questions: int
    current_question_index: int
    start_time: Optional[datetime]
    end_time: Optional[datetime]
    technical_score: Optional[float]
    communication_score: Optional[float]
    confidence_score: Optional[float]
    overall_score: Optional[float]
    duration_seconds: Optional[int]
    created_at: datetime

    model_config = {"from_attributes": True}


class SessionListResponse(BaseModel):
    sessions: list[SessionResponse]
    total: int
