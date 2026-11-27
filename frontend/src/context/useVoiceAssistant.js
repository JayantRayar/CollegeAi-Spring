import { useRef, useCallback, useEffect } from "react";
import { useChatStore } from "./chatStore";

export function useVoiceAssistant() {
  const {
    isCallActive,
    voiceState,
    isRecording,
    isProcessingVoice,
    isPlayingAudio,
    voiceTranscript,
    voiceResponse,
    voiceAnswerType,
    voiceAudioLevel,
    voiceError,
    voiceHistory,
    setVoiceAudioLevel,
    setVoiceState,
    processVoiceAudio,
    playVoiceTTS,
    stopVoiceAudio,
    interruptVoicePlayback,
    endVoiceSession
  } = useChatStore();

  const streamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const animFrameRef = useRef(null);
  const audioChunksRef = useRef([]);
  const silenceTimerRef = useRef(null);
  const shouldProcessRef = useRef(false);
  const hasSpokenRef = useRef(false);
  const speechFramesCountRef = useRef(0);
  const speechStartTimeRef = useRef(0);
  const ambientFloorRef = useRef(8);
  const noiseFloorSumRef = useRef(0);
  const calibrationFramesRef = useRef(0);
  const currentTurnIdRef = useRef(0);

  // Helper to release hardware stream and audio context
  const releaseMedia = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignored
        }
      });
      streamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      try {
        audioContextRef.current.close();
      } catch {
        // Ignored
      }
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    setVoiceAudioLevel(0);
  }, [setVoiceAudioLevel]);

  // Stops current recording and triggers transcription/answering
  const stopRecording = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      shouldProcessRef.current = hasSpokenRef.current && (Date.now() - speechStartTimeRef.current >= 500);
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {
        console.warn("Error stopping MediaRecorder:", e);
      }
    } else {
      setVoiceState("idle");
    }
  }, [setVoiceState]);

  // Starts microphone capture with noise suppression, echo cancellation and VAD
  const startRecording = useCallback(async () => {
    const store = useChatStore.getState();
    if (store.isProcessingVoice) {
      return;
    }

    // 1. If currently speaking or audio playing, interrupt immediately
    stopVoiceAudio();

    // 2. Clean up any existing media resources
    releaseMedia();
    const turnId = ++currentTurnIdRef.current;
    audioChunksRef.current = [];
    shouldProcessRef.current = false;
    hasSpokenRef.current = false;
    speechFramesCountRef.current = 0;
    speechStartTimeRef.current = 0;
    calibrationFramesRef.current = 0;
    noiseFloorSumRef.current = 0;
    ambientFloorRef.current = 8;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      useChatStore.setState({
        voiceError: "Microphone recording is not supported in this browser environment.",
        voiceState: "error"
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 16000
        }
      });
      streamRef.current = stream;

      // Setup audio analyzer for volume level and voice activity detection (VAD)
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.4;
      analyserRef.current = analyser;

      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      // Volume monitoring and silence pause detection loop
      const updateLevel = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const average = sum / bufferLength;
        const normalized = Math.min(100, Math.round((average / 128) * 100));
        setVoiceAudioLevel(normalized);

        // Feedback prevention: if assistant is speaking or processing, mute VAD
        const currentStore = useChatStore.getState();
        if (currentStore.isPlayingAudio || currentStore.isProcessingVoice) {
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
          }
          hasSpokenRef.current = false;
          speechFramesCountRef.current = 0;
          animFrameRef.current = requestAnimationFrame(updateLevel);
          return;
        }

        // Calibrate ambient noise floor
        if (calibrationFramesRef.current < 10) {
          calibrationFramesRef.current++;
          noiseFloorSumRef.current += normalized;
          ambientFloorRef.current = Math.round(noiseFloorSumRef.current / calibrationFramesRef.current);
        }

        const speechThreshold = Math.max(16, ambientFloorRef.current + 8);
        const silenceThreshold = Math.max(10, ambientFloorRef.current + 3);

        // Speech Activity Detection (requires consecutive frames to filter out transient pops/clicks)
        if (normalized >= speechThreshold) {
          speechFramesCountRef.current++;
          if (speechFramesCountRef.current >= 3) {
            if (!hasSpokenRef.current) {
              speechStartTimeRef.current = Date.now();
              hasSpokenRef.current = true;
            }
            if (silenceTimerRef.current) {
              clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = null;
            }
          }
        } else if (hasSpokenRef.current && normalized <= silenceThreshold) {
          speechFramesCountRef.current = 0;
          if (!silenceTimerRef.current) {
            silenceTimerRef.current = setTimeout(() => {
              const duration = Date.now() - speechStartTimeRef.current;
              // Require at least 500ms of sustained speech to avoid background noise/cough cutoffs
              if (duration >= 500) {
                stopRecording();
              } else {
                hasSpokenRef.current = false;
                silenceTimerRef.current = null;
              }
            }, 1100); // 1.1s natural pause, eliminates premature cutoff
          }
        }

        animFrameRef.current = requestAnimationFrame(updateLevel);
      };
      updateLevel();

      // Determine best audio recording format
      let mimeType = "audio/webm";
      if (typeof MediaRecorder !== "undefined") {
        if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
          mimeType = "audio/webm;codecs=opus";
        } else if (MediaRecorder.isTypeSupported("audio/ogg;codecs=opus")) {
          mimeType = "audio/ogg;codecs=opus";
        } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
          mimeType = "audio/mp4";
        }
      }

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        releaseMedia();
        if (turnId !== currentTurnIdRef.current || !useChatStore.getState().isCallActive) {
          audioChunksRef.current = [];
          return;
        }

        const shouldProcess = shouldProcessRef.current;
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];

        if (shouldProcess && chunks.length > 0) {
          const audioBlob = new Blob(chunks, { type: mimeType });
          await processVoiceAudio(audioBlob);
        } else {
          setVoiceState("idle");
        }
      };

      recorder.start(250); // Slice every 250ms for smooth chunk buffering
      setVoiceState("listening");
      useChatStore.setState({ isCallActive: true, voiceError: null });

    } catch (err) {
      releaseMedia();
      let userFriendlyMessage = "Could not access microphone.";
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        userFriendlyMessage = "Microphone access was denied. Please allow microphone permissions in your browser address bar.";
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        userFriendlyMessage = "No microphone was found on this device.";
      } else if (err.name === "NotReadableError" || err.name === "TrackStartError") {
        userFriendlyMessage = "Microphone is in use by another application.";
      }
      useChatStore.setState({
        voiceError: userFriendlyMessage,
        voiceState: "error",
        isRecording: false
      });
    }
  }, [processVoiceAudio, releaseMedia, setVoiceAudioLevel, setVoiceState, stopRecording, stopVoiceAudio]);

  // Complete End Call termination: shuts down hardware, cancels fetches, resets session
  const endCall = useCallback(() => {
    currentTurnIdRef.current++;
    shouldProcessRef.current = false;
    hasSpokenRef.current = false;
    speechFramesCountRef.current = 0;

    // 1. Stop recorder if active
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignored
      }
    }

    // 2. Stop tracks and audio context
    releaseMedia();

    // 3. End session in global store (aborts fetch requests, stops TTS audio, resets states)
    endVoiceSession();
  }, [endVoiceSession, releaseMedia]);

  // Handle interruption during TTS speaking: immediately silence and start listening
  const handleInterrupt = useCallback(() => {
    interruptVoicePlayback();
    startRecording();
  }, [interruptVoicePlayback, startRecording]);

  // Clean up all resources when component unmounts
  useEffect(() => {
    return () => {
      shouldProcessRef.current = false;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignored
        }
      }
      releaseMedia();
      stopVoiceAudio();
    };
  }, [releaseMedia, stopVoiceAudio]);

  return {
    isCallActive,
    voiceState,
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
    playVoiceTTS: (text) => playVoiceTTS(text)
  };
}
