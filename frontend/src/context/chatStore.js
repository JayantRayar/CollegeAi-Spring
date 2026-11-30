import { create } from "zustand";
import api, { VOICE_API_BASE_URL, getAuthToken, refreshAuthToken, getApiErrorMessage } from "../services/api";

// Module-level singletons for audio and cancellation management
let activeAudio = null;
let activeAudioUrl = null;
let activeAbortController = null;
let voiceSessionSequence = 0;
let activePlaybackToken = 0;

export const useChatStore = create((set, get) => ({
  conversations: [],
  currentConvId: null,
  messages: [
    {
      role: "assistant",
      content: "Hello! I am your BMS College of Engineering (BMSCE) personal AI assistant. Every query is cross-checked against official college PDFs and administration documents. If a detail is not in the documents, I provide general intelligence guidance. How can I assist you with BMSCE courses, admissions, hostel, or faculty today?",
      time: "Just now",
      type: "COLLEGE_KNOWLEDGE",
      sources: []
    }
  ],
  isTyping: false,

  // Voice Assistant Unified Session State
  isCallActive: false,
  voiceState: "idle", // "idle" | "listening" | "processing" | "speaking" | "error"
  isRecording: false,
  isProcessingVoice: false,
  isPlayingAudio: false,
  voiceModalOpen: false,
  voiceTranscript: "",
  voiceResponse: "",
  voiceAnswerType: "COLLEGE_KNOWLEDGE",
  voiceAudioLevel: 0,
  voiceError: null,
  voiceHistory: [],
  sidebarOpen: true,

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setVoiceModalOpen: (open) => {
    if (!open) {
      get().endVoiceSession();
    } else {
      set({ voiceModalOpen: true, isCallActive: true, voiceError: null });
    }
  },
  setVoiceAudioLevel: (level) => set({ voiceAudioLevel: Math.max(0, Math.min(100, level)) }),
  setVoiceState: (state) => set({
    voiceState: state,
    isRecording: state === "listening",
    isProcessingVoice: state === "processing",
    isPlayingAudio: state === "speaking"
  }),

  conversationsLoaded: false,
  resetChatState: () => {
    set({
      conversations: [],
      conversationsLoaded: false,
      currentConvId: null,
      messages: [
        {
          role: "assistant",
          content: "Hello! I am your BMS College of Engineering (BMSCE) personal AI assistant. Every query is cross-checked against official college PDFs and administration documents. If a detail is not in the documents, I provide general intelligence guidance. How can I assist you with BMSCE courses, admissions, hostel, or faculty today?",
          time: "Just now",
          type: "COLLEGE_KNOWLEDGE",
          sources: []
        }
      ],
      isTyping: false
    });
  },

  loadConversations: async (force = false) => {
    if (get().conversationsLoaded && !force) return;
    try {
      const res = await api.get("/api/chat/conversations");
      if (Array.isArray(res.data)) {
        const list = res.data;
        const activeId = get().currentConvId;
        const stillExists = !activeId || list.some((c) => c.id === activeId);
        set({
          conversations: list,
          conversationsLoaded: true,
          ...(stillExists ? {} : { currentConvId: null })
        });
      }
    } catch (err) {
      console.error("Failed to load conversations:", err);
    }
  },

  selectConversation: async (conv) => {
    set({ currentConvId: conv.id });
    try {
      const res = await api.get(`/api/chat/conversations/${conv.id}/messages`);
      if (Array.isArray(res.data)) {
        const mapped = res.data.map((m) => ({
          role: m.role?.toLowerCase() === "user" ? "user" : "assistant",
          content: m.content,
          type: m.answerType || "COLLEGE_KNOWLEDGE",
          time: new Date(m.createdAt || Date.now()).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
          }),
          sources: m.sources || []
        }));
        set({ messages: mapped });
      }
    } catch (err) {
      if (err?.response?.status === 404) {
        // Clear stale/invalid conversation without losing remaining valid conversations
        set((state) => ({
          currentConvId: null,
          conversations: state.conversations.filter((c) => c.id !== conv.id),
          messages: [
            {
              role: "assistant",
              content: "That conversation is no longer available. You can start a new chat or select another conversation.",
              time: "Just now",
              type: "ERROR",
              sources: []
            }
          ]
        }));
      } else {
        console.error("Failed to load messages:", err);
      }
    }
  },

  startNewChat: (userName = "") => {
    set({
      currentConvId: null,
      messages: [
        {
          role: "assistant",
          content: `Hello${userName ? " " + userName.split(" ")[0] : ""}! I am your BMSCE personal AI assistant. How can I assist you with college admissions, courses, or campus information?`,
          time: "Just now",
          type: "COLLEGE_KNOWLEDGE",
          sources: []
        }
      ]
    });
  },

  sendMessage: async (text) => {
    const clean = text.trim();
    if (!clean || get().isTyping) return;

    const userMsg = {
      role: "user",
      content: clean,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    set((state) => ({
      messages: [...state.messages, userMsg],
      isTyping: true
    }));

    const postChat = (conversationId) =>
      api.post("/api/chat", { query: clean, conversationId }, { timeout: 45000 });

    try {
      const activeConvId = get().currentConvId;
      let res;
      try {
        res = await postChat(activeConvId);
      } catch (err) {
        // Recover gracefully from 404 "Conversation not found" caused by stale/invalid conversationId
        if (err?.response?.status === 404 && activeConvId != null) {
          set((state) => ({
            currentConvId: null,
            conversations: state.conversations.filter((c) => c.id !== activeConvId)
          }));
          res = await postChat(null);
        } else {
          throw err;
        }
      }

      const data = res.data;
      if (data.conversationId && get().currentConvId !== data.conversationId) {
        set({ currentConvId: data.conversationId });
        get().loadConversations(true);
      }

      const botMsg = {
        role: "assistant",
        content: data.answer,
        type: data.answerType,
        sources: data.sources || [],
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };

      set((state) => ({
        messages: [...state.messages, botMsg]
      }));

      return data;
    } catch (err) {
      const errorMessage = getApiErrorMessage(
        err,
        "Unable to complete your request right now. Please try again."
      );
      set((state) => ({
        messages: [
          ...state.messages,
          {
            role: "assistant",
            content: errorMessage,
            type: "ERROR",
            time: "Just now"
          }
        ]
      }));
    } finally {
      set({ isTyping: false });
    }
  },

  // -------------------------------------------------------------------------
  // Voice Assistant Core Pipeline (Optimized Fast Single-Pass Spoken RAG)
  // -------------------------------------------------------------------------

  /**
   * Immediately stops any current audio playback, releases audio elements and object URLs.
   */
  stopVoiceAudio: () => {
    activePlaybackToken++;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignored
      }
    }
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
        activeAudio.src = "";
      } catch {
        // Ignored
      }
      activeAudio = null;
    }
    if (activeAudioUrl) {
      try {
        URL.revokeObjectURL(activeAudioUrl);
      } catch {
        // Ignored
      }
      activeAudioUrl = null;
    }
    set((state) => ({
      isPlayingAudio: false,
      voiceState: state.voiceState === "speaking" ? "idle" : state.voiceState
    }));
  },

  /**
   * Interrupts assistant speech if playing, enabling immediate user barge-in.
   */
  interruptVoicePlayback: () => {
    get().stopVoiceAudio();
  },

  /**
   * Terminates active voice call: cancels in-flight network requests, stops playback,
   * resets conversation state, and marks session inactive.
   */
  endVoiceSession: () => {
    voiceSessionSequence++;
    if (activeAbortController) {
      try {
        activeAbortController.abort();
      } catch {
        // Ignored
      }
      activeAbortController = null;
    }
    get().stopVoiceAudio();
    set({
      isCallActive: false,
      voiceModalOpen: false,
      voiceState: "idle",
      isRecording: false,
      isProcessingVoice: false,
      isPlayingAudio: false,
      voiceAudioLevel: 0,
      voiceError: null,
      voiceTranscript: "",
      voiceResponse: ""
    });
  },

  /**
   * Processes recorded audio blob through the high-performance voice pipeline:
   * 1. Groq Whisper STT (Fast speech-to-text)
   * 2. Backend /api/voice/chat (Direct spoken-style RAG with PDF-first & Gemini fallback)
   * 3. Voice service /api/text-to-speech (Gemini TTS wav synthesis)
   * 4. Immediate spoken playback with race condition & interruption protection.
   */
  processVoiceAudio: async (audioBlob) => {
    // Discard empty, micro-burst noise (<1000 bytes ~ <400ms), or inactive session calls
    if (!audioBlob || audioBlob.size < 1000 || get().isProcessingVoice || !get().isCallActive) {
      if (!get().isProcessingVoice) {
        set({ voiceState: "idle", isRecording: false });
      }
      return;
    }

    // Stop any existing audio before starting processing
    get().stopVoiceAudio();

    // Setup new cancellation controller & session token for this request sequence
    if (activeAbortController) {
      activeAbortController.abort();
    }
    activeAbortController = new AbortController();
    const currentSignal = activeAbortController.signal;
    const currentSessionId = ++voiceSessionSequence;

    set({
      isProcessingVoice: true,
      voiceState: "processing",
      voiceError: null,
      voiceAudioLevel: 0
    });

    try {
      // 1. Send speech audio to Groq Whisper Speech-to-Text with valid auth token
      let token = await getAuthToken();
      let authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

      const fileExt = audioBlob.type?.includes("wav") ? "wav" : (audioBlob.type?.includes("mp4") ? "mp4" : "webm");
      const formData = new FormData();
      formData.append("file", audioBlob, `recording.${fileExt}`);

      let sttRes = await fetch(`${VOICE_API_BASE_URL}/api/speech-to-text`, {
        method: "POST",
        headers: authHeaders,
        body: formData,
        signal: currentSignal
      });

      // If token expired, refresh and retry once
      if (sttRes.status === 401) {
        token = await refreshAuthToken().catch(() => null);
        if (token) {
          authHeaders = { Authorization: `Bearer ${token}` };
          sttRes = await fetch(`${VOICE_API_BASE_URL}/api/speech-to-text`, {
            method: "POST",
            headers: authHeaders,
            body: formData,
            signal: currentSignal
          });
        }
      }

      if (currentSessionId !== voiceSessionSequence || currentSignal.aborted) {
        return; // Session aborted or superseded
      }

      if (!sttRes.ok) {
        const errorData = await sttRes.json().catch(() => ({}));
        const detail = errorData?.detail || "";

        if (sttRes.status === 422 || detail.toLowerCase().includes("no speech") || detail.toLowerCase().includes("could not transcribe") || detail.toLowerCase().includes("background noise")) {
          throw new Error("No clear speech detected. Please speak clearly into your microphone and try again.");
        }
        if (sttRes.status === 401) {
          throw new Error("Your login session has expired. Please refresh the page or log in again.");
        }
        if (sttRes.status === 429) {
          throw new Error("Voice rate limit reached. Please wait a moment before speaking again.");
        }
        if (sttRes.status === 503) {
          throw new Error("Voice transcription service is temporarily busy. Please try again shortly.");
        }
        throw new Error(detail || "Speech transcription failed. Please try speaking again.");
      }

      const sttData = await sttRes.json();
      const transcribedText = (sttData.transcribedText || "").trim();

      if (!transcribedText) {
        throw new Error("No clear speech detected. Please speak clearly into your microphone.");
      }

      set({ voiceTranscript: transcribedText });

      // 2. Query BMSCE Voice endpoint (optimized spoken answer, avoiding heavy text chat)
      const voiceRes = await api.post(
        "/api/voice/chat",
        { question: transcribedText },
        { signal: currentSignal }
      );

      if (currentSessionId !== voiceSessionSequence || currentSignal.aborted) {
        return;
      }

      const voiceData = voiceRes.data;
      const answerText = voiceData?.answer || "I could not find an answer to your question.";
      const answerType = voiceData?.answerType || "COLLEGE_KNOWLEDGE";

      set((state) => ({
        voiceResponse: answerText,
        voiceAnswerType: answerType,
        voiceHistory: [
          {
            q: transcribedText,
            a: answerText,
            type: answerType,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          },
          ...state.voiceHistory.slice(0, 9)
        ]
      }));

      // 3. Synthesize and play audio response via TTS
      await get().playVoiceTTS(answerText, currentSessionId, currentSignal);

    } catch (error) {
      console.warn("Speech-to-text error:", error);
      const errMsg = error.message || "Voice processing failed";
      set({
        voiceError: errMsg,
        voiceResponse: errMsg,
        voiceState: "error",
        isProcessingVoice: false
      });
    } finally {
      if (currentSessionId === voiceSessionSequence) {
        set({ isProcessingVoice: false });
        if (get().voiceState === "processing") {
          set({ voiceState: "idle" });
        }
      }
    }
  },

  /**
   * Converts response text to speech using Gemini TTS and plays audio aloud.
   */
  playVoiceTTS: async (text, expectedSessionId = null, externalSignal = null) => {
    if (!text || !text.trim()) return;

    // Clean any residual markdown, tags, and convert currency/symbols for natural speech
    const cleanForSpeech = text
      .replace(/\[SOURCE:\s*(?:PDF|GENERAL)\]/gi, "")
      .replace(/\[(?:FOUND_IN_PDF|NOT_IN_PDF)\]/gi, "")
      .replace(/₹\s*(\d+(?:\.\d+)?)\s*L(?:akhs?)?/gi, "$1 lakh rupees")
      .replace(/₹\s*(\d+(?:,\d+)*)/g, "$1 rupees")
      .replace(/[*#`_~>]/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/https?:\/\/\S+/g, "official college website")
      .replace(/\s+/g, " ")
      .trim();

    if (!cleanForSpeech) return;

    get().stopVoiceAudio();

    const playbackToken = ++activePlaybackToken;
    const sessionId = expectedSessionId || ++voiceSessionSequence;
    const controller = externalSignal ? null : new AbortController();
    const signal = externalSignal || controller.signal;

    // 1. High-Performance Instant Speech Path (<50ms Time-To-Speech)
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleanForSpeech);
        utterance.rate = 1.05;
        utterance.pitch = 1.0;

        const voices = window.speechSynthesis.getVoices();
        const englishVoice =
          voices.find(
            (v) =>
              v.lang.startsWith("en") &&
              (v.name.includes("Natural") ||
                v.name.includes("Google") ||
                v.name.includes("Jenny") ||
                v.name.includes("Guy") ||
                v.name.includes("Samantha") ||
                v.name.includes("Zira"))
          ) || voices.find((v) => v.lang.startsWith("en"));

        if (englishVoice) {
          utterance.voice = englishVoice;
        }

        utterance.onstart = () => {
          if (sessionId === voiceSessionSequence && playbackToken === activePlaybackToken) {
            set({ isPlayingAudio: true, voiceState: "speaking" });
          } else {
            try { window.speechSynthesis.cancel(); } catch {}
          }
        };

        utterance.onend = () => {
          if (sessionId === voiceSessionSequence && playbackToken === activePlaybackToken) {
            set({ isPlayingAudio: false, voiceState: "idle" });
          }
        };

        utterance.onerror = (e) => {
          if (sessionId !== voiceSessionSequence || playbackToken !== activePlaybackToken || signal?.aborted || e.error === "canceled" || e.error === "interrupted") {
            if (sessionId === voiceSessionSequence && playbackToken === activePlaybackToken) {
              set({ isPlayingAudio: false, voiceState: "idle" });
            }
            return;
          }
          console.warn("SpeechSynthesis error, falling back to server TTS:", e);
          fallbackServerTTS();
        };

        window.speechSynthesis.speak(utterance);
        return;
      } catch (e) {
        console.warn("Browser speech synthesis unavailable, using server TTS:", e);
      }
    }

    // 2. High-Fidelity Server Fallback Path (Gemini TTS)
    async function fallbackServerTTS() {
      if (sessionId !== voiceSessionSequence || playbackToken !== activePlaybackToken || signal?.aborted) {
        return;
      }

      try {
        set({ isPlayingAudio: true, voiceState: "speaking" });

        let token = await getAuthToken();
        let headers = {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        };

        let res = await fetch(`${VOICE_API_BASE_URL}/api/text-to-speech`, {
          method: "POST",
          headers: headers,
          body: JSON.stringify({ text: cleanForSpeech }),
          signal: signal
        });

        if (res.status === 401) {
          token = await refreshAuthToken().catch(() => null);
          if (token) {
            headers.Authorization = `Bearer ${token}`;
            res = await fetch(`${VOICE_API_BASE_URL}/api/text-to-speech`, {
              method: "POST",
              headers: headers,
              body: JSON.stringify({ text: cleanForSpeech }),
              signal: signal
            });
          }
        }

        if (sessionId !== voiceSessionSequence || playbackToken !== activePlaybackToken || signal?.aborted) {
          return;
        }

        if (!res.ok) {
          throw new Error("Text-to-speech synthesis failed");
        }

        const blob = await res.blob();
        if (sessionId !== voiceSessionSequence || playbackToken !== activePlaybackToken || signal?.aborted) {
          return;
        }

        const audioUrl = URL.createObjectURL(blob);
        activeAudioUrl = audioUrl;

        const audio = new Audio(audioUrl);
        activeAudio = audio;

        audio.onended = () => {
          if (activeAudioUrl === audioUrl) {
            try {
              URL.revokeObjectURL(audioUrl);
            } catch {
              // Ignored
            }
            activeAudioUrl = null;
          }
          if (activeAudio === audio) {
            activeAudio = null;
          }
          if (sessionId === voiceSessionSequence && playbackToken === activePlaybackToken) {
            set({ isPlayingAudio: false, voiceState: "idle" });
          }
        };

        audio.onerror = (audioErr) => {
          console.error("Audio playback error event:", audioErr);
          if (activeAudioUrl === audioUrl) {
            try {
              URL.revokeObjectURL(audioUrl);
            } catch {
              // Ignored
            }
            activeAudioUrl = null;
          }
          if (activeAudio === audio) {
            activeAudio = null;
          }
          if (sessionId === voiceSessionSequence && playbackToken === activePlaybackToken) {
            set({ isPlayingAudio: false, voiceState: "idle" });
          }
        };

        if (sessionId === voiceSessionSequence && playbackToken === activePlaybackToken && !signal?.aborted) {
          await audio.play();
        }
      } catch (e) {
        if (sessionId === voiceSessionSequence && playbackToken === activePlaybackToken) {
          set({ isPlayingAudio: false, voiceState: "idle" });
        }
        console.warn("Server TTS playback aborted or failed:", e);
      }
    }

    await fallbackServerTTS();
  }
}));
