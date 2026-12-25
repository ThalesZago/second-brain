"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Brain, Command, Loader2 } from "lucide-react";
import { searchMemories, ApiSearchResult, ApiError } from "@/lib/api";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ApiSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resetting search state as the input clears
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const timeout = setTimeout(async () => {
      try {
        const { results: r } = await searchMemories(q);
        setResults(r);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Não foi possível buscar.");
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => clearTimeout(timeout);
  }, [query]);

  return (
    <div className="page-shell" style={{ borderLeft: "1px solid var(--b0)" }}>
      <header
        className="page-header"
        style={{ borderBottom: "1px solid var(--b0)", background: "rgba(16,16,30,0.75)", backdropFilter: "blur(20px)" }}
      >
        <div className="page-header-inner">
          <Search size={15} style={{ color: "#a78bfa" }} />
          <span className="page-title" style={{ color: "var(--fg)" }}>Buscar memórias</span>
        </div>
      </header>

      <div className="scroll-panel">
        <div className="page-container">
          {/* input */}
          <motion.div
            animate={{
              boxShadow: query
                ? "0 0 0 1.5px rgba(147,112,255,0.5), 0 8px 28px rgba(147,112,255,0.12)"
                : "0 0 0 1px rgba(255,255,255,0.07)",
            }}
            className="search-input-bar"
            style={{ background: "var(--s1)" }}
          >
            <Search size={14} style={{ color: "var(--fg3)", flexShrink: 0 }} />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Busca semântica + palavra-chave..."
              className="search-input"
              style={{ color: "var(--fg)", caretColor: "var(--p)" }}
              autoFocus
            />
            <div
              className="search-kbd"
              style={{ background: "var(--s2)", color: "var(--fg3)" }}
            >
              <Command size={9} />K
            </div>
          </motion.div>

          {/* results */}
          <AnimatePresence mode="wait">
            {loading ? (
              <motion.p key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="search-empty" style={{ color: "var(--fg3)" }}>
                <Loader2 size={14} className="login-spinner" style={{ display: "inline-block", verticalAlign: "-2px", marginRight: 6 }} />
                Buscando...
              </motion.p>
            ) : error ? (
              <motion.p key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="search-empty" style={{ color: "#f87171" }}>
                {error}
              </motion.p>
            ) : results.length > 0 ? (
              <motion.div key="results" className="search-results">
                {results.map((m, i) => (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    whileHover={{ scale: 1.01, borderColor: "rgba(147,112,255,0.3)" }}
                    className="search-result-card"
                    style={{ background: "var(--s1)", border: "1px solid var(--b0)" }}
                  >
                    <div className="search-result-top">
                      <Brain size={12} style={{ color: "#a78bfa", flexShrink: 0 }} />
                      <span className="search-result-title" style={{ color: "var(--fg)" }}>
                        {Math.round(m.similarity * 100)}% relevante
                      </span>
                    </div>
                    <p className="search-result-desc" style={{ color: "var(--fg2)" }}>{m.content}</p>
                  </motion.div>
                ))}
              </motion.div>
            ) : query.trim() ? (
              <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="search-empty" style={{ color: "var(--fg3)" }}>
                Não encontrei essa informação.
              </motion.p>
            ) : (
              <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="search-empty" style={{ color: "var(--fg3)" }}>
                Digite algo para buscar nas memórias.
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

