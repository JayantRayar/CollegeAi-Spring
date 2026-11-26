import { Mic, MicOff, Volume2, X, Sparkles, Loader2, PhoneOff, AlertCircle, ShieldCheck } from "lucide-react";
import { useVoiceAssistant } from "../context/useVoiceAssistant";

export default function VoiceAssistantModal({ isOpen, onClose }) {
  const {
    isRecording,
    isProcessingVoice,
    isPlayingAudio,
    voiceTranscript,
    voiceResponse,
    voiceAnswerType,
    voiceAudioLevel,
    voiceError,
    startRecording,
    stopRecording,
    endCall,
    handleInterrupt,
    playVoiceTTS
  } = useVoiceAssistant();

  if (!isOpen) return null;

  const handleClose = () => {
    endCall();
    if (onClose) onClose();
  };

  const handleCenterAction = () => {
    if (isPlayingAudio) {
      handleInterrupt();
    } else if (isRecording) {
      stopRecording();
    } else if (!isProcessingVoice) {
      startRecording();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-2xl text-slate-800 text-center flex flex-col items-center">
        {/* Top Control Bar: Close & Status */}
        <div className="w-full flex items-center justify-between mb-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold tracking-wide uppercase font-mono">
            <Sparkles size={13} className="text-blue-600" /> BMSCE Voice Assistant
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close voice assistant modal"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <h2 id="voice-modal-title" className="text-xl md:text-2xl font-bold text-[#002147] tracking-tight">
          Interactive Voice Dialogue
        </h2>
        <p className="text-xs md:text-sm text-slate-500 mt-1 max-w-xs leading-relaxed">
          Ask questions naturally in English. Official BMSCE documents are searched first with instant Gemini fallback.
        </p>

        {/* Dynamic Voice Pulse Visualizer */}
        <div className="my-7 relative flex items-center justify-center">
          {/* Animated concentric rings driven by live mic level */}
          {isRecording && (
            <>
              <div
                className="absolute rounded-full border-2 border-red-500/30 transition-all duration-75"
                style={{
                  width: `${110 + voiceAudioLevel * 1.4}px`,
                  height: `${110 + voiceAudioLevel * 1.4}px`
                }}
              />
              <div
                className="absolute rounded-full bg-red-500/10 animate-ping opacity-75"
                style={{ width: "130px", height: "130px" }}
              />
            </>
          )}

          {isPlayingAudio && (
            <>
              <div className="absolute w-36 h-36 rounded-full bg-emerald-500/20 animate-ping opacity-75" />
              <div className="absolute w-44 h-44 rounded-full bg-emerald-500/10 animate-pulse" />
            </>
          )}

          <button
            type="button"
            onClick={handleCenterAction}
            disabled={isProcessingVoice}
            aria-label={
              isRecording
                ? "Stop speaking"
                : isPlayingAudio
                ? "Interrupt assistant and speak"
                : isProcessingVoice
                ? "Processing speech"
                : "Start speaking"
            }
            className={`relative z-10 w-24 h-24 rounded-full flex flex-col items-center justify-center shadow-lg transition-transform transform active:scale-95 cursor-pointer border-4 border-white ${
              isRecording
                ? "bg-red-500 hover:bg-red-600 text-white shadow-red-500/40"
                : isPlayingAudio
                ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/40"
                : isProcessingVoice
                ? "bg-amber-600 text-white shadow-amber-500/40 cursor-wait"
                : "bg-gradient-to-tr from-[#002147] to-[#134074] hover:from-[#001733] hover:to-[#0b2545] text-white shadow-blue-900/25"
            }`}
          >
            {isProcessingVoice ? (
              <Loader2 size={36} className="animate-spin" />
            ) : isRecording ? (
              <MicOff size={36} />
            ) : isPlayingAudio ? (
              <Volume2 size={36} className="animate-bounce" />
            ) : (
              <Mic size={36} />
            )}
            <span className="text-[9px] font-bold mt-1 tracking-wider uppercase font-mono">
              {isRecording
                ? "Done"
                : isProcessingVoice
                ? "Wait"
                : isPlayingAudio
                ? "Interrupt"
                : "Speak"}
            </span>
          </button>
        </div>

        {/* State Indicators */}
        <div className="min-h-12 w-full flex flex-col items-center justify-center mb-2">
          {isRecording && (
            <div className="flex items-center gap-2 text-red-600 font-bold text-sm animate-pulse">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              Listening... Speak now (auto-stops on silence)
            </div>
          )}

          {isProcessingVoice && (
            <div className="flex items-center gap-2 text-amber-700 font-bold text-sm">
              <Loader2 size={16} className="animate-spin text-amber-600" />
              Searching BMSCE knowledge base...
            </div>
          )}

          {isPlayingAudio && (
            <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
              <Volume2 size={16} className="animate-pulse" />
              Speaking response... (tap orb to interrupt)
            </div>
          )}

          {!isRecording && !isProcessingVoice && !isPlayingAudio && !voiceError && (
            <div className="text-xs text-slate-500">
              Tap the microphone to ask about courses, cutoffs, hostel, or admissions
            </div>
          )}

          {voiceError && (
            <div className="flex items-center gap-1.5 text-red-600 text-xs font-semibold bg-red-50 px-3 py-1.5 rounded-lg border border-red-200">
              <AlertCircle size={14} className="shrink-0" />
              <span>{voiceError}</span>
            </div>
          )}
        </div>

        {/* Live Exchange Section */}
        {voiceTranscript && (
          <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left text-xs mb-2 space-y-1">
            <span className="text-[10px] uppercase font-mono font-bold text-slate-500 tracking-wider">
              You Asked:
            </span>
            <div className="text-slate-800 font-semibold italic">"{voiceTranscript}"</div>
          </div>
        )}

        {voiceResponse && !voiceError && (
          <div className="w-full bg-blue-50/60 border border-blue-200 rounded-xl p-3.5 text-left text-xs mb-4 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase font-mono font-bold text-blue-800 tracking-wider">
                  BMSCE Assistant:
                </span>
                {voiceAnswerType === "COLLEGE_KNOWLEDGE" && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-mono font-semibold">
                    <ShieldCheck size={10} /> Verified PDF
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => playVoiceTTS(voiceResponse)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
              >
                <Volume2 size={13} /> {isPlayingAudio ? "Speaking..." : "Replay"}
              </button>
            </div>
            <div className="text-slate-800 leading-relaxed font-medium">{voiceResponse}</div>
          </div>
        )}

        {/* Prominent Accessible End Call Control */}
        <div className="w-full pt-3 mt-1 border-t border-slate-100 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleClose}
            aria-label="End call and terminate voice session"
            title="End call and terminate voice session"
            tabIndex={0}
            className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs tracking-wide shadow-md hover:shadow-lg transition-all transform active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2"
          >
            <PhoneOff size={16} />
            <span>End Call</span>
          </button>
        </div>
      </div>
    </div>
  );
}
