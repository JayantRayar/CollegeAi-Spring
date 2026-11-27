import React, { useState } from "react";
import AppLayout from "../components/AppLayout";
import { useVoiceAssistant } from "../context/useVoiceAssistant";
import { Volume2, ShieldCheck, AlertCircle } from "lucide-react";

export default function VoiceAssistantPage() {
  const {
    isRecording,
    isProcessingVoice,
    isPlayingAudio,
    voiceTranscript,
    voiceResponse,
    voiceAnswerType,
    voiceError,
    voiceHistory,
    startRecording,
    stopRecording,
    endCall,
    handleInterrupt,
    playVoiceTTS
  } = useVoiceAssistant();

  const [isMuted, setIsMuted] = useState(false);

  const getStatusText = () => {
    if (isRecording) return "Listening…";
    if (isProcessingVoice) return "Thinking…";
    if (isPlayingAudio) return "Speaking…";
    if (voiceError) return "Connection issue";
    return "Ready to speak";
  };

  const handlePrimaryAction = () => {
    if (isPlayingAudio) {
      handleInterrupt();
    } else if (isRecording) {
      stopRecording();
    } else if (!isProcessingVoice) {
      startRecording();
    }
  };

  const handleMuteToggle = () => {
    if (isPlayingAudio) {
      handleInterrupt();
    }
    setIsMuted(!isMuted);
  };

  const statusText = getStatusText();

  return (
    <AppLayout activePage="Voice Assistant">
      <h1>Let's have a conversation.</h1>

      {/* V6 Voice Orb Card */}
      <div className="card center" style={{ textAlign: "center", padding: "40px 24px" }}>
        <div
          className={`orb ${isRecording || isPlayingAudio ? "pulse" : ""}`}
          onClick={handlePrimaryAction}
          style={{ cursor: "pointer", userSelect: "none" }}
          title={isRecording ? "Finish speaking" : "Start speaking"}
          role="button"
          tabIndex={0}
          aria-label={statusText}
        >
          {isPlayingAudio ? "🔊" : isRecording ? "◉" : "🎤"}
        </div>

        <h2 style={{ margin: "18px 0 24px", fontFamily: "Georgia, serif" }}>{statusText}</h2>

        <div style={{ display: "flex", justifyContent: "center", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
          <button
            type="button"
            onClick={handlePrimaryAction}
            disabled={isProcessingVoice}
            style={{ minWidth: "140px" }}
          >
            {isRecording
              ? "Finish speaking"
              : isPlayingAudio
              ? "Interrupt"
              : isProcessingVoice
              ? "Processing…"
              : "Start speaking"}
          </button>

          <button
            type="button"
            className="secondary"
            onClick={handleMuteToggle}
          >
            {isMuted ? "Unmute" : "Mute"}
          </button>

          <button
            type="button"
            className="danger"
            onClick={endCall}
          >
            End call
          </button>
        </div>

        <p className="muted" style={{ margin: "8px 0 0" }}>
          Hands-free voice dialogue • Cross-referenced with BMSCE institutional documents
        </p>

        {voiceError && (
          <div className="notice" style={{ marginTop: "16px", color: "var(--danger)", display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <AlertCircle size={16} />
            <span>{voiceError}</span>
          </div>
        )}
      </div>

      {/* Transcript Card */}
      <div className="card" style={{ marginTop: "24px" }}>
        <h3 style={{ marginBottom: "12px" }}>Transcript</h3>

        {voiceTranscript || voiceResponse ? (
          <div>
            {voiceTranscript && (
              <div style={{ marginBottom: "12px", padding: "10px 14px", background: "var(--sage)", borderRadius: "6px" }}>
                <strong>You: </strong> {voiceTranscript}
              </div>
            )}
            {voiceResponse && (
              <div style={{ padding: "12px 14px", background: "white", border: "1px solid #dfe5de", borderRadius: "6px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px", marginBottom: "8px" }}>
                  <strong>Assistant:</strong>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => playVoiceTTS(voiceResponse)}
                    style={{ padding: "4px 10px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "4px" }}
                  >
                    <Volume2 size={13} />
                    <span>{isPlayingAudio ? "Speaking…" : "Listen again"}</span>
                  </button>
                </div>
                <p style={{ margin: "0 0 10px", lineHeight: "1.6" }}>{voiceResponse}</p>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: "600",
                    padding: "3px 8px",
                    borderRadius: "4px",
                    background: voiceAnswerType === "COLLEGE_KNOWLEDGE" ? "var(--sage)" : "#f0f2f0",
                    color: "var(--teal)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px"
                  }}
                >
                  <ShieldCheck size={12} />
                  <span>{voiceAnswerType === "COLLEGE_KNOWLEDGE" ? "Grounded in BMSCE Documents" : "General Guidance"}</span>
                </span>
              </div>
            )}
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Your spoken conversation and responses will appear here in real time.
          </p>
        )}

        {voiceHistory && voiceHistory.length > 0 && (
          <div style={{ marginTop: "20px", borderTop: "1px solid #dfe5de", paddingTop: "14px" }}>
            <h4 style={{ margin: "0 0 10px", fontSize: "14px", color: "var(--teal)" }}>Prior Inquiries</h4>
            {voiceHistory.map((h, i) => (
              <div key={i} className="line">
                <div>
                  <strong>{h.q}</strong>
                  <br />
                  <small className="muted">{h.a}</small>
                </div>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => playVoiceTTS(h.a)}
                  style={{ padding: "4px 8px" }}
                  title="Play"
                >
                  <Volume2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
