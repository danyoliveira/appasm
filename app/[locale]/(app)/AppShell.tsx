"use client";

import { useState } from "react";
import Container from "@/components/Container";
import DashboardSidebar from "./DashboardSidebar";
import { SIDEBAR_COLLAPSED_COOKIE } from "./sidebarCookie";

// The signed-in frame: sidebar + work area. The sidebar can be folded to an
// icon rail (desktop) to give the work area more room; the choice is kept
// in a cookie, which the layout reads so the first render already matches.
export default function AppShell({
  initialCollapsed,
  fullName,
  email,
  avatarUrl,
  showArchive,
  children,
}: {
  initialCollapsed: boolean;
  fullName: string | null;
  email: string;
  avatarUrl: string | null;
  showArchive: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COLLAPSED_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <Container
      className={`flex max-w-6xl flex-1 flex-col md:flex-row md:items-start md:gap-8 ${
        collapsed ? "md:max-w-7xl md:gap-6" : ""
      }`}
    >
      <DashboardSidebar
        fullName={fullName}
        email={email}
        avatarUrl={avatarUrl}
        showArchive={showArchive}
        collapsed={collapsed}
        onToggleCollapsed={toggle}
      />
      <div className="min-w-0 flex-1 py-6 md:py-10">{children}</div>
    </Container>
  );
}
