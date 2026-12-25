"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChatMessage } from "@/components/chat-message";
import { ChatInput } from "@/components/chat-input";
import { Message, MemoryRef, AttachmentRef } from "@/lib/mock-data";
import {
  sendChatMessage, uploadMemoryFile, getMemories, getVoiceStatus, sendVoiceTurn,
  ApiError, ApiAttachment, ChatRelatedMemory,
} from "@/lib/api";
import { listenOnce, speak, stopSpeaking, speechInputSupported } from "@/lib/voice";
import { categoryToType, truncateTitle } from "@/lib/memory-format";
import { Brain, Sparkles, ChevronDown, Zap } from "lucide-react";

/* ── empty state ─── */
const suggestions = [
  "Qual é o meu café preferido?",
  "Que viagem estou planejando?",
  "Qual livro devo ler?",
  "Quem é minha médica?",
];

function EmptyState({ onSuggestion }: { onSuggestion: (s: string) => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="empty-state"
    >
      {/* floating icon */}
      <div className="empty-icon-wrap">
        <motion.div
          animate={{ y: [0, -8, 0] }}
          transition={{ repeat: Infinity, duration: 4.5, ease: "easeInOut" }}
          className="empty-icon"
          style={{
            background: "linear-gradient(135deg,rgba(147,112,255,0.18),rgba(99,102,241,0.15))",
            border: "1px solid rgba(147,112,255,0.28)",
            boxShadow: "0 0 60px rgba(147,112,255,0.18)",
          }}
        >
          <Brain size={32} style={{ color: "#c4b5fd" }} />
        </motion.div>
        {/* orbiting dot */}
        <motion.div
          className="empty-orbit"
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 7, ease: "linear" }}
          style={{ transformOrigin: "50% 50%" }}
        >
          <div
            className="empty-orbit-dot"
            style={{
              top: -5, left: "50%", marginLeft: -5,
              background: "var(--p)",
              boxShadow: "0 0 10px var(--p)",
            }}
          />
        </motion.div>
      </div>

      {/* headline */}
      <div className="empty-headline">
        <h2 className="empty-title gradient-text">
          Mande qualquer coisa.
        </h2>
        <p className="empty-subtitle" style={{ color: "var(--fg2)" }}>
          Quando precisar, pergunte. Seu cérebro digital está pronto.
        </p>
      </div>

      {/* suggestion pills */}
      <div className="empty-suggestions">
        {suggestions.map((s, i) => (
          <motion.button
            key={s}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 + i * 0.08 }}
            whileHover={{ scale: 1.04, borderColor: "rgba(147,112,255,0.45)" }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onSuggestion(s)}
            className="empty-suggestion-btn"
            style={{
              background: "var(--s1)",
              border: "1px solid var(--b0)",
              color: "var(--fg2)",
            }}
          >
            {s}
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}

/* ── page ─── */
export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [typing, setTyping] = useState(false);
  const [showDown, setShowDown] = useState(false);
  const [memoryCount, setMemoryCount] = useState(0);
  const [listening, setListening] = useState(false);
  const [micSupported, setMicSupported] = useState(false);
  const scrollEl = useRef<HTMLDivElement>(null);
  const bottomEl = useRef<HTMLDivElement>(null);
  const stopListenRef = useRef<(() => void) | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  /* Whether the server can run the ElevenLabs pipeline. Decided once, so a
     spoken turn never has to discover it mid-conversation. */
  const serverVoiceRef = useRef(false);

  const scrollToBottom = (b: ScrollBehavior = "smooth") =>
    bottomEl.current?.scrollIntoView({ behavior: b });

  useEffect(() => { scrollToBottom(); }, [messages, typing]);

  useEffect(() => {
    getMemories(200).then(({ results }) => setMemoryCount(results.length)).catch(() => {});
  }, []);

  /* Decide once how voice will work: the ElevenLabs pipeline if the server can
     do it, otherwise the browser's own engine. The mic is only offered if at
     least one of the two is actually usable. */
  useEffect(() => {
    let cancelled = false;
    getVoiceStatus()
      .then((s) => {
        if (cancelled) return;
        serverVoiceRef.current = s.available;
        setMicSupported(s.available || speechInputSupported());
      })
      .catch(() => {
        if (!cancelled) setMicSupported(speechInputSupported());
      });
    return () => { cancelled = true; };
  }, []);

  // never leave the mic or a spoken reply running after the page goes away
  useEffect(() => () => {
    stopListenRef.current?.();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    stopSpeaking();
  }, []);

  const onScroll = () => {
    const el = scrollEl.current;
    if (!el) return;
    setShowDown(el.scrollHeight - el.scrollTop - el.clientHeight > 100);
  };

  const toRef = (a: ApiAttachment): AttachmentRef => ({
    id: a.id,
    filename: a.filename,
    contentType: a.content_type,
    sizeBytes: a.size_bytes,
  });

  /* Renders a chat reply into the transcript. `spoken` makes the assistant read
     it back, which is what turns a typed exchange into a spoken one. */
  const appendReply = (
    res: { reply: string; related_memories: ChatRelatedMemory[]; attachments?: ApiAttachment[]; memory_created: unknown },
    spoken: boolean,
  ) => {
    const memories: MemoryRef[] = res.related_memories.slice(0, 3).map((m) => ({
      id: m.id,
      title: truncateTitle(m.content, 30),
      type: categoryToType(m.category),
      date: m.created_at ? new Date(m.created_at).toLocaleDateString("pt-BR") : "",
    }));
    /* de-duplicated: the same file can ride on several related memories */
    const attachments = [...new Map((res.attachments ?? []).map((a) => [a.id, a])).values()]
      .slice(0, 3)
      .map(toRef);
    setMessages(p => [...p, {
      id: crypto.randomUUID(),
      role: "assistant",
      content: res.reply,
      timestamp: new Date(),
      memories,
      attachments,
    }]);
    if (res.memory_created) setMemoryCount((c) => c + 1);
    if (spoken) speak(res.reply);
  };

  const send = async (text: string, file?: File, spoken = false) => {
    setMessages(p => [...p, {
      id: crypto.randomUUID(),
      role: "user",
      content: text || (file ? `Enviei **${file.name}**` : ""),
      timestamp: new Date(),
    }]);
    setTyping(true);
    try {
      /* An upload takes its own path: the file is stored and indexed as a
         memory, so it can be asked for later by name or description. */
      if (file) {
        const saved = await uploadMemoryFile(file, text || undefined);
        setMemoryCount((c) => c + 1);
        setMessages(p => [...p, {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `Guardei **${saved.attachment.filename}**. É só pedir quando precisar.`,
          timestamp: new Date(),
          attachments: [toRef(saved.attachment)],
        }]);
        return;
      }

      appendReply(await sendChatMessage(text), spoken);
    } catch (err) {
      setMessages(p => [...p, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: err instanceof ApiError ? err.message : "Não foi possível falar com o servidor agora.",
        timestamp: new Date(),
      }]);
    } finally {
      setTyping(false);
    }
  };

  const sayError = (text: string) =>
    setMessages(p => [...p, { id: crypto.randomUUID(), role: "assistant", content: text, timestamp: new Date() }]);

  /* One spoken turn through the server: record, send the audio, then play the
     answer ElevenLabs generated. Used only when /voice/status says it works. */
  const recordServerTurn = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      sayError("Não consegui acessar o microfone.");
      return;
    }
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream);
    recorderRef.current = recorder;
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      recorderRef.current = null;
      setListening(false);
      const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
      if (!blob.size) return;

      setTyping(true);
      try {
        const res = await sendVoiceTurn(blob);
        setMessages(p => [...p, {
          id: crypto.randomUUID(), role: "user", content: res.transcript, timestamp: new Date(),
        }]);
        appendReply(res, false);
        if (res.audio_base64) {
          const audio = new Audio(`data:audio/mpeg;base64,${res.audio_base64}`);
          audio.play().catch(() => {});
        } else {
          // the answer still arrived; only the spoken version failed
          speak(res.reply);
        }
      } catch (err) {
        sayError(err instanceof ApiError ? err.message : "Falha ao processar o áudio.");
      } finally {
        setTyping(false);
      }
    };
    recorder.start();
    setListening(true);
  };

  const handleMicToggle = () => {
    stopSpeaking();

    if (!listening && !micSupported) {
      sayError(
        "Este navegador não suporta reconhecimento de voz. Use o Chrome ou o Edge — " +
        "ou habilite as permissões 'speech_to_text' e 'text_to_speech' na chave da ElevenLabs " +
        "para usar a voz pelo servidor em qualquer navegador."
      );
      return;
    }

    if (listening) {
      stopListenRef.current?.();
      stopListenRef.current = null;
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      else setListening(false);
      return;
    }

    if (serverVoiceRef.current) {
      recordServerTurn();
      return;
    }

    /* Browser fallback: it transcribes locally, so the existing text pipeline
       answers and the reply is read back with the browser's own voice. */
    setListening(true);
    stopListenRef.current = listenOnce({
      onResult: (transcript) => send(transcript, undefined, true),
      onError: (message) => sayError(message),
      onEnd: () => { setListening(false); stopListenRef.current = null; },
    });
  };

  return (
    <div className="chat-page" style={{ borderLeft: "1px solid var(--b0)" }}>

      {/* ── header ── full-width bg, centered content ── */}
      <header
        className="page-header"
        style={{ borderBottom: "1px solid var(--b0)", background: "rgba(16,16,30,0.75)", backdropFilter: "blur(20px)", zIndex: 10 }}
      >
        <div className="page-header-inner page-header-inner--between">
          <div className="chat-header-brand">
            <Sparkles size={14} style={{ color: "#a78bfa" }} />
            <span className="page-title" style={{ color: "var(--fg)" }}>Second Brain</span>
            <span className="page-subtitle" style={{ color: "var(--fg3)" }}>/ chat</span>
          </div>
          <div
            className="chat-stats"
            style={{ background: "var(--s1)", border: "1px solid var(--b0)" }}
          >
            <span className="chat-stats-mem" style={{ color: "var(--fg2)" }}>
              <Brain size={11} style={{ color: "var(--p)" }} />
              <strong style={{ color: "var(--fg)", fontWeight: 600 }}>{memoryCount}</strong>
              <span className="chat-stats-mem-label"> memórias</span>
            </span>
            <div className="chat-stats-divider" style={{ background:"var(--b0)" }} />
            <span className="chat-stats-status" style={{ color: "var(--green)" }}>
              <span className="pulse-dot" style={{ background: "var(--green)" }} />
              busca híbrida
            </span>
          </div>
        </div>
      </header>

      {/* ── messages ── */}
      <div
        ref={scrollEl}
        onScroll={onScroll}
        className="scroll-panel"
      >
        {messages.length === 0 ? (
          <EmptyState onSuggestion={send} />
        ) : (
          <div className="chat-messages-inner">
            <AnimatePresence initial={false}>
              {messages.map((m) => <ChatMessage key={m.id} message={m} />)}
              {typing && (
                <ChatMessage
                  key="typing"
                  message={{ id:"typing", role:"assistant", content:"", timestamp:new Date(), isTyping:true }}
                />
              )}
            </AnimatePresence>
            <div ref={bottomEl} />
          </div>
        )}
      </div>

      {/* scroll-to-bottom fab */}
      <AnimatePresence>
        {showDown && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 8 }}
            onClick={() => scrollToBottom()}
            className="scroll-fab"
            style={{ background: "var(--s2)", border: "1px solid var(--b1)", boxShadow: "0 4px 16px rgba(0,0,0,0.4)" }}
          >
            <ChevronDown size={14} style={{ color: "var(--fg2)" }} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* ── input ── full-width bg, centered content ── */}
      <div
        className="chat-footer"
        style={{ borderTop: "1px solid var(--b0)", background: "rgba(16,16,30,0.6)", backdropFilter: "blur(20px)", zIndex: 10 }}
      >
        <div className="chat-footer-inner">
          <ChatInput
            onSend={send}
            disabled={typing}
            onMicToggle={handleMicToggle}
            listening={listening}
            micSupported={micSupported}
          />
        </div>
      </div>
    </div>
  );
}

