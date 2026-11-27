import os
import time
import logging
from dotenv import load_dotenv
from groq import Groq

load_dotenv()

logger = logging.getLogger(__name__)

# Allowed audio MIME types accepted by Groq Whisper.
# WebM/Opus is the default format produced by the browser MediaRecorder API.
ALLOWED_AUDIO_MIME_TYPES = {
    "audio/webm",
    "audio/webm;codecs=opus",
    "audio/wav",
    "audio/wave",
    "audio/x-wav",
    "audio/mp4",
    "audio/mpeg",
    "audio/mp3",
    "audio/ogg",
    "audio/flac",
    "audio/x-flac",
    "audio/m4a",
    "audio/x-m4a",
    "video/webm",   # Chrome sometimes reports WebM audio as video/webm
}

# Maximum audio file size accepted (25 MB — Groq Whisper's API limit)
MAX_AUDIO_SIZE_BYTES = 25 * 1024 * 1024

# Domain vocabulary prompt to prime Whisper for high-accuracy BMSCE college transcription & Indian accents
BMSCE_DOMAIN_PROMPT = (
    "BMS College of Engineering, BMSCE, Bengaluru, Bangalore, Basavanagudi, "
    "Bull Temple Road, VTU, Visvesvaraya Technological University, KCET, COMEDK, PGCET, "
    "admissions, management quota, fee structure, cutoffs, engineering, CSE, ISE, AIML, "
    "ECE, EEE, Mechanical, Civil, MBA, MCA, M.Tech, hostel, mess, campus, placements, "
    "syllabus, semester, CGPA, credits, library, sports, fest, Utsav."
)

# Known Whisper hallucinations when given background noise or trailing silence
WHISPER_HALLUCINATIONS = {
    "thank you.", "thank you", "thanks for watching", "thanks for watching.",
    "subtitles by the amara.org community", "subtitles by", "you", ".",
    "(music)", "[music]", "[applause]", "(applause)", "bye.", "bye",
    "so", "yeah", "okay", "um", "uh"
}


def _get_groq_client() -> Groq:
    """Returns a configured Groq client. Raises at import time if key is missing."""
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise EnvironmentError(
            "GROQ_API_KEY environment variable is not set."
        )
    return Groq(api_key=api_key)


# Initialise once at module import — raises immediately if key is absent.
_client = _get_groq_client()


def transcribe_audio(audio_path: str, content_type: str = "audio/webm") -> str:
    """
    Converts an audio file to English text using Groq Whisper.

    Args:
        audio_path: Absolute path to the audio file on disk.
        content_type: Explicit audio MIME type (e.g. 'audio/webm', 'audio/wav').

    Returns:
        Transcribed text string. Never returns an empty string
        without raising; callers should check for blank output.

    Raises:
        RuntimeError: If Groq Whisper returns no transcription or background hallucination.
    """
    logger.info("Transcribing audio file: %s (MIME: %s)", os.path.basename(audio_path), content_type)
    start_time = time.time()

    groq_mime = content_type if content_type in ALLOWED_AUDIO_MIME_TYPES else "audio/webm"

    with open(audio_path, "rb") as audio_file:
        audio_bytes = audio_file.read()
        file_tuple = (os.path.basename(audio_path), audio_bytes, groq_mime)

        transcription = None
        # Try primary fast model: whisper-large-v3-turbo
        try:
            transcription = _client.audio.transcriptions.create(
                file=file_tuple,
                model="whisper-large-v3-turbo",
                language="en",
                prompt=BMSCE_DOMAIN_PROMPT,
                temperature=0.0,
                response_format="text"
            )
        except Exception as e:
            logger.warning("Whisper turbo model attempt failed (%s), falling back to whisper-large-v3", e)
            file_tuple = (os.path.basename(audio_path), audio_bytes, groq_mime)
            transcription = _client.audio.transcriptions.create(
                file=file_tuple,
                model="whisper-large-v3",
                language="en",
                prompt=BMSCE_DOMAIN_PROMPT,
                temperature=0.0,
                response_format="text"
            )

    if not transcription or not str(transcription).strip():
        raise RuntimeError(
            "Whisper returned an empty transcription. "
            "The audio may be silent, too short, or inaudible."
        )

    result = str(transcription).strip()

    # Filter background noise hallucinations or ultra-short artifacts
    cleaned = result.lower().strip().rstrip(".!?")
    if cleaned in WHISPER_HALLUCINATIONS or len(cleaned) < 2:
        logger.info("Discarded Whisper noise hallucination: '%s'", result)
        raise RuntimeError(
            "Whisper detected only background noise or inaudible sound."
        )

    elapsed_ms = int((time.time() - start_time) * 1000)
    logger.info("Transcription completed in %d ms (%d chars): '%s'", elapsed_ms, len(result), result)
    return result
