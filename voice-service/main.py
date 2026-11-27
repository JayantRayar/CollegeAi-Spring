"""
College AI Voice Service
========================
FastAPI service providing:
  - POST /api/speech-to-text  — Groq Whisper speech-to-text (Authenticated)
  - POST /api/text-to-speech  — Gemini TTS text-to-speech (Authenticated)
  - GET  /health              — Health check
  - GET  /                    — Service info

Security features:
  - Bearer JWT token authentication on voice generation and transcription APIs.
  - In-memory sliding-window rate limiting per client IP to prevent DoS/quota exhaustion.
  - API keys are read from environment variables only.
  - Uploaded audio files are written to OS-managed temp files; user-supplied
    filenames are never used in filesystem paths.
  - Temporary files are always removed in finally blocks to prevent disk leaks.
  - Internal exception details are never exposed to clients.
  - File size is strictly enforced before and during file read.
  - MIME type is validated before passing to Groq.
"""

import base64
import hashlib
import hmac
import json
import logging
import os
import sys
import tempfile
import time
from typing import Optional

from fastapi import Depends, FastAPI, File, Header, HTTPException, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, field_validator

from speech_to_text import ALLOWED_AUDIO_MIME_TYPES, MAX_AUDIO_SIZE_BYTES, transcribe_audio
from text_to_speech import generate_speech

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Startup validation — fail fast if required environment variables are missing.
# ---------------------------------------------------------------------------

_REQUIRED_ENV_VARS = ["GROQ_API_KEY", "GEMINI_API_KEY", "JWT_SECRET"]
_INSECURE_DEFAULT_JWT = "default_jwt_secret_key_minimum_32_characters_for_hmac_sha256"
_is_production = os.getenv("ENVIRONMENT", "").strip().lower() in ("prod", "production")

for _var in _REQUIRED_ENV_VARS:
    val = os.getenv(_var)
    if not val or not val.strip():
        if _var == "JWT_SECRET" and not _is_production:
            logger.warning("[SECURITY NOTICE] 'JWT_SECRET' not set in environment. Running with development default.")
        else:
            logger.critical(
                "Required environment variable '%s' is not set. "
                "The voice service cannot start without it.",
                _var,
            )
            sys.exit(1)

if _is_production and os.getenv("JWT_SECRET") == _INSECURE_DEFAULT_JWT:
    logger.critical("FATAL: Insecure default JWT_SECRET cannot be used in production environment!")
    sys.exit(1)

# ---------------------------------------------------------------------------
# FastAPI application
# ---------------------------------------------------------------------------

app = FastAPI(
    title="College AI Voice Service",
    description=(
        "Secure voice service for the College AI Assistant. "
        "Provides authenticated speech-to-text (Groq Whisper) and text-to-speech (Gemini TTS)."
    ),
    version="1.0.0",
)

# ---------------------------------------------------------------------------
# CORS — allow only the configured frontend origins.
# ---------------------------------------------------------------------------

_frontend_origin_raw = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
_allowed_origins_set = set()
for origin in _frontend_origin_raw.split(","):
    origin_clean = origin.strip()
    if origin_clean:
        _allowed_origins_set.add(origin_clean)

_allowed_origins_set.update([
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
])
_allowed_origins = list(_allowed_origins_set)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Rate Limiting & Authentication State
# ---------------------------------------------------------------------------

_RATE_LIMIT_STORE: dict[str, list[float]] = {}
_RATE_LIMIT_MAX = int(os.getenv("VOICE_RATE_LIMIT_MAX", "40"))
_RATE_LIMIT_WINDOW = 60.0  # 60 seconds
_LAST_CLEANUP = time.time()


def _check_rate_limit(client_ip: str) -> None:
    global _LAST_CLEANUP
    now = time.time()
    if now - _LAST_CLEANUP > 120.0:
        for ip in list(_RATE_LIMIT_STORE.keys()):
            _RATE_LIMIT_STORE[ip] = [t for t in _RATE_LIMIT_STORE[ip] if now - t < _RATE_LIMIT_WINDOW]
            if not _RATE_LIMIT_STORE[ip]:
                del _RATE_LIMIT_STORE[ip]
        _LAST_CLEANUP = now

    timestamps = _RATE_LIMIT_STORE.setdefault(client_ip, [])
    valid = [t for t in timestamps if now - t < _RATE_LIMIT_WINDOW]
    if len(valid) >= _RATE_LIMIT_MAX:
        logger.warning("Voice rate limit exceeded for IP: %s", client_ip)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please wait a moment before sending more voice requests.",
            headers={"Retry-After": "60"},
        )
    valid.append(now)
    _RATE_LIMIT_STORE[client_ip] = valid


def authenticate_voice_request(
    request: Request,
    authorization: Optional[str] = Header(None),
) -> dict:
    """
    Authenticates incoming voice requests using a Bearer JWT token signed with JWT_SECRET
    or an authorized service API key. Also applies sliding-window rate limiting.
    """
    client_ip = request.client.host if request.client else "unknown"
    _check_rate_limit(client_ip)

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials required for voice services.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = authorization[7:].strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is missing.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    jwt_secret = os.getenv("JWT_SECRET", "default_jwt_secret_key_minimum_32_characters_for_hmac_sha256")
    api_key = os.getenv("VOICE_SERVICE_API_KEY")

    if api_key and token == api_key:
        return {"sub": "internal-service", "role": "USER"}

    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Malformed JWT token structure")

        header_b64, payload_b64, sig_b64 = parts

        def b64url_decode(s: str) -> bytes:
            padding = 4 - (len(s) % 4)
            if padding != 4:
                s += "=" * padding
            return base64.urlsafe_b64decode(s.encode("utf-8"))

        signing_input = f"{header_b64}.{payload_b64}".encode("utf-8")
        expected_sig = hmac.new(jwt_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
        actual_sig = b64url_decode(sig_b64)

        if not hmac.compare_digest(expected_sig, actual_sig):
            raise ValueError("Signature mismatch")

        payload = json.loads(b64url_decode(payload_b64).decode("utf-8"))
        exp = payload.get("exp")
        # Allow 60 seconds leeway for minor clock skew
        if exp and exp < (time.time() - 60):
            raise ValueError("Token expired")

        return payload
    except Exception as e:
        logger.warning("Voice authentication rejected: %s", e)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )


# ---------------------------------------------------------------------------
# Request / response models
# ---------------------------------------------------------------------------


class TextToSpeechRequest(BaseModel):
    text: str

    @field_validator("text")
    @classmethod
    def text_must_not_be_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("text must not be empty or blank")
        if len(stripped) > 5000:
            raise ValueError("text must not exceed 5000 characters")
        return stripped


class TranscriptionResponse(BaseModel):
    success: bool
    transcribedText: str


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str


# ---------------------------------------------------------------------------
# Exception handlers
# ---------------------------------------------------------------------------


@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.error(
        "Unhandled exception on %s %s",
        request.method,
        request.url.path,
        exc_info=exc,
    )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected error occurred. Please try again later."},
    )


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@app.get("/", include_in_schema=False)
def root() -> dict:
    return {
        "service": "College AI Voice Service",
        "version": "1.0.0",
        "status": "running",
    }


@app.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    """
    Health check endpoint.
    Returns 200 when the service is running and all required env vars are set.
    """
    return HealthResponse(
        status="healthy",
        service="college-ai-voice-service",
        version="1.0.0",
    )


@app.post("/api/speech-to-text", response_model=TranscriptionResponse)
async def speech_to_text(
    file: UploadFile = File(...),
    _user: dict = Depends(authenticate_voice_request),
) -> TranscriptionResponse:
    """
    Transcribes uploaded audio to English text using Groq Whisper.
    Requires Bearer JWT authentication.

    Accepts: WebM/Opus (browser MediaRecorder default), WAV, MP3, MP4, OGG, FLAC, M4A.
    Max file size: 25 MB.
    """
    stt_start = time.time()
    # --- Validate MIME type ---
    content_type = (file.content_type or "").strip().lower()

    # Normalise content_type for comparison (strip codec params for base check)
    base_mime = content_type.split(";")[0].strip()

    # Fallback to extension check if generic octet-stream or missing
    if base_mime in ("application/octet-stream", "", "binary/octet-stream"):
        ext = os.path.splitext(file.filename or "")[1].lower()
        ext_to_mime = {
            ".webm": "audio/webm",
            ".wav": "audio/wav",
            ".mp3": "audio/mpeg",
            ".ogg": "audio/ogg",
            ".mp4": "audio/mp4",
            ".m4a": "audio/m4a",
            ".flac": "audio/flac",
        }
        if ext in ext_to_mime:
            base_mime = ext_to_mime[ext]
            content_type = base_mime

    if base_mime not in ALLOWED_AUDIO_MIME_TYPES and content_type not in ALLOWED_AUDIO_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=(
                f"Unsupported audio format: '{base_mime}'. "
                "Accepted formats: WebM, WAV, MP3, MP4, OGG, FLAC, M4A."
            ),
        )

    # --- Read audio bytes with size enforcement ---
    try:
        audio_bytes = await file.read(MAX_AUDIO_SIZE_BYTES + 1)
    except Exception:
        logger.error("Failed to read uploaded audio file", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to read the uploaded audio file.",
        )
    finally:
        await file.close()

    if len(audio_bytes) > MAX_AUDIO_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=(
                f"Audio file exceeds the maximum allowed size of "
                f"{MAX_AUDIO_SIZE_BYTES // (1024 * 1024)} MB."
            ),
        )

    if len(audio_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded audio file is empty.",
        )

    # --- Write to OS-managed temp file (safe; user-supplied filename ignored) ---
    suffix = _mime_to_extension(base_mime)
    tmp_fd, tmp_path = tempfile.mkstemp(suffix=suffix, prefix="voice_stt_")

    try:
        with os.fdopen(tmp_fd, "wb") as tmp_file:
            tmp_file.write(audio_bytes)

        # --- Transcribe ---
        stt_infer_start = time.time()
        try:
            transcribed_text = transcribe_audio(tmp_path, content_type=base_mime)
        except RuntimeError as e:
            logger.warning("Groq Whisper returned empty transcription: %s", e)
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    "Could not transcribe the audio. "
                    "Please speak clearly and try again."
                ),
            )
        except Exception:
            logger.error("Groq Whisper transcription failed", exc_info=True)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "Speech-to-text service is temporarily unavailable. "
                    "Please try again shortly."
                ),
            )

        infer_ms = int((time.time() - stt_infer_start) * 1000)
        total_ms = int((time.time() - stt_start) * 1000)
        logger.info(
            "Stage 1 [Audio Ingestion]: %d ms, Stage 2 [Whisper STT]: %d ms, Total: %d ms (bytes=%d, text='%s')",
            total_ms - infer_ms, infer_ms, total_ms, len(audio_bytes), transcribed_text[:40]
        )

        return TranscriptionResponse(
            success=True,
            transcribedText=transcribed_text,
        )

    finally:
        # Always clean up the temp file to prevent memory and disk leaks
        try:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
        except Exception:
            logger.warning("Failed to remove temp file: %s", tmp_path, exc_info=True)


@app.post("/api/text-to-speech")
async def text_to_speech(
    request: TextToSpeechRequest,
    _user: dict = Depends(authenticate_voice_request),
) -> Response:
    """
    Converts text to speech using Gemini TTS.
    Requires Bearer JWT authentication.
    Returns a valid WAV file (RIFF header + 24 kHz 16-bit mono PCM).
    """
    tts_start = time.time()
    try:
        wav_bytes = generate_speech(request.text)
        elapsed_ms = int((time.time() - tts_start) * 1000)
        logger.info("Stage 1 [Gemini TTS Synthesis]: %d ms (text_len=%d, audio_bytes=%d)",
                    elapsed_ms, len(request.text), len(wav_bytes))
    except RuntimeError as e:
        logger.warning("Gemini TTS returned no audio: %s", e)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Text-to-speech service could not generate audio. "
                "Please try again shortly."
            ),
        )
    except Exception:
        logger.error("Gemini TTS failed unexpectedly", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Text-to-speech service is temporarily unavailable. "
                "Please try again shortly."
            ),
        )

    return Response(
        content=wav_bytes,
        media_type="audio/wav",
        headers={
            "Content-Disposition": "inline; filename=response.wav",
            "Cache-Control": "no-store",
        },
    )


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _mime_to_extension(mime: str) -> str:
    """Returns a file extension for the given MIME type."""
    _map = {
        "audio/webm": ".webm",
        "video/webm": ".webm",
        "audio/wav": ".wav",
        "audio/wave": ".wav",
        "audio/x-wav": ".wav",
        "audio/mp4": ".mp4",
        "audio/mpeg": ".mp3",
        "audio/mp3": ".mp3",
        "audio/ogg": ".ogg",
        "audio/flac": ".flac",
        "audio/x-flac": ".flac",
        "audio/m4a": ".m4a",
        "audio/x-m4a": ".m4a",
    }
    return _map.get(mime, ".audio")
