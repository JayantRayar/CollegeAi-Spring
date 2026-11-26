import base64
import hashlib
import hmac
import json
import os
import time
import unittest
from unittest.mock import patch, MagicMock

# Set dummy env vars for test startup before importing main
os.environ["GROQ_API_KEY"] = "gsk_test_mock_groq_key"
os.environ["GEMINI_API_KEY"] = "test_mock_gemini_key"
os.environ["FRONTEND_ORIGIN"] = "http://localhost:5173"
TEST_SECRET = "default_jwt_secret_key_minimum_32_characters_for_hmac_sha256"
os.environ["JWT_SECRET"] = TEST_SECRET

from fastapi.testclient import TestClient
from main import app


def _create_test_jwt(email: str = "student@bmsce.ac.in", role: str = "USER", expires_in: int = 3600) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": email,
        "role": role,
        "iat": int(time.time()),
        "exp": int(time.time()) + expires_in,
    }
    h_b64 = base64.urlsafe_b64encode(json.dumps(header).encode()).decode().rstrip("=")
    p_b64 = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    signing_input = f"{h_b64}.{p_b64}".encode()
    sig = hmac.new(TEST_SECRET.encode(), signing_input, hashlib.sha256).digest()
    s_b64 = base64.urlsafe_b64encode(sig).decode().rstrip("=")
    return f"{h_b64}.{p_b64}.{s_b64}"


class TestVoiceServiceEndpoints(unittest.TestCase):

    def setUp(self):
        self.client = TestClient(app)
        self.auth_token = _create_test_jwt()
        self.auth_headers = {"Authorization": f"Bearer {self.auth_token}"}

    def test_root_endpoint(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data.get("service"), "College AI Voice Service")
        self.assertEqual(data.get("status"), "running")

    def test_health_check_endpoint(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data.get("status"), "healthy")
        self.assertEqual(data.get("service"), "college-ai-voice-service")

    def test_speech_to_text_unauthenticated(self):
        response = self.client.post(
            "/api/speech-to-text",
            files={"file": ("test.wav", b"dummy_content", "audio/wav")}
        )
        self.assertEqual(response.status_code, 401)
        self.assertIn("Authentication credentials required", response.json()["detail"])

    def test_text_to_speech_unauthenticated(self):
        response = self.client.post(
            "/api/text-to-speech",
            json={"text": "Hello college assistant"}
        )
        self.assertEqual(response.status_code, 401)
        self.assertIn("Authentication credentials required", response.json()["detail"])

    def test_speech_to_text_invalid_token(self):
        response = self.client.post(
            "/api/speech-to-text",
            headers={"Authorization": "Bearer invalid.jwt.token"},
            files={"file": ("test.wav", b"dummy_content", "audio/wav")}
        )
        self.assertEqual(response.status_code, 401)

    def test_speech_to_text_unsupported_media_type(self):
        response = self.client.post(
            "/api/speech-to-text",
            headers=self.auth_headers,
            files={"file": ("test.txt", b"plain text is not audio", "text/plain")}
        )
        self.assertEqual(response.status_code, 415)
        self.assertIn("Unsupported audio format", response.json()["detail"])

    def test_speech_to_text_empty_file(self):
        response = self.client.post(
            "/api/speech-to-text",
            headers=self.auth_headers,
            files={"file": ("empty.wav", b"", "audio/wav")}
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("empty", response.json()["detail"])

    @patch("main.transcribe_audio")
    def test_speech_to_text_success_webm(self, mock_transcribe):
        mock_transcribe.return_value = "What is the cutoff rank for CSE at BMSCE?"
        dummy_webm_data = b"RIFF....dummy_webm_or_wav_bytes_content"

        response = self.client.post(
            "/api/speech-to-text",
            headers=self.auth_headers,
            files={"file": ("recording.webm", dummy_webm_data, "audio/webm")}
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data["success"])
        self.assertEqual(data["transcribedText"], "What is the cutoff rank for CSE at BMSCE?")

    @patch("main.transcribe_audio")
    def test_speech_to_text_silent_or_inaudible(self, mock_transcribe):
        mock_transcribe.side_effect = RuntimeError("Whisper returned an empty transcription")
        dummy_data = b"dummy_audio_bytes"

        response = self.client.post(
            "/api/speech-to-text",
            headers=self.auth_headers,
            files={"file": ("silent.wav", dummy_data, "audio/wav")}
        )
        self.assertEqual(response.status_code, 422)
        self.assertIn("Could not transcribe", response.json()["detail"])

    def test_text_to_speech_blank_text(self):
        response = self.client.post(
            "/api/text-to-speech",
            headers=self.auth_headers,
            json={"text": "   "}
        )
        self.assertEqual(response.status_code, 422)

    @patch("main.generate_speech")
    def test_text_to_speech_success(self, mock_generate_speech):
        mock_wav = b"RIFF" + b"\x00" * 36 + b"data" + b"\x00" * 4 + b"\x01\x02" * 10
        mock_generate_speech.return_value = mock_wav

        response = self.client.post(
            "/api/text-to-speech",
            headers=self.auth_headers,
            json={"text": "The cutoff rank for CSE at BMSCE is approximately 1200."}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["content-type"], "audio/wav")
        self.assertEqual(response.content[:4], b"RIFF")

    @patch("main.transcribe_audio")
    def test_speech_to_text_octet_stream_with_valid_extension(self, mock_transcribe):
        mock_transcribe.return_value = "Tell me about BMSCE campus facilities"
        response = self.client.post(
            "/api/speech-to-text",
            headers=self.auth_headers,
            files={"file": ("recording.webm", b"dummy_audio_bytes", "application/octet-stream")}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["transcribedText"], "Tell me about BMSCE campus facilities")

    def test_clean_text_for_speech_helper(self):
        from text_to_speech import clean_text_for_speech
        dirty = "[SOURCE: PDF] **BMSCE** is *great*. Visit [Official](https://bmsce.ac.in) - point 1."
        cleaned = clean_text_for_speech(dirty)
        self.assertNotIn("**", cleaned)
        self.assertNotIn("[SOURCE: PDF]", cleaned)
        self.assertNotIn("https://", cleaned)
        self.assertIn("BMSCE is great. Visit Official", cleaned)


if __name__ == "__main__":
    unittest.main()
