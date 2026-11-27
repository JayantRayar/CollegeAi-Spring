import React, { useState } from "react";
import { useVoiceAssistant } from "../context/useVoiceAssistant";
import { Volume2, X, AlertCircle, ShieldCheck } from "lucide-react";

export default function VoiceAssistantModal({ isOpen, onClose }) {
  const {
    isRecording,
    isProcessingVoice,
    isPlayingAudio,
    voiceTranscript,
    voiceResponse,
    voiceAnswerType,
    voiceError,
    startRecording,
    stopRecording,
    endCall,
    handleInterrupt,
    playVoiceTTS
  } = useVoiceAssistant();

  const [isMuted, setIsMuted] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    endCall();
    if (onClose) onClose();
  };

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
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(24, 44, 61, 0.65)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px"
      }}
    >
      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: "520px",
          maxHeight: "90vh",
          overflowY: "auto",
          textAlign: "center",
          position: "relative",
          padding: "30px 24px"
        }}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close"
          style={{
            position: "absolute",
            top: "16px",
            right: "16px",
            background: "transparent",
            color: "var(--navy)",
            padding: "6px"
          }}
        >
          <X size={20} />
        </button>

        <div className="eyebrow" style={{ marginBottom: "6px" }}>VOICE ASSISTANT</div>
        <h2 style={{ margin: "4px 0 12px", fontFamily: "Georgia, serif" }}>Let's have a conversation.</h2>

        <div
          className={`orb ${isRecording || isPlayingAudio ? "pulse" : ""}`}
          onClick={handlePrimaryAction}
          style={{ cursor: "pointer", userSelect: "none", margin: "25px auto" }}
          role="button"
          tabIndex={0}
          aria-label={statusText}
        >
          {isPlayingAudio ? "🔊" : isRecording ? "◉" : "🎤"}
        </div>

        <h3 style={{ margin: "0 0 18px", color: "var(--teal)" }}>{statusText}</h3>

        <div style={{ display: "flex", justifyContent: "center", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
          <button
            type="button"
            onClick={handlePrimaryAction}
            disabled={isProcessingVoice}
            style={{ minWidth: "130px" }}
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
            onClick={handleClose}
          >
            End call
          </button>
        </div>

        {voiceError && (
          <div className="notice" style={{ margin: "12px 0", color: "var(--danger)" }}>
            <AlertCircle size={14} style={{ display: "inline", marginRight: "6px" }} />
            {voiceError}
          </div>
        )}

        {(voiceTranscript || voiceResponse) && (
          <div style={{ textAlign: "left", marginTop: "16px", borderTop: "1px solid #dfe5de", paddingTop: "14px" }}>
            {voiceTranscript && (
              <div style={{ padding: "8px 12px", background: "var(--sage)", borderRadius: "6px", marginBottom: "8px", fontSize: "13px" }}>
                <strong>You: </strong> {voiceTranscript}
              </div>
            )}
            {voiceResponse && (
              <div style={{ padding: "10px 12px", border: "1px solid #dfe5de", borderRadius: "6px", fontSize: "13px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                  <strong>Assistant:</strong>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => playVoiceTTS(voiceResponse)}
                    style={{ padding: "2px 6px", fontSize: "11px" }}
                  >
                    <Volume2 size={11} /> Speak
                  </button>
                </div>
                <p style={{ margin: "0 0 6px" }}>{voiceResponse}</p>
                <small className="muted" style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <ShieldCheck size={11} color="var(--emerald)" />
                  {voiceAnswerType === "COLLEGE_KNOWLEDGE" ? "Grounded in BMSCE Documents" : "General Guidance"}
                </small>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
