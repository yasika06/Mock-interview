from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from app.models.interview import Domain, Difficulty


class QuestionBase(BaseModel):
    domain: Domain
    difficulty: Difficulty
    text: str
    expected_keywords: Optional[list[str]] = None
    follow_ups: Optional[list[str]] = None


class QuestionCreate(QuestionBase):
    pass


class QuestionUpdate(BaseModel):
    text: Optional[str] = None
    difficulty: Optional[Difficulty] = None
    expected_keywords: Optional[list[str]] = None
    follow_ups: Optional[list[str]] = None
    is_active: Optional[bool] = None


class QuestionResponse(QuestionBase):
    id: int
    is_active: bool
    is_custom: bool
    usage_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class GenerateQuestionsRequest(BaseModel):
    domain: Domain
    difficulty: Difficulty = Difficulty.medium
    count: int = 10


class FollowUpRequest(BaseModel):
    question: str
    answer: str
    domain: Domain
