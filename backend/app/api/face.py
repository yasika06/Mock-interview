from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.models.user import User
from app.api.auth import get_current_user
from app.services.face_service import detect_faces_from_base64
from app.schemas.report import FaceDetectResponse

router = APIRouter(prefix="/face", tags=["Face Detection"])


class FaceDetectRequest(BaseModel):
    image: str  # base64 encoded image (data URL or raw base64)


@router.post("/detect", response_model=FaceDetectResponse)
async def detect_face(
    req: FaceDetectRequest,
    current_user: User = Depends(get_current_user),
):
    """
    Detect faces from a base64-encoded webcam frame.
    Returns face count, attention score, and eye contact status.
    """
    result = detect_faces_from_base64(req.image)
    return FaceDetectResponse(**result)
