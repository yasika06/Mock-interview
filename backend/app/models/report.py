from datetime import datetime
from typing import Optional
from sqlalchemy import Text, Integer, ForeignKey, DateTime, JSON, Float, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Report(Base):
    __tablename__ = "interview_reports"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("interview_sessions.id"), unique=True, index=True
    )

    # Scores (0–100)
    technical_score: Mapped[float] = mapped_column(Float, default=0.0)
    communication_score: Mapped[float] = mapped_column(Float, default=0.0)
    confidence_score: Mapped[float] = mapped_column(Float, default=0.0)
    overall_score: Mapped[float] = mapped_column(Float, default=0.0)

    # Rating label
    overall_rating: Mapped[str] = mapped_column(String(50), default="Average")

    # Qualitative feedback
    strengths: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    improvements: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Per-skill breakdown
    skill_breakdown: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    # PDF path (if generated on server)
    pdf_path: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)

    generated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    session: Mapped["InterviewSession"] = relationship(  # noqa: F821
        "InterviewSession", back_populates="report"
    )
