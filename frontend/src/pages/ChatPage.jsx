import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  GraduationCap, LayoutDashboard, MessageCircle, PanelLeftClose, PanelLeftOpen,
  Send, Mic, FileText, Copy, Check, ThumbsUp, ThumbsDown,
  ArrowUpRight, ShieldCheck, UserRound, Volume2, Plus, Bot, Radio, Compass,
  BookOpen, Building2, Phone
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useChatStore } from "../context/chatStore";
import VoiceAssistantModal from "../components/VoiceAssistantModal";
import { Badge } from "../components/ui/badge";

const starterPrompts = [
  { icon: GraduationCap, title: "Engineering Programs", text: "What B.E and M.Tech engineering courses are offered at BMSCE?" },
  { icon: BookOpen, title: "Admissions & Cutoffs", text: "What is the eligibility and admission process via KCET and COMEDK?" },
  { icon: Building2, title: "Hostels & Campus Rules", text: "Tell me about the campus hostel facilities, mess, and curfew rules." },
  { icon: Phone, title: "Official Contacts & Office", text: "What is the college phone number, location, and administration contacts?" }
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
    sidebarOpen,
    toggleSidebar,
    setSidebarOpen,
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

  const endRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Handle auto-population from Landing Page or Dashboard
  useEffect(() => {
    const prompt = location.state?.prefilledPrompt || location.state?.question;
    if (prompt && textareaRef.current) {
      setInput(prompt);
      textareaRef.current.focus();
    }
  }, [location.state]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const handleSend = () => {
    if (!input.trim() || isTyping) return;
    sendMessage(input);
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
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

  const openVoiceAssistant = () => {
    setVoiceModalOpen(true);
  };

  return (
    <div className="flex h-screen w-full bg-[#f8fafc] text-slate-800 antialiased overflow-hidden font-sans">
      {/* Voice Assistant Fullscreen Experience Modal */}
      <VoiceAssistantModal
        isOpen={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
      />

      {/* Left Sidebar (Clean Academic Enterprise Style) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col w-72 bg-white text-slate-700 border-r border-slate-200 transition-all duration-300 ease-in-out md:static md:translate-x-0 ${
          sidebarOpen ? "translate-x-0 shadow-lg md:shadow-none" : "-translate-x-full md:w-0 md:opacity-0 md:overflow-hidden"
        }`}
      >
        {/* Brand & New Chat */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <Link to="/dashboard" className="flex items-center gap-2.5 font-semibold tracking-tight hover:opacity-90">
            <span className="p-2 rounded-xl bg-[#002147] text-white flex items-center justify-center shadow-xs border border-amber-500/30">
              <GraduationCap size={18} />
            </span>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-[#002147] leading-tight">
                BMSCE <span className="text-blue-600">AI</span>
              </span>
              <span className="text-[10px] text-slate-500 font-normal">Personal Assistant</span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden text-slate-400 hover:text-slate-600 p-1 rounded-lg"
          >
            <PanelLeftClose size={18} />
          </button>
        </div>

        {/* Action Buttons: New Chat & Voice Assistant Trigger */}
        <div className="p-3 space-y-2">
          <button
            onClick={() => startNewChat(user?.name)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-all shadow-xs"
          >
            <span className="flex items-center gap-2">
              <Plus size={15} className="text-blue-600" />
              New Conversation
            </span>
            <span className="text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-mono border border-blue-100">
              RAG
            </span>
          </button>

          <button
            onClick={openVoiceAssistant}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#002147] to-[#134074] hover:from-[#001733] hover:to-[#0b2545] text-white text-xs font-semibold transition-all shadow-sm cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Radio size={15} className="animate-pulse text-amber-300" />
              Voice Assistant Mode
            </span>
            <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded font-mono">LIVE</span>
          </button>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1 font-mono">
            Recent Enquiries
          </div>
          {conversations.length === 0 ? (
            <div className="text-xs text-slate-400 px-3 py-6 text-center italic border border-dashed border-slate-200 rounded-xl my-2">
              No previous chats yet.<br />Ask about BMSCE admissions, cutoff, or hostel.
            </div>
          ) : (
            conversations.map((conv) => {
              const active = currentConvId === conv.id;
              return (
                <button
                  key={conv.id}
                  onClick={() => selectConversation(conv)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs flex items-center gap-2.5 truncate transition-all ${
                    active
                      ? "bg-blue-50 text-blue-900 font-semibold border border-blue-200 shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <MessageCircle size={14} className={`shrink-0 ${active ? "text-blue-600" : "text-slate-400"}`} />
                  <span className="truncate">{conv.title || "College Enquiry"}</span>
                </button>
              );
            })
          )}
        </div>

        {/* User Card */}
        <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2.5 truncate">
            <div className="w-8 h-8 rounded-xl bg-[#002147] text-amber-300 flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
              {user?.name ? user.name[0].toUpperCase() : "U"}
            </div>
            <div className="truncate">
              <div className="font-semibold text-slate-800 truncate">{user?.name || "Student"}</div>
              <div className="text-[10px] text-slate-500 truncate">{user?.email}</div>
            </div>
          </div>
          <Link
            to="/dashboard"
            className="text-slate-500 hover:text-blue-700 p-1.5 rounded-lg hover:bg-slate-200/60 transition-colors"
            title="Dashboard"
          >
            <LayoutDashboard size={16} />
          </Link>
        </div>
      </aside>

      {/* Main Chat Content */}
      <main className="flex-1 flex flex-col h-full min-w-0 bg-white">
        {/* Top Navbar */}
        <header className="h-14 border-b border-slate-200 bg-white flex items-center justify-between px-4 sticky top-0 z-10 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSidebar}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
              title={sidebarOpen ? "Close sidebar" : "Open sidebar"}
            >
              {sidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
            </button>
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#002147] text-sm md:text-base tracking-tight">
                BMSCE Personal AI Assistant
              </span>
              <Badge variant="default" className="hidden sm:inline-flex text-[10px] font-semibold bg-emerald-50 text-emerald-700 border-emerald-200 font-mono">
                RAG Grounded
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={openVoiceAssistant}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-xl font-medium transition-colors shadow-xs"
            >
              <Mic size={14} className="text-blue-600" />
              <span>Voice Mode</span>
            </button>
            <Link
              to="/campus-map"
              className="hidden sm:flex items-center gap-1 px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-xl font-medium transition-colors border border-slate-200"
            >
              <Compass size={14} /> Campus Map
            </Link>
            {user?.role === "ADMIN" && (
              <Link
                to="/admin"
                className="flex items-center gap-1 px-3 py-1.5 bg-amber-50 text-amber-900 border border-amber-200 rounded-xl font-semibold hover:bg-amber-100 transition-colors shadow-xs"
              >
                <ShieldCheck size={14} className="text-amber-600" /> Admin
              </Link>
            )}
          </div>
        </header>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 max-w-4xl w-full mx-auto space-y-6">
          {/* Empty Conversation Welcome State */}
          {messages.length <= 1 && (
            <div className="p-6 md:p-8 rounded-2xl bg-gradient-to-br from-slate-50 to-blue-50/40 border border-slate-200/90 shadow-xs text-center my-4">
              <div className="w-14 h-14 rounded-2xl bg-[#002147] text-white flex items-center justify-center mx-auto mb-4 shadow-sm border border-amber-400/40">
                <GraduationCap size={28} />
              </div>
              <h2 className="text-xl font-bold text-[#002147] mb-2">
                BMS College of Engineering Personal AI Assistant
              </h2>
              <p className="text-sm text-slate-600 max-w-lg mx-auto mb-6 leading-relaxed">
                Every query is cross-checked against official college PDFs, course brochures, and administration documents. If a detail is not in the documents, general intelligence is provided.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {starterPrompts.map((q, i) => {
                  const Icon = q.icon;
                  return (
                    <button
                      key={i}
                      onClick={() => sendMessage(q.text)}
                      className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-blue-300 hover:shadow-xs transition-all flex items-start gap-3 group text-left"
                    >
                      <div className="p-2 rounded-lg bg-blue-50 text-blue-700 shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                        <Icon size={16} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-800 mb-0.5">{q.title}</div>
                        <div className="text-[11px] text-slate-500 truncate">{q.text}</div>
                      </div>
                      <ArrowUpRight size={14} className="text-slate-400 shrink-0 group-hover:text-blue-600 transition-colors" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {messages.map((m, idx) => {
            const isUser = m.role === "user";
            return (
              <div
                key={idx}
                className={`flex gap-3 md:gap-4 ${isUser ? "justify-end" : "justify-start"}`}
              >
                {!isUser && (
                  <div className="w-8 h-8 rounded-xl bg-[#002147] text-amber-300 flex items-center justify-center shrink-0 shadow-xs mt-0.5 border border-amber-400/30">
                    <Bot size={17} />
                  </div>
                )}

                <div className={`max-w-[85%] md:max-w-[80%] flex flex-col ${isUser ? "items-end" : "items-start"}`}>
                  <div className="text-[11px] text-slate-500 mb-1 px-1 font-medium">
                    {isUser ? "You" : "BMSCE Assistant"} • {m.time}
                  </div>

                  <div
                    className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                      isUser
                        ? "bg-[#002147] text-white rounded-br-none"
                        : "bg-slate-50 text-slate-900 rounded-tl-none border border-slate-200"
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  </div>

                  {/* Assistant Footer: Badge, TTS Audio & Citations */}
                  {!isUser && (
                    <div className="mt-2 space-y-2 w-full">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            m.type === "COLLEGE_KNOWLEDGE"
                              ? "success"
                              : m.type === "ERROR"
                              ? "error"
                              : "secondary"
                          }
                          className="font-mono text-[10px]"
                        >
                          {m.type === "COLLEGE_KNOWLEDGE"
                            ? "Verified College Document"
                            : m.type === "ERROR"
                            ? "System Notice"
                            : "BMSCE AI Intelligence"}
                        </Badge>

                        <button
                          type="button"
                          onClick={() => playVoiceTTS(m.content)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                        >
                          <Volume2 size={13} />
                          {isPlayingAudio ? "Speaking..." : "Speak"}
                        </button>

                        <button
                          onClick={() => handleCopy(m.content, idx)}
                          className="text-slate-400 hover:text-slate-600 p-1 rounded-md transition-colors ml-auto"
                          title="Copy response"
                        >
                          {copiedIndex === idx ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                        </button>

                        <button
                          onClick={() => handleFeedback(idx, "up")}
                          className={`p-1 rounded-md transition-colors ${
                            feedbackGiven[idx] === "up" ? "text-emerald-600 bg-emerald-50" : "text-slate-400 hover:text-slate-600"
                          }`}
                          title="Helpful response"
                        >
                          <ThumbsUp size={13} />
                        </button>

                        <button
                          onClick={() => handleFeedback(idx, "down")}
                          className={`p-1 rounded-md transition-colors ${
                            feedbackGiven[idx] === "down" ? "text-rose-600 bg-rose-50" : "text-slate-400 hover:text-slate-600"
                          }`}
                          title="Needs improvement"
                        >
                          <ThumbsDown size={13} />
                        </button>
                      </div>

                      {/* PDF Source Citations */}
                      {m.sources && m.sources.length > 0 && (
                        <div className="mt-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                          <div className="font-semibold text-slate-800 flex items-center gap-1.5 mb-1.5">
                            <FileText size={13} className="text-blue-600" /> Grounded College Sources:
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {m.sources.map((src, sIdx) => (
                              <div
                                key={sIdx}
                                className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200 text-[11px]"
                              >
                                <span className="truncate font-medium text-slate-800">
                                  {src.documentName || src.name || "BMSCE Document"}
                                </span>
                                <span className="text-slate-500 ml-1 shrink-0 font-mono font-bold">
                                  Pg {src.pageNumber || src.page || 1}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                    <UserRound size={16} />
                  </div>
                )}
              </div>
            );
          })}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="flex gap-3 items-center text-slate-500 text-xs py-2">
              <div className="w-8 h-8 rounded-xl bg-[#002147] text-amber-300 flex items-center justify-center shrink-0">
                <Bot size={17} />
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 border border-slate-200">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:0.2s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:0.4s]" />
                <span className="text-[11px] font-medium text-slate-700">Cross-referencing BMSCE PDFs...</span>
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input Bar (ChatGPT Style Light Professional Dock) */}
        <div className="p-4 bg-white border-t border-slate-200">
          <div className="max-w-4xl mx-auto relative flex items-center rounded-2xl border border-slate-300 bg-white shadow-xs focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100 transition-all p-1.5">
            <button
              type="button"
              onClick={openVoiceAssistant}
              className="p-2.5 rounded-xl transition-all shrink-0 text-slate-500 hover:text-blue-700 hover:bg-blue-50"
              title="Open Voice Assistant Mode"
            >
              <Mic size={18} />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything about BMSCE: admissions, fees, hostel, faculty, courses..."
              className="flex-1 resize-none bg-transparent px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none max-h-32"
            />

            <button
              type="button"
              onClick={handleSend}
              disabled={!input.trim() || isTyping}
              className="p-2.5 rounded-xl bg-[#002147] hover:bg-[#001733] text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all shrink-0 shadow-xs"
              title="Send message"
            >
              <Send size={16} />
            </button>
          </div>
          <div className="text-center text-[10px] text-slate-400 mt-2">
            BMSCE AI Assistant provides verified answers grounded in institutional documents. Check official notices at bmsce.ac.in.
          </div>
        </div>
      </main>
    </div>
  );
}
