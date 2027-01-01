from typing import Optional, TYPE_CHECKING
if TYPE_CHECKING:
    from app.models.report import Report
    from app.models.answer import Answer
    from app.models.user import User
import enum
from datetime import datetime
from typing import Optional
# pyrefly: ignore [missing-import]
from sqlalchemy import String, Integer, DateTime, ForeignKey, Enum as SAEnum, JSON, Float
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Domain(str, enum.Enum):
    software_dev = "software_dev"
    web_dev = "web_dev"
    ai_ml = "ai_ml"
    hr = "hr"
    aptitude = "aptitude"


class Difficulty(str, enum.Enum):
    easy = "easy"
    medium = "medium"
    hard = "hard"
    mixed = "mixed"


class SessionStatus(str, enum.Enum):
    created = "created"
    in_progress = "in_progress"
    completed = "completed"
    abandoned = "abandoned"


class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    domain: Mapped[Domain] = mapped_column(SAEnum(Domain))
    difficulty: Mapped[Difficulty] = mapped_column(SAEnum(Difficulty), default=Difficulty.medium)
    status: Mapped[SessionStatus] = mapped_column(
        SAEnum(SessionStatus), default=SessionStatus.created
    )
    total_questions: Mapped[int] = mapped_column(Integer, default=10)
    current_question_index: Mapped[int] = mapped_column(Integer, default=0)
    start_time: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    end_time: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    # Scores (populated after completion)
    technical_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    communication_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    confidence_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    overall_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    # Face/attention tracking summary
    attention_data: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="sessions")  # noqa: F821
    answers: Mapped[list["Answer"]] = relationship(  # noqa: F821
        "Answer", back_populates="session", cascade="all, delete-orphan"
    )
    report: Mapped[Optional["Report"]] = relationship(  # noqa: F821
        "Report", back_populates="session", uselist=False, cascade="all, delete-orphan"
    )

    @property
    def duration_seconds(self) -> Optional[int]:
        if self.start_time and self.end_time:
            return int((self.end_time - self.start_time).total_seconds())
        return None
