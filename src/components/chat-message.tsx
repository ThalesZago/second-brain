"use client";

import { motion } from "framer-motion";
import { Message } from "@/lib/mock-data";
import { AttachmentCard } from "@/components/attachment-card";
import { Brain, Sparkles } from "lucide-react";

function TypingBubble() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="typing-bubble-row"
    >
      <AiAvatar />
      <div
        className="typing-bubble"
        style={{
          background: "var(--s1)",
          border: "1px solid var(--b0)",
          borderBottomLeftRadius: 4,
        }}
      >
        <span className="tdot typing-dot" style={{ background: "var(--fg3)" }} />
        <span className="tdot typing-dot" style={{ background: "var(--fg3)" }} />
        <span className="tdot typing-dot" style={{ background: "var(--fg3)" }} />
      </div>
    </motion.div>
  );
}

function AiAvatar() {
  return (
    <div
      className="msg-avatar"
      style={{
        background: "linear-gradient(135deg,rgba(147,112,255,0.25),rgba(99,102,241,0.25))",
        border: "1px solid rgba(147,112,255,0.3)",
      }}
    >
      <Brain size={13} style={{ color: "#c4b5fd" }} />
    </div>
  );
}

function UserAvatar() {
  return (
    <div
      className="msg-avatar msg-avatar--user"
      style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}
    >
      T
    </div>
  );
}

export function ChatMessage({ message }: { message: Message }) {
  if (message.isTyping) return <TypingBubble />;

  const isUser = message.role === "user";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", bounce: 0.18, duration: 0.45 }}
      className={`msg-row ${isUser ? "msg-row--user" : ""}`}
    >
      {isUser ? <UserAvatar /> : <AiAvatar />}

      {/* column: bubble + chips + time */}
      <div
        className={`msg-col ${isUser ? "msg-col--user" : "msg-col--assistant"}`}
        style={{ maxWidth: "min(85%, 520px)" }}
      >
        {/* bubble */}
        <div
          className="msg-bubble"
          style={{
            wordBreak: "break-word",
            overflowWrap: "anywhere",
            padding: "10px 16px",
            ...(isUser
              ? {
                  background: "linear-gradient(135deg,#8b5cf6,#6366f1)",
                  color: "#fff",
                  borderRadius: "18px 18px 4px 18px",
                  boxShadow: "0 4px 20px rgba(139,92,246,0.28)",
                }
              : {
                  background: "var(--s1)",
                  border: "1px solid var(--b0)",
                  color: "var(--fg)",
                  borderRadius: "18px 18px 18px 4px",
                }),
          }}
          dangerouslySetInnerHTML={{
            __html: message.content
              .replace(/\*\*(.*?)\*\*/g, '<strong style="font-weight:600;opacity:0.95">$1</strong>')
              .replace(/\n/g, "<br/>"),
          }}
        />

        {/* files: what the user sent, or what the assistant is handing back */}
        {message.attachments && message.attachments.length > 0 && (
          <div className="attachment-list">
            {message.attachments.map((a) => (
              <AttachmentCard key={a.id} attachment={a} />
            ))}
          </div>
        )}

        {/* memory chips */}
        {message.memories && message.memories.length > 0 && (
          <div className="msg-chips">
            {message.memories.map((m, i) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.12 + i * 0.06 }}
                className="msg-chip"
                style={{
                  background: "rgba(147,112,255,0.1)",
                  border: "1px solid rgba(147,112,255,0.22)",
                  color: "#c4b5fd",
                }}
              >
                <Sparkles size={9} style={{ color: "#a78bfa", flexShrink: 0 }} />
                <span style={{ whiteSpace: "nowrap" }}>{m.title}</span>
                <span style={{ color: "var(--fg3)", whiteSpace: "nowrap" }}>· {m.date}</span>
              </motion.div>
            ))}
          </div>
        )}

        <span className="msg-time" style={{ color: "var(--fg3)" }} suppressHydrationWarning>
          {message.timestamp.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>
    </motion.div>
  );
}

