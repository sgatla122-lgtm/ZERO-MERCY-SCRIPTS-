import {
  Check,
  Copy,
  Globe,
  Menu,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { ZmLogo } from './ZmLogo';

interface AiCitation {
  title: string;
  url: string;
}

interface AiAttachment {
  name: string;
  mimeType: string;
  data: string;
}

interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: AiCitation[];
  attachmentNames?: string[];
  error?: boolean;
}

interface AiConversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: AiMessage[];
}

interface AiWorkspaceModalProps {
  isOpen: boolean;
  initialPrompt?: string;
  initialContext?: string;
  aiDisabled?: boolean;
  aiDisabledMessage?: string;
  ownerToken?: string | null;
  onClose: () => void;
}

const STORAGE_KEY = 'zm_ai_conversations_v1';

function loadConversations(): AiConversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function renderMessageBlocks(text: string, onCopy: (code: string, id: string) => void, copiedId: string | null) {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const inner = part.slice(3, -3);
      const newlineIdx = inner.indexOf('\n');
      const lang = newlineIdx >= 0 ? inner.slice(0, newlineIdx).trim() : '';
      const code = newlineIdx >= 0 ? inner.slice(newlineIdx + 1) : inner;
      const blockId = `code-${idx}-${code.length}`;
      return (
        <div key={blockId} className="my-3 overflow-hidden rounded-xl border border-purple-500/30 bg-[#06030D]">
          <div className="flex items-center justify-between border-b border-purple-500/20 bg-[#120A22] px-3 py-1.5 text-[11px] font-mono text-purple-300">
            <span>{lang || 'code'}</span>
            <button
              type="button"
              onClick={() => onCopy(code, blockId)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-purple-200 hover:bg-purple-800/40 cursor-pointer"
            >
              {copiedId === blockId ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copiedId === blockId ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="overflow-x-auto p-3 font-mono text-xs text-purple-100">
            <code>{code}</code>
          </pre>
        </div>
      );
    }
    return (
      <div key={`txt-${idx}`} className="whitespace-pre-wrap text-sm leading-relaxed">
        {part}
      </div>
    );
  });
}

export function AiWorkspaceModal({
  isOpen,
  initialPrompt,
  initialContext,
  aiDisabled = false,
  aiDisabledMessage,
  ownerToken = null,
  onClose,
}: AiWorkspaceModalProps) {
  const [conversations, setConversations] = useState<AiConversation[]>(() => loadConversations());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [historyQuery, setHistoryQuery] = useState('');
  const [input, setInput] = useState('');
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [attachments, setAttachments] = useState<AiAttachment[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [contextBanner, setContextBanner] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sentInitialRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations.slice(0, 25)));
    } catch {
      // ignore quota issues
    }
  }, [conversations]);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      window.speechSynthesis?.cancel();
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && initialContext) {
      setContextBanner(initialContext);
    } else if (!isOpen) {
      sentInitialRef.current = null;
      setContextBanner('');
    }
  }, [isOpen, initialContext]);

  const activeConv = conversations.find((c) => c.id === activeId) || null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.messages.length, streaming]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if ((!text && attachments.length === 0) || streaming) return;

    const currentAttachments = [...attachments];
    const currentContext = contextBanner;

    setInput('');
    setAttachments([]);

    let convId = activeId;
    const userMsg: AiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text || 'Analyze the attached file(s).',
      attachmentNames: currentAttachments.map((a) => a.name),
    };
    const asstId = `a-${Date.now() + 1}`;
    const placeholderMsg: AiMessage = { id: asstId, role: 'assistant', content: '' };

    let historyForApi: Array<{ role: string; content: string }> = [];

    if (!convId) {
      convId = `c-${Date.now()}`;
      const newConv: AiConversation = {
        id: convId,
        title: (text || currentAttachments[0]?.name || 'New Conversation').slice(0, 40),
        updatedAt: Date.now(),
        messages: [userMsg, placeholderMsg],
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveId(convId);
    } else {
      const existing = conversations.find((c) => c.id === convId);
      historyForApi = (existing?.messages || [])
        .filter((m) => !m.error && m.content)
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, updatedAt: Date.now(), messages: [...c.messages, userMsg, placeholderMsg] }
            : c
        )
      );
    }

    setStreaming(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ownerToken) {
        headers.Authorization = `Bearer ${ownerToken}`;
      }
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: text,
          useWebSearch,
          context: currentContext,
          history: historyForApi,
          attachments: currentAttachments,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `Request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = '';
      let accumulated = '';
      let citations: AiCitation[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            const payloadStr = line.slice(5).trim();
            if (!payloadStr) continue;
            try {
              const payload = JSON.parse(payloadStr) as {
                text?: string;
                citations?: AiCitation[];
                error?: string;
              };
              if (currentEvent === 'delta' && payload.text) {
                accumulated += payload.text;
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === convId
                      ? {
                          ...c,
                          messages: c.messages.map((m) =>
                            m.id === asstId ? { ...m, content: accumulated } : m
                          ),
                        }
                      : c
                  )
                );
              } else if (currentEvent === 'done' && Array.isArray(payload.citations)) {
                citations = payload.citations;
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === convId
                      ? {
                          ...c,
                          messages: c.messages.map((m) =>
                            m.id === asstId ? { ...m, content: accumulated, citations } : m
                          ),
                        }
                      : c
                  )
                );
              } else if (currentEvent === 'error') {
                throw new Error(payload.error || 'AI stream error');
              }
            } catch (innerErr) {
              if (currentEvent === 'error') throw innerErr;
            }
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI service.';
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === asstId ? { ...m, content: msg, error: true } : m
                ),
              }
            : c
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  useEffect(() => {
    if (isOpen && initialPrompt && sentInitialRef.current !== initialPrompt) {
      sentInitialRef.current = initialPrompt;
      setActiveId(null);
      void sendMessage(initialPrompt);
    }
  }, [isOpen, initialPrompt]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    files.forEach((file) => {
      if (file.size > 4 * 1024 * 1024) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachments((prev) =>
            [...prev, { name: file.name, mimeType: file.type || 'text/plain', data: reader.result as string }].slice(0, 3)
          );
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const toggleVoiceInput = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) return;
    setListening(true);
    const rec = new Rec();
    rec.lang = 'en-US';
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  };

  const toggleSpeak = (msg: AiMessage) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingMsgId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(msg.content.replace(/```[\s\S]*?```/g, 'Code block omitted.'));
    utter.onend = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msg.id);
    window.speechSynthesis.speak(utter);
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const filteredConversations = conversations.filter((c) =>
    c.title.toLowerCase().includes(historyQuery.trim().toLowerCase())
  );

  if (!isOpen) return null;

  if (aiDisabled && !ownerToken) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-[80] flex h-screen w-screen items-center justify-center bg-[#06030D] p-6 text-purple-50"
      >
        <div className="zm-3d-elevate w-full max-w-md rounded-3xl border border-rose-500/45 bg-[#16071A] p-8 text-center shadow-[0_24px_70px_-16px_rgba(225,29,72,0.45)]">
          <div className="mx-auto flex w-fit items-center justify-center">
            <ZmLogo variant="ai" className="h-16 w-16 drop-shadow-[0_0_24px_rgba(244,63,94,0.6)]" label="ZM AI logo" />
          </div>
          <p className="mt-4 font-mono text-[11px] font-bold tracking-[0.28em] text-rose-300 uppercase">
            Temporarily Offline
          </p>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-white">ZM AI Is Paused</h2>
          <p className="mt-2 text-sm text-purple-200/80">
            {aiDisabledMessage || 'ZM AI has been temporarily paused by the ZERO MERCY Owner.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-6 h-11 w-full rounded-xl bg-gradient-to-r from-purple-700 to-fuchsia-600 text-sm font-bold text-white cursor-pointer"
          >
            Back to Website
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ZM AI Chatbot"
      className="fixed inset-0 z-50 flex h-screen w-screen bg-[#06030D] text-purple-50"
    >
      {/* Collapsible Left Sidebar */}
      {sidebarOpen && (
        <aside className="flex w-72 shrink-0 flex-col border-r border-purple-500/20 bg-[#0B0517]">
          <div className="flex h-16 items-center justify-between border-b border-purple-500/20 px-4">
            <span className="inline-flex items-center gap-2 font-display text-sm font-bold tracking-wider text-purple-100">
              <ZmLogo variant="ai" className="h-7 w-7 drop-shadow-[0_0_12px_rgba(232,121,249,0.7)]" label="ZM AI logo" />
              <span>ZM AI</span>
            </span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Collapse sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-purple-300 hover:bg-purple-900/40 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2.5 p-3">
            <button
              type="button"
              onClick={() => {
                setActiveId(null);
                setContextBanner('');
              }}
              className="zm-bevel-btn flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 text-xs font-bold text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New Chat</span>
            </button>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-purple-400" />
              <input
                type="text"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Search history..."
                className="h-9 w-full rounded-xl border border-purple-500/20 bg-[#06030D] pr-3 pl-8 text-xs text-purple-100 focus:border-purple-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
            <p className="px-2 py-1 font-mono text-[10px] text-purple-300/60 uppercase">
              Recent ({filteredConversations.length})
            </p>
            {filteredConversations.map((c) => (
              <div
                key={c.id}
                className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-colors ${
                  activeId === c.id
                    ? 'bg-purple-700/35 text-white'
                    : 'text-purple-200/80 hover:bg-purple-900/35'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className="min-w-0 flex-1 truncate text-left cursor-pointer"
                >
                  {c.title}
                </button>
                <button
                  type="button"
                  aria-label="Delete conversation"
                  onClick={() => {
                    setConversations((prev) => prev.filter((item) => item.id !== c.id));
                    if (activeId === c.id) setActiveId(null);
                  }}
                  className="opacity-60 hover:text-rose-400 hover:opacity-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="border-t border-purple-500/20 p-3">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-full items-center justify-center rounded-xl border border-purple-500/30 text-xs font-semibold text-purple-200 hover:bg-purple-900/40 cursor-pointer"
            >
              Back to Website
            </button>
          </div>
        </aside>
      )}

      {/* Main Chat Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-3 border-b border-purple-500/20 bg-[#090414] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-purple-500/30 text-purple-200 hover:bg-purple-900/40 cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>
            )}
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-white">
                {activeConv ? activeConv.title : 'ZM AI'}
              </p>
              <p className="truncate font-mono text-[11px] text-purple-300/75">
                Streaming · Code, Math, Vision & Voice
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setUseWebSearch((v) => !v)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer ${
                useWebSearch
                  ? 'border-fuchsia-400 bg-fuchsia-600/30 text-fuchsia-100'
                  : 'border-purple-500/30 bg-[#120A22] text-purple-200'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Web Citations</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close ZM AI"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-400/45 bg-[#160B2B] px-3 text-xs font-bold text-purple-100 hover:bg-purple-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </header>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-3xl space-y-5">
            {contextBanner && (
              <div className="flex items-start justify-between gap-3 rounded-2xl border border-purple-500/30 bg-[#120A22] px-4 py-3 text-xs text-purple-200">
                <p className="line-clamp-2">Context attached: {contextBanner}</p>
                <button
                  type="button"
                  onClick={() => setContextBanner('')}
                  className="text-purple-400 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {!activeConv || activeConv.messages.length === 0 ? (
              <div className="py-12 text-center sm:py-16">
                <div className="flex justify-center">
                  <ZmLogo variant="ai" className="h-20 w-20 drop-shadow-[0_0_32px_rgba(232,121,249,0.65)] sm:h-24 sm:w-24" label="ZM AI logo" />
                </div>
                <h2 className="mt-4 font-condensed text-4xl font-extrabold text-white uppercase sm:text-5xl">
                  How can ZM AI help?
                </h2>
                <p className="mx-auto mt-2 max-w-xl text-sm text-purple-200/75">
                  Ask anything — step-by-step math, general knowledge, coding, website guidelines, casual talk, Infinite Yield commands, or upload files & images.
                </p>
                <div className="mx-auto mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
                  {[
                    'Who is the owner of ZERO MERCY?',
                    'Solve step-by-step: 3x + 12 = 45',
                    'Explain Infinite Yield powers (;noclip, ;fly, ;fling, ;walkfling)',
                    'Share general safety guidelines for scripts',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => void sendMessage(sample)}
                      className="rounded-xl border border-purple-500/35 bg-[#120A22] px-3.5 py-2 text-xs font-medium text-purple-100 transition-colors hover:border-fuchsia-400 hover:bg-purple-900/50 cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeConv.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <ZmLogo
                      variant="ai"
                      className="mt-0.5 h-8 w-8 drop-shadow-[0_0_12px_rgba(232,121,249,0.65)]"
                      label="ZM AI avatar"
                    />
                  )}

                  <div className={`flex min-w-0 flex-col ${msg.role === 'user' ? 'max-w-[82%] items-end' : 'max-w-[88%] flex-1 items-start'}`}>
                    <div
                      className={`rounded-2xl px-4 py-3 ${
                        msg.role === 'user'
                          ? 'rounded-tr-sm bg-[#251346] text-white border border-purple-400/30'
                          : msg.error
                          ? 'border border-rose-500/40 bg-rose-950/40 text-rose-200'
                          : 'w-full bg-transparent px-1 py-0.5 text-purple-50'
                      }`}
                    >
                      {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                        <p className="mb-1.5 font-mono text-[10px] text-purple-200/80">
                          Attached: {msg.attachmentNames.join(', ')}
                        </p>
                      )}
                      {msg.content ? (
                        renderMessageBlocks(msg.content, handleCopy, copiedId)
                      ) : streaming ? (
                        <span className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-purple-300">
                          <span className="h-2 w-2 animate-pulse rounded-full bg-fuchsia-400" />
                          <span>ZM AI is replying...</span>
                        </span>
                      ) : (
                        ''
                      )}
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-purple-500/20 pt-2">
                          {msg.citations.map((cit) => (
                            <a
                              key={cit.url}
                              href={cit.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-[220px] items-center gap-1 truncate rounded-lg border border-purple-400/35 bg-[#0F0720] px-2 py-1 text-[10px] text-purple-200 hover:border-purple-300"
                            >
                              <Globe className="h-2.5 w-2.5 shrink-0" />
                              <span className="truncate">{cit.title}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>

                    {msg.role === 'assistant' && msg.content && !msg.error && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-purple-300/75">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.content, msg.id)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 hover:bg-purple-900/40 hover:text-white cursor-pointer"
                        >
                          {copiedId === msg.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSpeak(msg)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 hover:bg-purple-900/40 hover:text-white cursor-pointer"
                        >
                          {speakingMsgId === msg.id ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                          <span>{speakingMsgId === msg.id ? 'Stop' : 'Speak'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Bottom Input Dock */}
        <div className="border-t border-purple-500/20 bg-[#090414] p-4">
          <div className="mx-auto max-w-3xl">
            {attachments.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {attachments.map((att, i) => (
                  <span
                    key={`${att.name}-${i}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/35 bg-[#120A22] px-2.5 py-1 text-[11px] text-purple-200"
                  >
                    <span className="max-w-[160px] truncate">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                      className="text-purple-400 hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="flex items-center gap-2 rounded-2xl border border-purple-500/35 bg-[#120A22] p-2"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.lua,.txt,.json,.md,.pdf"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                aria-label="Attach file or image"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-purple-300 hover:bg-purple-900/40 cursor-pointer"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Voice input"
                onClick={toggleVoiceInput}
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl cursor-pointer ${
                  listening
                    ? 'bg-rose-600/30 text-rose-300'
                    : 'text-purple-300 hover:bg-purple-900/40'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask ZM AI anything..."
                className="h-10 min-w-0 flex-1 bg-transparent px-2 text-sm text-white placeholder:text-purple-300/50 focus:outline-none"
              />
              <button
                type="submit"
                disabled={streaming}
                className="zm-bevel-btn inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-700 to-fuchsia-600 px-4 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{streaming ? 'Streaming...' : 'Send'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
