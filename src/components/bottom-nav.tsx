"use client";

import { motion } from "framer-motion";
import { Brain, Search, Settings, MessageSquare } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const nav = [
  { href: "/",         icon: MessageSquare, label: "Chat"     },
  { href: "/memories", icon: Brain,         label: "Memórias" },
  { href: "/search",   icon: Search,        label: "Buscar"   },
  { href: "/settings", icon: Settings,      label: "Config."  },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      className="bottom-nav"
      style={{
        borderTop: "1px solid var(--b0)",
        background: "rgba(16,16,30,0.92)",
        backdropFilter: "blur(24px)",
      }}
    >
      {nav.map(({ href, icon: Icon, label }) => {
        const active = path === href;
        return (
          <Link key={href} href={href} className="bottom-nav-link">
            <motion.div
              whileTap={{ scale: 0.88 }}
              className="bottom-nav-icon-wrap"
            >
              <div
                className="bottom-nav-icon"
                style={{
                  background: active ? "rgba(147,112,255,0.2)" : "transparent",
                }}
              >
                <Icon
                  size={18}
                  style={{ color: active ? "#c4b5fd" : "var(--fg3)", transition: "color 0.2s" }}
                />
              </div>
              <span
                className="bottom-nav-label"
                style={{ color: active ? "#c4b5fd" : "var(--fg3)" }}
              >
                {label}
              </span>
            </motion.div>
          </Link>
        );
      })}
    </nav>
  );
}
