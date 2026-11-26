import { Link } from "react-router-dom";
import {
  Mic, MicOff, Volume2, Sparkles, ChevronLeft,
  ShieldCheck, PhoneOff, AlertCircle
} from "lucide-react";
import { useVoiceAssistant } from "../context/useVoiceAssistant";

export default function VoiceAssistantPage() {
  const {
    isCallActive,
    isRecording,
    isProcessingVoice,
    isPlayingAudio,
    voiceTranscript,
    voiceResponse,
    voiceAnswerType,
    voiceAudioLevel,
    voiceError,
    voiceHistory,
    startRecording,
    stopRecording,
    endCall,
    handleInterrupt,
    playVoiceTTS
  } = useVoiceAssistant();

  const handleCenterAction = () => {
    if (isPlayingAudio) {
      handleInterrupt();
    } else if (isRecording) {
      stopRecording();
    } else if (!isProcessingVoice) {
      startRecording();
    }
  };

  const handleEndCall = () => {
    endCall();
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col font-sans">
      {/* Top Bar */}
      <header className="h-16 border-b border-slate-200 px-6 flex items-center justify-between bg-white sticky top-0 z-30 shadow-xs">
        <div className="flex items-center gap-4">
          <Link
            to="/chat"
            onClick={endCall}
            className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-blue-700 transition-colors px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold cursor-pointer"
          >
            <ChevronLeft size={16} /> Back to Text Chat
          </Link>
          <div className="h-4 w-px bg-slate-200" />
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isRecording
                  ? "bg-red-500 animate-pulse"
                  : isPlayingAudio
                  ? "bg-emerald-500 animate-pulse"
                  : isProcessingVoice
                  ? "bg-amber-500 animate-spin"
                  : "bg-blue-600"
              }`}
            />
            <span className="text-sm font-bold text-[#002147] tracking-tight">
              BMSCE Voice Assistant Mode
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold">
            <ShieldCheck size={13} className="text-emerald-600" /> PDF Grounded
          </span>

          {/* End Call Button in Header */}
          {(isCallActive || isRecording || isProcessingVoice || isPlayingAudio) && (
            <button
              type="button"
              onClick={handleEndCall}
              aria-label="End Call"
              title="End active call"
              tabIndex={0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors shadow-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-red-400"
            >
              <PhoneOff size={14} />
              <span>End Call</span>
            </button>
          )}

          <Link
            to="/dashboard"
            onClick={endCall}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition-colors"
          >
            Dashboard
          </Link>
        </div>
      </header>

      {/* Main Interactive Stage */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-8 flex flex-col items-center justify-center relative">
        {/* Hero Header */}
        <div className="text-center space-y-2 mb-8 relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-blue-50 border border-blue-200/80 text-blue-800 text-xs font-bold font-mono shadow-xs">
            <Sparkles size={13} className="text-blue-600" /> NATURAL SPEECH DIALOGUE
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#002147] tracking-tight">
            Speak with BMSCE Personal AI Assistant
          </h1>
          <p className="text-slate-600 text-sm max-w-md mx-auto">
            Ask any questions regarding B.E cutoffs, KCET & COMEDK admissions, fees, hostel rules, or faculty.
          </p>
        </div>

        {/* Central Audio Stage & Pulse Sphere */}
        <div className="relative flex items-center justify-center my-6 z-10">
          {/* Animated concentric rings driven by real mic level */}
          {isRecording && (
            <>
              <div
                className="absolute rounded-full border-2 border-red-400/40 transition-all duration-75"
                style={{
                  width: `${140 + voiceAudioLevel * 1.6}px`,
                  height: `${140 + voiceAudioLevel * 1.6}px`
                }}
              />
              <div
                className="absolute rounded-full bg-red-400/10 animate-ping"
                style={{ width: "180px", height: "180px" }}
              />
            </>
          )}

          {isPlayingAudio && (
            <>
              <div className="absolute w-36 h-36 rounded-full bg-emerald-500/20 animate-ping opacity-75" />
              <div className="absolute w-44 h-44 rounded-full bg-emerald-500/10 animate-pulse" />
            </>
          )}

          {/* Core Interactive Microphone / Central Action Button */}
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
                ? "Thinking..."
                : "Tap to Speak"
            }
            className={`relative w-28 h-28 rounded-full flex flex-col items-center justify-center shadow-lg transition-all transform hover:scale-105 active:scale-95 cursor-pointer border-4 border-white ${
              isRecording
                ? "bg-red-500 text-white shadow-red-500/30 animate-pulse"
                : isPlayingAudio
                ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/40"
                : isProcessingVoice
                ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                : "bg-gradient-to-tr from-[#002147] to-[#134074] text-white shadow-blue-900/25"
            }`}
          >
            {isRecording ? (
              <MicOff size={36} />
            ) : isPlayingAudio ? (
              <Volume2 size={36} className="animate-bounce" />
            ) : (
              <Mic size={36} />
            )}
            <span className="text-[10px] font-bold mt-1 tracking-wide uppercase font-mono">
              {isRecording
                ? "Listening"
                : isProcessingVoice
                ? "Thinking..."
                : isPlayingAudio
                ? "Interrupt"
                : "Tap to Speak"}
            </span>
          </button>
        </div>

        {/* Status Cue & Error Feedback */}
        <div className="min-h-10 text-xs text-slate-500 font-medium mb-6 text-center max-w-md">
          {isRecording && (
            <span className="text-red-600 font-bold animate-pulse">
              Listening... Speak now (auto-detects when you finish speaking).
            </span>
          )}
          {isProcessingVoice && (
            <span className="text-amber-700 font-semibold">
              Transcribing voice & cross-referencing BMSCE documents...
            </span>
          )}
          {isPlayingAudio && (
            <span className="text-emerald-700 font-semibold">
              Speaking answer... (Tap central button to interrupt)
            </span>
          )}
          {!isRecording && !isProcessingVoice && !isPlayingAudio && !voiceError && (
            <span>Click the microphone button to start asking your question.</span>
          )}
          {voiceError && (
            <div className="inline-flex items-center gap-1.5 text-red-600 bg-red-50 px-3 py-1.5 rounded-lg border border-red-200 font-semibold">
              <AlertCircle size={14} className="shrink-0" />
              <span>{voiceError}</span>
            </div>
          )}
        </div>

        {/* Prominent Accessible End Call Button in Call Controls */}
        <div className="flex items-center gap-3 mb-6">
          <button
            type="button"
            onClick={handleEndCall}
            aria-label="End voice call session"
            title="End voice call and disconnect microphone"
            tabIndex={0}
            className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs tracking-wide shadow-md hover:shadow-lg transition-all transform active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2"
          >
            <PhoneOff size={16} />
            <span>End Call</span>
          </button>
        </div>

        {/* Live Conversation Exchange Box */}
        {(voiceTranscript || voiceResponse) && (
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 mb-6">
            {voiceTranscript && (
              <div className="flex items-start gap-3">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide shrink-0 mt-0.5 font-mono">
                  You Asked:
                </span>
                <p className="text-sm font-semibold text-slate-900 bg-blue-50/70 p-3 rounded-xl flex-1 border border-blue-100">
                  "{voiceTranscript}"
                </p>
              </div>
            )}

            {voiceResponse && !voiceError && (
              <div className="flex items-start gap-3 pt-2 border-t border-slate-100">
                <span className="text-xs font-bold text-blue-700 uppercase tracking-wide shrink-0 mt-0.5 font-mono">
                  BMSCE AI:
                </span>
                <div className="flex-1 space-y-3">
                  <p className="text-sm text-slate-800 leading-relaxed font-medium">
                    {voiceResponse}
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => playVoiceTTS(voiceResponse)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                    >
                      <Volume2 size={13} />
                      {isPlayingAudio ? "Playing audio..." : "Repeat Audio"}
                    </button>
                    <span className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                      {voiceAnswerType === "COLLEGE_KNOWLEDGE" ? (
                        <>
                          <ShieldCheck size={12} className="text-emerald-600" />
                          <span>Grounded in BMSCE Documents</span>
                        </>
                      ) : (
                        <span>General College Guidance</span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Recent Voice Inquiries History */}
        {voiceHistory.length > 0 && (
          <div className="w-full max-w-2xl space-y-2 mt-4">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">
              Previous Inquiries in this Session
            </div>
            {voiceHistory.map((item, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 flex items-center justify-between shadow-xs"
              >
                <div className="truncate mr-3">
                  <span className="font-bold text-[#002147]">{item.q}</span>
                  <span className="text-slate-400 ml-2 font-mono text-[10px]">{item.time}</span>
                </div>
                <button
                  type="button"
                  onClick={() => playVoiceTTS(item.a)}
                  className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 shrink-0 cursor-pointer"
                  title="Listen again"
                >
                  <Volume2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
