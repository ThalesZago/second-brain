"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Brain, Sparkles, Loader2 } from "lucide-react";
import { login, ApiError } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      router.replace("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível entrar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="login-card"
        style={{ background: "var(--s1)", border: "1px solid var(--b0)" }}
      >
        <div
          className="login-logo"
          style={{ background: "linear-gradient(135deg,#9370ff,#6366f1)" }}
        >
          <Brain size={22} color="#fff" />
        </div>

        <div className="login-heading">
          <h1 className="login-title gradient-text">
            <Sparkles size={14} style={{ color: "#a78bfa" }} /> Second Brain
          </h1>
          <p className="login-subtitle" style={{ color: "var(--fg2)" }}>
            Entre para acessar sua memória digital.
          </p>
        </div>

        <form onSubmit={submit} className="login-form">
          <label className="login-field">
            <span className="login-label" style={{ color: "var(--fg2)" }}>Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="login-input"
              style={{ background: "var(--s0)", border: "1px solid var(--b0)", color: "var(--fg)" }}
              placeholder="voce@email.com"
            />
          </label>

          <label className="login-field">
            <span className="login-label" style={{ color: "var(--fg2)" }}>Senha</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="login-input"
              style={{ background: "var(--s0)", border: "1px solid var(--b0)", color: "var(--fg)" }}
              placeholder="••••••••"
            />
          </label>

          {error && (
            <p className="login-error" style={{ color: "#f87171" }}>{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="login-submit-btn"
            style={{
              background: "linear-gradient(135deg,#9370ff,#6366f1)",
              opacity: loading ? 0.7 : 1,
              cursor: loading ? "default" : "pointer",
            }}
          >
            {loading ? <Loader2 size={14} className="login-spinner" /> : "Entrar"}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
