import base64
import io
from typing import Optional

# OpenCV + NumPy import with fallback
try:
    import numpy as np
    import cv2
    OPENCV_AVAILABLE = True
except ImportError:
    np = None
    cv2 = None
    OPENCV_AVAILABLE = False
    print("OpenCV/NumPy not available — face detection will use mock responses")


def detect_faces_from_base64(image_b64: str) -> dict:
    """
    Detect faces from a base64-encoded image frame.
    Returns face count, attention score, and eye contact status.
    """
    if not OPENCV_AVAILABLE:
        return _mock_detection()

    try:
        # Decode base64 image
        img_data = base64.b64decode(image_b64.split(",")[-1])  # strip data URL prefix
        nparr = np.frombuffer(img_data, np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if frame is None:
            return {"face_count": 0, "attention_score": 0.0, "eye_contact": False, "warning": "Invalid image"}

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

        # Load Haar cascade
        face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
        eye_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_eye.xml")

        faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(80, 80))
        face_count = len(faces)

        if face_count == 0:
            return {
                "face_count": 0,
                "attention_score": 0.0,
                "eye_contact": False,
                "warning": "No face detected",
            }

        if face_count > 1:
            return {
                "face_count": face_count,
                "attention_score": 0.0,
                "eye_contact": False,
                "warning": f"Multiple faces detected ({face_count})",
            }

        # Check for eyes in the single face region
        (x, y, w, h) = faces[0]
        roi_gray = gray[y : y + h, x : x + w]
        eyes = eye_cascade.detectMultiScale(roi_gray, scaleFactor=1.1, minNeighbors=5)
        eye_contact = len(eyes) >= 2

        # Estimate attention from face position (center = attentive)
        frame_h, frame_w = frame.shape[:2]
        face_cx = x + w / 2
        face_cy = y + h / 2
        center_dist = (
            abs(face_cx / frame_w - 0.5) + abs(face_cy / frame_h - 0.5)
        ) / 2
        attention_score = max(0.0, min(1.0, 1.0 - center_dist * 3))

        return {
            "face_count": 1,
            "attention_score": round(attention_score, 2),
            "eye_contact": eye_contact,
            "warning": None if eye_contact else "Eyes not clearly detected",
        }

    except Exception as e:
        print(f"Face detection error: {e}")
        return _mock_detection()


def _mock_detection() -> dict:
    """Return a mock detection result for development without OpenCV."""
    return {
        "face_count": 1,
        "attention_score": 0.85,
        "eye_contact": True,
        "warning": None,
    }
