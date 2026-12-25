"use client";

import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUp, Paperclip, ImageIcon, X, FileText, Mic, Square } from "lucide-react";

export function ChatInput({
  onSend,
  disabled,
  onMicToggle,
  listening,
  micSupported,
}: {
  onSend: (text: string, file?: File) => void;
  disabled?: boolean;
  onMicToggle?: () => void;
  listening?: boolean;
  micSupported?: boolean;
}) {
  const [value, setValue] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);

  /* a file on its own is worth sending — the caption is optional */
  const canSend = (value.trim().length > 0 || !!file) && !disabled;

  const send = () => {
    if (!canSend) return;
    onSend(value.trim(), file ?? undefined);
    setValue("");
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
    if (imageRef.current) imageRef.current.value = "";
    ref.current?.focus();
  };

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0];
    if (chosen) setFile(chosen);
  };


  return (
    <div>
      <input ref={fileRef} type="file" onChange={pick} hidden />
      <input ref={imageRef} type="file" accept="image/*" onChange={pick} hidden />

      {/* pending upload, shown until it's sent */}
      <AnimatePresence>
        {file && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="pending-file"
            style={{ background: "var(--s1)", border: "1px solid var(--b0)" }}
          >
            <FileText size={13} style={{ color: "#c4b5fd", flexShrink: 0 }} />
            <span className="pending-file-name" style={{ color: "var(--fg2)" }}>{file.name}</span>
            <button
              onClick={() => setFile(null)}
              title="Remover"
              className="pending-file-remove"
              style={{ color: "var(--fg3)" }}
            >
              <X size={12} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        animate={{
          boxShadow: focused
            ? "0 0 0 1.5px rgba(147,112,255,0.55), 0 8px 32px rgba(147,112,255,0.14)"
            : "0 0 0 1px rgba(255,255,255,0.07)",
        }}
        transition={{ duration: 0.2 }}
        className="chat-input-bar"
        style={{ background: "var(--s1)", backdropFilter: "blur(20px)" }}
      >
        {/* tools */}
        <div className="chat-input-tools">
          <motion.button
            title="Arquivo"
            onClick={() => fileRef.current?.click()}
            disabled={disabled}
            whileHover={{ scale: 1.18 }}
            whileTap={{ scale: 0.88 }}
            className="chat-input-tool-btn"
            style={{ color: "var(--fg3)", cursor: disabled ? "default" : "pointer" }}
          >
            <Paperclip size={14} />
          </motion.button>
          <motion.button
            title="Imagem"
            onClick={() => imageRef.current?.click()}
            disabled={disabled}
            whileHover={{ scale: 1.18 }}
            whileTap={{ scale: 0.88 }}
            className="chat-input-tool-btn"
            style={{ color: "var(--fg3)", cursor: disabled ? "default" : "pointer" }}
          >
            <ImageIcon size={14} />
          </motion.button>
          {/* Always rendered: a mic that disappears on unsupported browsers is
              indistinguishable from a missing feature. If voice can't run,
              clicking it explains why. */}
          <motion.button
            title={listening ? "Parar de ouvir" : micSupported ? "Falar" : "Voz indisponível neste navegador"}
            onClick={onMicToggle}
            disabled={disabled && !listening}
            whileHover={{ scale: 1.18 }}
            whileTap={{ scale: 0.88 }}
            animate={listening ? { scale: [1, 1.15, 1] } : { scale: 1 }}
            transition={listening ? { repeat: Infinity, duration: 1.3 } : { duration: 0.2 }}
            className="chat-input-tool-btn chat-input-tool-btn--mic"
            style={{
              color: listening ? "#f87171" : micSupported ? "#c4b5fd" : "var(--fg3)",
              cursor: "pointer",
            }}
          >
            {listening ? <Square size={13} /> : <Mic size={15} />}
          </motion.button>
        </div>

        {/* textarea */}
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={file ? "Descreva o arquivo (opcional)…" : "Mande qualquer coisa. Quando precisar, pergunte."}
          disabled={disabled}
          className="chat-textarea"
          style={{ color: "var(--fg)", caretColor: "var(--p)" }}
        />

        {/* send */}
        <AnimatePresence mode="wait">
          <motion.button
            key={canSend ? "active" : "idle"}
            onClick={send}
            disabled={!canSend}
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: canSend ? 1 : 0.35 }}
            exit={{ scale: 0.7, opacity: 0 }}
            whileHover={canSend ? { scale: 1.1 } : {}}
            whileTap={canSend ? { scale: 0.9 } : {}}
            transition={{ type: "spring", bounce: 0.5, duration: 0.3 }}
            className="chat-send-btn"
            style={{
              background: canSend ? "linear-gradient(135deg,#9370ff,#6366f1)" : "var(--s2)",
              boxShadow: canSend ? "0 4px 16px rgba(147,112,255,0.38)" : "none",
              cursor: canSend ? "pointer" : "default",
            }}
          >
            <ArrowUp size={14} className="chat-send-icon" />
          </motion.button>
        </AnimatePresence>
      </motion.div>
      <p className="chat-input-hint" style={{ color: "var(--fg3)" }}>
        {listening
          ? "Ouvindo… clique no quadrado para parar"
          : "Enter para enviar · Shift+Enter para nova linha · 🎤 para falar"}
      </p>
    </div>
  );
}

