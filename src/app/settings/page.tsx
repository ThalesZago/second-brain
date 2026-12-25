"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Settings, Shield, Database, Bell, LogOut, ChevronRight } from "lucide-react";
import { clearToken } from "@/lib/api";

const items = [
  { icon: Shield,   title: "Privacidade & dados",  desc: "Criptografia, exclusão de dados e logs.",   color: "#34d399" },
  { icon: Database, title: "Armazenamento",         desc: "Memórias, arquivos e embeddings.",           color: "#60a5fa" },
  { icon: Bell,     title: "Notificações",          desc: "Alertas de captura e lembretes.",            color: "#fbbf24" },
];

export default function SettingsPage() {
  const router = useRouter();

  const logout = () => {
    clearToken();
    router.replace("/login");
  };

  return (
    <div className="page-shell" style={{ borderLeft: "1px solid var(--b0)" }}>
      <header
        className="page-header"
        style={{ borderBottom: "1px solid var(--b0)", background: "rgba(16,16,30,0.75)", backdropFilter: "blur(20px)" }}
      >
        <div className="page-header-inner">
          <Settings size={15} style={{ color: "#a78bfa" }} />
          <span className="page-title" style={{ color: "var(--fg)" }}>Configurações</span>
        </div>
      </header>

      <div className="scroll-panel">
        <div className="page-container">
          <div className="settings-list">
            {items.map(({ icon: Icon, title, desc, color }, i) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
                whileHover={{ scale: 1.01, borderColor: "rgba(147,112,255,0.3)" }}
                className="settings-item"
                style={{ background: "var(--s1)", border: "1px solid var(--b0)" }}
              >
                <div
                  className="settings-icon"
                  style={{ background: `${color}18` }}
                >
                  <Icon size={17} style={{ color }} />
                </div>
                <div className="settings-text">
                  <p className="settings-title" style={{ color: "var(--fg)" }}>{title}</p>
                  <p className="settings-desc" style={{ color: "var(--fg3)" }}>{desc}</p>
                </div>
                <ChevronRight size={14} style={{ color: "var(--fg3)", flexShrink: 0 }} />
              </motion.div>
            ))}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: items.length * 0.07 }}
              whileHover={{ scale: 1.01, borderColor: "rgba(248,113,113,0.3)" }}
              onClick={logout}
              className="settings-item"
              style={{ background: "var(--s1)", border: "1px solid var(--b0)", cursor: "pointer" }}
            >
              <div className="settings-icon" style={{ background: "#f8717118" }}>
                <LogOut size={17} style={{ color: "#f87171" }} />
              </div>
              <div className="settings-text">
                <p className="settings-title" style={{ color: "var(--fg)" }}>Sair</p>
                <p className="settings-desc" style={{ color: "var(--fg3)" }}>Encerrar sessão neste dispositivo.</p>
              </div>
              <ChevronRight size={14} style={{ color: "var(--fg3)", flexShrink: 0 }} />
            </motion.div>
            <p className="settings-footer" style={{ color: "var(--fg3)" }}>
              Second Brain · MVP v0.1.0
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

