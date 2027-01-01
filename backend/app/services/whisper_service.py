import io
from openai import AsyncOpenAI
from app.core.config import settings

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)


async def transcribe_audio(audio_bytes: bytes, filename: str = "audio.webm") -> dict:
    """
    Transcribe audio using OpenAI Whisper API.
    Falls back to mock transcript if API is unavailable.
    """
    try:
        audio_file = io.BytesIO(audio_bytes)
        audio_file.name = filename

        response = await client.audio.transcriptions.create(
            model=settings.WHISPER_MODEL,
            file=(filename, audio_bytes, "audio/webm"),
            response_format="verbose_json",
        )

        return {
            "transcript": response.text,
            "confidence": None,
            "duration": getattr(response, "duration", None),
        }
    except Exception as e:
        print(f"Whisper transcription error: {e}")
        return {
            "transcript": "[Transcription unavailable — OpenAI API key required]",
            "confidence": None,
            "duration": None,
        }
