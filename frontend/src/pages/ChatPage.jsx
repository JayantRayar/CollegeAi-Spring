import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import VoiceAssistantModal from "../components/VoiceAssistantModal";
import MarkdownMessage from "../components/MarkdownMessage";
import { useAuth } from "../context/AuthContext";
import { useChatStore } from "../context/chatStore";
import {
  Send, Mic, Volume2, Copy, Check, ThumbsUp, ThumbsDown,
  FileText, Plus, MessageCircle, Clock, Sparkles
} from "lucide-react";

const starterPrompts = [
  "What courses and branches does BMSCE offer?",
  "What is the eligibility and admission process via KCET and COMEDK?",
  "Tell me about hostel facilities, mess and curfew rules.",
  "Where is the central library located?"
];

export default function ChatPage() {
  const { user } = useAuth();
  const location = useLocation();
  const {
    conversations,
    currentConvId,
    messages,
    isTyping,
    isPlayingAudio,
    voiceModalOpen,
    setVoiceModalOpen,
    loadConversations,
    selectConversation,
    startNewChat,
    sendMessage,
    playVoiceTTS
  } = useChatStore();

  const [input, setInput] = useState(() => location.state?.prefilledPrompt || location.state?.question || "");
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [feedbackGiven, setFeedbackGiven] = useState({});
  const [showHistory, setShowHistory] = useState(false);

  const endRef = useRef(null);
  const chatContainerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    const prompt = location.state?.prefilledPrompt || location.state?.question;
    if (prompt) {
      setInput(prompt);
      if (inputRef.current) inputRef.current.focus();
    }
  }, [location.state]);

  const scrollToBottom = (behavior = "smooth") => {
    if (endRef.current) {
      endRef.current.scrollIntoView({ behavior });
    }
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSend = (e) => {
    if (e) e.preventDefault();
    const text = input.trim();
    if (!text || isTyping) return;
    sendMessage(text);
    setInput("");
    if (inputRef.current) inputRef.current.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCopy = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleFeedback = (idx, type) => {
    setFeedbackGiven((prev) => ({ ...prev, [idx]: type }));
  };

  return (
    <AppLayout activePage="AI Assistant">
      <VoiceAssistantModal
        isOpen={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
      />

      <div style={{ height: "100%", minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Top Header Row (Pinned) */}
        <div style={{ flexShrink: 0, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
          <h1 style={{ margin: 0, fontSize: "clamp(24px, 3vw, 32px)" }}>Ask College AI.</h1>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                startNewChat(user?.name);
                if (inputRef.current) inputRef.current.focus();
              }}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 14px", fontSize: "13px" }}
            >
              <Plus size={15} />
              <span>New chat</span>
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setShowHistory(!showHistory)}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 14px", fontSize: "13px" }}
            >
              <Clock size={15} />
              <span>{showHistory ? "Hide chats" : `Chats (${conversations.length})`}</span>
            </button>
            <button
              type="button"
              onClick={() => setVoiceModalOpen(true)}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 14px", fontSize: "13px" }}
            >
              <Mic size={15} />
              <span>Voice mode</span>
            </button>
          </div>
        </div>

        {/* Collapsible History Drawer */}
        {showHistory && (
          <div className="card" style={{ flexShrink: 0, maxHeight: "180px", overflowY: "auto", marginBottom: "12px", padding: "12px 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <strong style={{ fontSize: "13px", color: "var(--teal)" }}>Past Conversations</strong>
              <small className="muted">{conversations.length} recorded</small>
            </div>
            {conversations.length === 0 ? (
              <p className="muted" style={{ margin: 0, fontSize: "13px" }}>No previous conversations recorded yet.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                {conversations.map((c) => (
                  <div
                    key={c.id}
                    className="line"
                    style={{
                      padding: "6px 10px",
                      background: currentConvId === c.id ? "var(--sage)" : "transparent",
                      borderRadius: "6px",
                      cursor: "pointer",
                      fontSize: "13px"
                    }}
                    onClick={() => {
                      selectConversation(c);
                      setShowHistory(false);
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: currentConvId === c.id ? "600" : "400" }}>
                      <MessageCircle size={14} color="var(--teal)" />
                      {c.title || "College Enquiry"}
                    </span>
                    <small className="muted">{c.updatedAt ? new Date(c.updatedAt).toLocaleDateString() : ""}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ChatGPT Style Main Chat Card (Locked to remaining viewport height) */}
        <div
          className="card"
          style={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            margin: 0,
            padding: "16px 20px 12px"
          }}
        >
          {/* Scrollable Message Thread (Independent scroll, overscroll-behavior contain, no body scrolling) */}
          <div
            ref={chatContainerRef}
            className="chat"
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: "auto",
              overscrollBehavior: "contain",
              padding: "4px 8px 36px 4px",
              scrollBehavior: "smooth"
            }}
          >
            <div className="bubble">
              Hello{user?.name ? `, ${user.name.split(" ")[0]}` : ""}! How can I help you with BMSCE?
            </div>

            {messages.length <= 1 && (
              <div style={{ margin: "16px 0 20px" }}>
                <small className="muted" style={{ display: "block", marginBottom: "8px", fontWeight: "600" }}>
                  Suggested inquiries:
                </small>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {starterPrompts.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="secondary"
                      onClick={() => {
                        setInput(p);
                        sendMessage(p);
                      }}
                      style={{ padding: "6px 12px", fontSize: "13px", borderRadius: "16px" }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, idx) => {
              const isUser = m.role === "user";
              return (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: isUser ? "flex-end" : "flex-start",
                    margin: "10px 0"
                  }}
                >
                  <div
                    className={`bubble ${isUser ? "mine" : ""}`}
                    style={{
                      maxWidth: "85%",
                      whiteSpace: isUser ? "pre-wrap" : "normal",
                      wordBreak: "break-word"
                    }}
                  >
                    {isUser ? m.content : <MarkdownMessage content={m.content} />}
                  </div>

                  {!isUser && (
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", marginTop: "4px", paddingLeft: "4px" }}>
                      <span
                        style={{
                          fontSize: "11px",
                          letterSpacing: "0.5px",
                          fontWeight: "600",
                          padding: "2px 8px",
                          borderRadius: "4px",
                          background: m.type === "COLLEGE_KNOWLEDGE" ? "var(--sage)" : "#f0f2f0",
                          color: m.type === "COLLEGE_KNOWLEDGE" ? "var(--teal)" : "var(--muted)"
                        }}
                      >
                        {m.type === "COLLEGE_KNOWLEDGE" ? "✓ Grounded College PDF" : "College Intelligence"}
                      </span>

                      <button
                        type="button"
                        className="secondary"
                        onClick={() => playVoiceTTS(m.content)}
                        style={{ padding: "3px 8px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "4px", borderRadius: "4px" }}
                      >
                        <Volume2 size={12} />
                        <span>{isPlayingAudio ? "Speaking…" : "Speak"}</span>
                      </button>

                      <button
                        type="button"
                        className="secondary"
                        onClick={() => handleCopy(m.content, idx)}
                        style={{ padding: "3px 8px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "4px", borderRadius: "4px" }}
                        title="Copy response"
                      >
                        {copiedIndex === idx ? <Check size={12} color="var(--emerald)" /> : <Copy size={12} />}
                        <span>{copiedIndex === idx ? "Copied" : "Copy"}</span>
                      </button>

                      <button
                        type="button"
                        className="secondary"
                        onClick={() => handleFeedback(idx, "up")}
                        style={{
                          padding: "3px 8px",
                          fontSize: "12px",
                          borderRadius: "4px",
                          color: feedbackGiven[idx] === "up" ? "var(--teal)" : "inherit"
                        }}
                        title="Helpful"
                      >
                        <ThumbsUp size={12} />
                      </button>

                      <button
                        type="button"
                        className="secondary"
                        onClick={() => handleFeedback(idx, "down")}
                        style={{
                          padding: "3px 8px",
                          fontSize: "12px",
                          borderRadius: "4px",
                          color: feedbackGiven[idx] === "down" ? "var(--danger)" : "inherit"
                        }}
                        title="Needs improvement"
                      >
                        <ThumbsDown size={12} />
                      </button>

                      {/* PDF Citations (deduplicated by documentName + pageNumber) */}
                      {m.sources && m.sources.length > 0 && (() => {
                        const seen = new Set();
                        const uniqueSources = m.sources.filter((s) => {
                          const docName = (s.documentName || s.name || "BMSCE Document").trim();
                          const page = s.pageNumber || s.page || 1;
                          const key = `${docName.toLowerCase()}#${page}`;
                          if (seen.has(key)) return false;
                          seen.add(key);
                          return true;
                        });
                        return (
                          <div
                            style={{
                              width: "100%",
                              marginTop: "6px",
                              padding: "8px 12px",
                              borderRadius: "6px",
                              background: "var(--sage)",
                              fontSize: "12px",
                              color: "var(--teal)"
                            }}
                          >
                            <strong style={{ display: "flex", alignItems: "center", gap: "4px", marginBottom: "4px" }}>
                              <FileText size={13} /> Grounded Sources:
                            </strong>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                              {uniqueSources.map((s, sIdx) => (
                                <span
                                  key={sIdx}
                                  style={{
                                    background: "white",
                                    border: "1px solid #dfe5de",
                                    padding: "2px 8px",
                                    borderRadius: "4px"
                                  }}
                                >
                                  {s.documentName || s.name || "BMSCE Document"} (Pg {s.pageNumber || s.page || 1})
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            })}

            {isTyping && (
              <div className="bubble" style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <Sparkles size={16} color="var(--teal)" />
                <span>Cross-referencing verified BMSCE documents…</span>
              </div>
            )}

            <div ref={endRef} style={{ height: "1px" }} />
          </div>

          {/* Docked Input Composer (Pinned to Bottom of Card, Always Visible) */}
          <div style={{ flexShrink: 0, marginTop: "8px", paddingTop: "8px", borderTop: "1px solid #e3e8e2" }}>
            <form className="compose" onSubmit={handleSend} style={{ margin: 0, display: "flex", gap: "8px" }}>
              <input
                id="question"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about your college…"
                aria-label="Ask about your college"
                autoComplete="off"
                style={{ flex: 1, margin: 0 }}
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "10px 18px", whiteSpace: "nowrap" }}
              >
                <span>Send</span>
                <Send size={15} />
              </button>
            </form>

            <small className="muted" style={{ display: "block", marginTop: "6px", fontSize: "11px", textAlign: "center" }}>
              Verified answers • Grounded in official BMSCE institutional documents
            </small>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
