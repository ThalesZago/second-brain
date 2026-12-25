"use client";

import { motion } from "framer-motion";
import { Brain, Search, Settings, MessageSquare, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const nav = [
  { href: "/",         icon: MessageSquare, label: "Chat"     },
  { href: "/memories", icon: Brain,         label: "Memórias" },
  { href: "/search",   icon: Search,        label: "Buscar"   },
  { href: "/settings", icon: Settings,      label: "Config."  },
];

export function Sidebar() {
  const path = usePathname();
  return (
    <aside
      className="sidebar"
      style={{
        borderRight: "1px solid var(--b0)",
        background: "rgba(16,16,30,0.85)",
        backdropFilter: "blur(24px)",
      }}
    >
      {/* logo */}
      <div
        className="sidebar-logo-wrap"
        style={{ borderBottom: "1px solid var(--b0)" }}
      >
        <motion.div
          whileHover={{ scale: 1.08, rotate: 6 }}
          whileTap={{ scale: 0.94 }}
          className="sidebar-logo"
          style={{ background: "linear-gradient(135deg,#9370ff,#6366f1)" }}
        >
          <Sparkles size={15} />
          <div
            className="sidebar-logo-glow"
            style={{ boxShadow: "0 0 18px rgba(147,112,255,0.55)" }}
          />
        </motion.div>
      </div>

      {/* nav */}
      <nav className="sidebar-nav">
        {nav.map(({ href, icon: Icon, label }) => {
          const active = path === href;
          return (
            <Link key={href} href={href} title={label} className="sidebar-nav-item">
              <motion.div
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.92 }}
                className="sidebar-nav-icon"
                style={{
                  background: active ? "rgba(147,112,255,0.16)" : "transparent",
                  color: active ? "#c4b5fd" : "var(--fg3)",
                }}
              >
                <Icon size={17} />
                {active && (
                  <motion.div
                    layoutId="nav-pip"
                    className="sidebar-nav-pip"
                    style={{
                      left: -10,
                      background: "linear-gradient(to bottom,#9370ff,#6366f1)",
                      boxShadow: "0 0 8px #9370ff",
                    }}
                    transition={{ type: "spring", bounce: 0.25, duration: 0.4 }}
                  />
                )}
              </motion.div>
              {/* tooltip */}
              <span
                className="sidebar-tooltip"
                style={{ background: "var(--s2)", border: "1px solid var(--b1)", color: "var(--fg2)" }}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* avatar */}
      <div className="sidebar-avatar-wrap">
        <motion.div
          whileHover={{ scale: 1.08 }}
          className="sidebar-avatar"
          style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}
        >
          T
        </motion.div>
      </div>
    </aside>
  );
}

