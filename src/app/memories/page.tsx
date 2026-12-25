"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, X, Calendar, Star, Plus, Loader2 } from "lucide-react";
import { Memory } from "@/lib/mock-data";
import { getMemories, createMemory, getMemoryRelations, ApiMemory, ApiError, RelationEdge } from "@/lib/api";
import { categoryToType, truncateTitle } from "@/lib/memory-format";
import { MemoryBrain } from "@/components/memory-brain";

function toUiMemory(m: ApiMemory): Memory {
  return { id: m.id, type: categoryToType(m.category), title: truncateTitle(m.content), content: m.content, date: m.created_at, importance: 3 };
}

const TYPE_COLOR: Record<string, string> = {
  fact:       "#60a5fa",
  event:      "#c084fc",
  preference: "#fb923c",
  contact:    "#34d399",
  note:       "#fbbf24",
};

const TYPE_LABEL: Record<string, string> = {
  fact: "Fato", event: "Evento", preference: "Preferência", contact: "Contato", note: "Nota",
};

/* ── detail panel ─────────────────────────────────────── */
function DetailPanel({ memory, onClose, inline }: { memory: Memory; onClose: () => void; inline?: boolean }) {
  const color = TYPE_COLOR[memory.type] ?? "#a78bfa";
  return (
    <motion.div
      initial={{ opacity: 0, x: 24, scale: 0.97 }}
      animate={{ opacity: 1, x: 0,  scale: 1     }}
      exit ={{ opacity: 0, x: 24,  scale: 0.97  }}
      transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
      className={`detail-panel ${inline ? "detail-panel--inline" : "detail-panel--floating"}`}
      style={{
        background: "rgba(20,18,38,0.92)",
        border: `1px solid ${color}44`,
        backdropFilter: "blur(24px)",
        boxShadow: `0 16px 48px rgba(0,0,0,0.5), 0 0 0 1px ${color}22`,
      }}
    >
      <div className="detail-top">
        <span
          className="badge"
          style={{ background: `${color}18`, color }}
        >
          {TYPE_LABEL[memory.type]}
        </span>
        <button onClick={onClose} className="detail-close-btn" style={{ color: "var(--fg3)" }}>
          <X size={14} />
        </button>
      </div>
      <h3 className="detail-title" style={{ color: "var(--fg)" }}>
        {memory.title}
      </h3>
      <p className="detail-desc" style={{ color: "var(--fg2)" }}>
        {memory.content}
      </p>
      <div className="detail-footer">
        <span className="detail-meta-date" style={{ color: "var(--fg3)" }}>
          <Calendar size={9} />
          {new Date(memory.date).toLocaleDateString("pt-BR", { day:"2-digit", month:"short", year:"numeric" })}
        </span>
        <span className="detail-meta-stars">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} size={9} style={{ color: i < memory.importance ? "#fbbf24" : "var(--fg3)", fill: i < memory.importance ? "#fbbf24" : "transparent" }} />
          ))}
        </span>
      </div>
    </motion.div>
  );
}

/* ── mobile card list ─────────────────────────────────── */
function MobileCardList({ memories, onSelect }: { memories: Memory[]; onSelect: (m: Memory) => void }) {
  return (
    <div className="memory-card-list">
        {memories.map((m, i) => {
          const color = TYPE_COLOR[m.type] ?? "#a78bfa";
          return (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onSelect(m)}
              className="memory-card"
              style={{ background: "var(--s1)", border: "1px solid var(--b0)" }}
            >
              <div className="memory-card-top">
                <span className="memory-card-title" style={{ color: "var(--fg)" }}>{m.title}</span>
                <span
                  className="badge badge--shrink"
                  style={{ background: `${color}18`, color }}
                >
                  {TYPE_LABEL[m.type]}
                </span>
              </div>
              <p className="memory-card-desc" style={{ color: "var(--fg2)" }}>{m.content}</p>
              <div className="memory-card-bottom">
                <span className="memory-meta-date" style={{ color: "var(--fg3)" }}>
                  <Calendar size={9} />
                  {new Date(m.date).toLocaleDateString("pt-BR", { day:"2-digit", month:"short", year:"numeric" })}
                </span>
                <span className="memory-meta-stars">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star key={idx} size={9} style={{ color: idx < m.importance ? "#fbbf24" : "var(--fg3)", fill: idx < m.importance ? "#fbbf24" : "transparent" }} />
                  ))}
                </span>
              </div>
            </motion.div>
          );
        })}
    </div>
  );
}

/* ── add memory form ──────────────────────────────────── */
function AddMemoryForm({ onAdd }: { onAdd: (content: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await onAdd(content.trim());
      setContent("");
      setOpen(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="memory-add-btn" style={{ background: "var(--s1)", border: "1px solid var(--b0)", color: "var(--fg2)" }}>
        <Plus size={14} /> Nova memória
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="memory-add-form" style={{ background: "var(--s1)", border: "1px solid var(--b0)" }}>
      <textarea
        autoFocus
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="O que você quer lembrar?"
        className="memory-add-textarea"
        style={{ color: "var(--fg)" }}
      />
      {error && <p className="login-error" style={{ color: "#f87171" }}>{error}</p>}
      <div className="memory-add-actions">
        <button type="button" onClick={() => setOpen(false)} className="memory-add-cancel" style={{ color: "var(--fg3)" }}>
          Cancelar
        </button>
        <button type="submit" disabled={saving || !content.trim()} className="memory-add-submit" style={{ background: "linear-gradient(135deg,#9370ff,#6366f1)" }}>
          {saving ? <Loader2 size={13} className="login-spinner" /> : "Salvar"}
        </button>
      </div>
    </form>
  );
}

/* ── page ─────────────────────────────────────────────── */
export default function MemoriesPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Memory | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [relations, setRelations] = useState<RelationEdge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMemories = async () => {
    setLoading(true);
    setError(null);
    try {
      const [{ results }, { edges }] = await Promise.all([getMemories(), getMemoryRelations()]);
      setMemories(results.map(toUiMemory));
      setRelations(edges);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar as memórias.");
    } finally {
      setLoading(false);
    }
  };

  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch, not a render-derived value
  useEffect(() => { loadMemories(); }, []);

  const handleAdd = async (content: string) => {
    await createMemory(content);
    await loadMemories();
  };

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);


  const EDGES = useMemo<[string, string][]>(() => {
    const ids = new Set(memories.map((m) => m.id));
    return relations
      .filter((e) => ids.has(e.memory_id) && ids.has(e.related_memory_id))
      .map((e): [string, string] => [e.memory_id, e.related_memory_id]);
  }, [memories, relations]);

  /* de-duplicated, self-loop-free links — every visual derives from these */
  const LINKS = useMemo<[string, string][]>(() => {
    const seen = new Set<string>();
    const out: [string, string][] = [];
    for (const [a, b] of EDGES) {
      if (a === b) continue;
      const k = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push([a, b]);
    }
    return out;
  }, [EDGES]);



  return (
    <div className="page-shell" style={{ borderLeft: "1px solid var(--b0)" }}>
      {/* header */}
      <header
        className="page-header"
        style={{ borderBottom: "1px solid var(--b0)", background: "rgba(16,16,30,0.75)", backdropFilter: "blur(20px)" }}
      >
        <div className="page-header-inner">
          <Brain size={15} style={{ color: "#a78bfa" }} />
          <span className="page-title" style={{ color: "var(--fg)" }}>Memórias</span>
          <span
            className="badge badge--ml-auto"
            style={{ background: "rgba(147,112,255,0.1)", color: "#c4b5fd", border: "1px solid rgba(147,112,255,0.2)" }}
          >
            {memories.length} {isMobile ? "registros" : "nós"}
          </span>
          {!isMobile && (
            <span className="hint-text" style={{ color: "var(--fg3)" }}>
              Clique em um nó para ver detalhes
            </span>
          )}
        </div>
      </header>

      {/* mobile: card list */}
      {isMobile && (
        <div className="scroll-panel">
          <div className="page-container">
            <AddMemoryForm onAdd={handleAdd} />
            {loading && <p className="search-empty" style={{ color: "var(--fg3)" }}>Carregando memórias…</p>}
            {error && <p className="search-empty" style={{ color: "#f87171" }}>{error}</p>}
            {!loading && !error && memories.length === 0 && (
              <p className="search-empty" style={{ color: "var(--fg3)" }}>Nenhuma memória ainda.</p>
            )}
            <MobileCardList memories={memories} onSelect={setSelected} />
          </div>
        </div>
      )}

      {/* desktop: neural network canvas */}
      {!isMobile && (
      <div ref={containerRef} className="network-canvas">
        {/* soft cortical mass of light behind the tissue */}
        <div className="network-glow brain-aura" />

        <div className="memory-add-float">
          <AddMemoryForm onAdd={handleAdd} />
        </div>

        {loading && (
          <p className="search-empty" style={{ color: "var(--fg3)", position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)" }}>
            Carregando memórias…
          </p>
        )}
        {error && (
          <p className="search-empty" style={{ color: "#f87171", position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)" }}>
            {error}
          </p>
        )}
        {!loading && !error && memories.length === 0 && (
          <p className="search-empty" style={{ color: "var(--fg3)", position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)" }}>
            Nenhuma memória ainda. Adicione a primeira.
          </p>
        )}

        <MemoryBrain
          memories={memories}
          links={LINKS}
          selectedId={selected?.id ?? null}
          hoveredId={hovered}
          onHover={setHovered}
          onSelect={(m) => setSelected((s) => (s?.id === m.id ? null : m))}
        />

        {/* detail panel */}
        <AnimatePresence>
          {selected && (
            <DetailPanel key={selected.id} memory={selected} onClose={() => setSelected(null)} />
          )}
        </AnimatePresence>

        {/* legend */}
        <div
          className="legend"
          style={{ background: "rgba(16,16,30,0.75)", border: "1px solid var(--b0)", backdropFilter: "blur(16px)" }}
        >
          {Object.entries(TYPE_LABEL).map(([type, label]) => (
            <div key={type} className="legend-item" style={{ color: "var(--fg2)" }}>
              <span className="legend-dot" style={{ background: TYPE_COLOR[type] }} />
              {label}
            </div>
          ))}
          <div className="legend-note" style={{ color: "var(--fg3)" }}>
            Linhas = memórias relacionadas
          </div>
        </div>
      </div>
      )}

      {/* mobile: bottom sheet for detail */}
      <AnimatePresence>
        {isMobile && selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="sheet-backdrop"
            style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
            onClick={() => setSelected(null)}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", bounce: 0.15, duration: 0.45 }}
              onClick={e => e.stopPropagation()}
              className="sheet"
              style={{ background: "#14122a", border: "1px solid var(--b1)" }}
            >
              <div className="sheet-handle" style={{ background: "var(--fg3)" }} />
              <DetailPanel memory={selected} onClose={() => setSelected(null)} inline />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

