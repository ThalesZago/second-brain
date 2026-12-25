"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { BottomNav } from "@/components/bottom-nav";
import { isAuthenticated } from "@/lib/api";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

/* There is no localStorage on the server, so auth state is genuinely unknown
   during SSR and the hydration render. Reporting `null` rather than `false`
   keeps "unknown" distinguishable from "definitely logged out" — redirecting
   on a `false` we only assumed would bounce a valid session through /login. */
function getServerSnapshot(): boolean | null {
  return null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const authed = useSyncExternalStore(subscribe, isAuthenticated, getServerSnapshot);

  useEffect(() => {
    if (authed === null) return; // still hydrating — nothing decided yet
    if (!authed && pathname !== "/login") {
      router.replace("/login");
    } else if (authed && pathname === "/login") {
      router.replace("/");
    }
  }, [authed, pathname, router]);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  if (!authed) return null;

  return (
    <>
      <Sidebar />
      <div className="app-main-col">
        <main className="app-main">{children}</main>
        <BottomNav />
      </div>
    </>
  );
}
