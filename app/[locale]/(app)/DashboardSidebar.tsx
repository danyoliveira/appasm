"use client";

import { useTransition } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { signOut } from "./actions";

function DashboardIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" strokeWidth={1.75}>
      <path d="M4 13h6V4H4v9Zm10 7h6V4h-6v16ZM4 20h6v-4H4v4Z" stroke="currentColor" strokeLinejoin="round" />
    </svg>
  );
}

function PreparationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" strokeWidth={1.75}>
      <rect x="4" y="4" width="16" height="16" rx="2" stroke="currentColor" />
      <path d="M8 9h8M8 13h5" stroke="currentColor" strokeLinecap="round" />
      <path d="m14.5 16 1.5 1.5L19 14" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ClubIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" strokeWidth={1.75}>
      <path
        d="M12 3 4 6v5c0 4.6 3.2 8.5 8 10 4.8-1.5 8-5.4 8-10V6l-8-3Z"
        stroke="currentColor"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Binoculars.
function ScoutingIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" strokeWidth={1.75}>
      <circle cx="6.5" cy="15.5" r="3.5" stroke="currentColor" />
      <circle cx="17.5" cy="15.5" r="3.5" stroke="currentColor" />
      <path
        d="M10 15.5h4M4 13l2-7h3l1 5M20 13l-2-7h-3l-1 5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// A whistle.
function RefereeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" strokeWidth={1.75}>
      <circle cx="9" cy="14" r="5" stroke="currentColor" />
      <path d="M13.5 11.5 20 9V6h-9.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9" cy="14" r="1.25" fill="currentColor" />
    </svg>
  );
}

function ProfileIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" strokeWidth={1.75}>
      <circle cx="12" cy="8" r="3.25" stroke="currentColor" />
      <path d="M5 20c1.2-3.5 4-5.5 7-5.5s5.8 2 7 5.5" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

function ArchiveIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" strokeWidth={1.75}>
      <rect x="3.5" y="4" width="17" height="4" rx="1" stroke="currentColor" strokeLinejoin="round" />
      <path d="M4.5 8v9.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8" stroke="currentColor" strokeLinejoin="round" />
      <path d="M10 12.5h4" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

function SignOutIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" strokeWidth={1.75}>
      <path d="M15 4h-3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" stroke="currentColor" strokeLinecap="round" />
      <path d="M10 12h10m0 0-3-3m3 3-3 3" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface Props {
  fullName: string | null;
  email: string;
  avatarUrl: string | null;
  // The archive (past clubs) is the coach's alone.
  showArchive: boolean;
  // Desktop only: folded to an icon rail to give the work area more room.
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

// "Fold/unfold the sidebar": a panel with an arrow pointing the way it goes.
function CollapseIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" strokeWidth={1.75}>
      <rect x="3.5" y="4" width="17" height="16" rx="2" stroke="currentColor" />
      <path d="M9 4v16" stroke="currentColor" />
      <path
        d={collapsed ? "m13 10 2 2-2 2" : "m15 10-2 2 2 2"}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function DashboardSidebar({
  fullName,
  email,
  avatarUrl,
  showArchive,
  collapsed,
  onToggleCollapsed,
}: Props) {
  const t = useTranslations("dashboard");
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const navItems = [
    { href: "/dashboard", label: t("navDashboard"), icon: <DashboardIcon />, exact: true },
    { href: "/club", label: t("navClub"), icon: <ClubIcon />, exact: false },
    {
      href: "/preparations",
      label: t("navPreparation"),
      icon: <PreparationIcon />,
      exact: false,
    },
    { href: "/scouting", label: t("navScouting"), icon: <ScoutingIcon />, exact: false },
    { href: "/referees", label: t("navReferees"), icon: <RefereeIcon />, exact: false },
    { href: "/profile", label: t("navProfile"), icon: <ProfileIcon />, exact: false },
    ...(showArchive
      ? [{ href: "/archive", label: t("navArchive"), icon: <ArchiveIcon />, exact: false }]
      : []),
  ];

  function isActive(href: string, exact: boolean) {
    return exact ? pathname === href : pathname.startsWith(href);
  }

  function handleSignOut() {
    startTransition(async () => {
      await signOut();
    });
  }

  return (
    <>
      {/* Desktop rail — full width, or folded to icons only. */}
      <aside
        className={`sticky top-8 hidden shrink-0 flex-col self-start border-r border-border py-8 transition-[width] duration-200 md:flex ${
          collapsed ? "w-16 items-center pr-3" : "w-60 pr-6"
        }`}
      >
        <div className={`flex items-center gap-3 pb-6 ${collapsed ? "flex-col" : ""}`}>
          <div
            className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-border bg-surface"
            title={collapsed ? fullName || email : undefined}
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-xs text-muted">
                {(fullName || email).charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{fullName || email}</div>
              <div className="truncate text-xs text-muted">{email}</div>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? t("sidebarExpand") : t("sidebarCollapse")}
            title={collapsed ? t("sidebarExpand") : t("sidebarCollapse")}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-foreground"
          >
            <CollapseIcon collapsed={collapsed} />
          </button>
        </div>

        <nav className={`flex flex-col gap-1 ${collapsed ? "items-center" : ""}`}>
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={`flex items-center rounded-lg text-sm transition-colors ${
                collapsed ? "h-10 w-10 justify-center" : "gap-3 px-3 py-2"
              } ${
                isActive(item.href, item.exact)
                  ? "bg-accent/10 font-medium text-accent"
                  : "text-muted hover:bg-surface hover:text-foreground"
              }`}
            >
              {item.icon}
              {!collapsed && item.label}
            </Link>
          ))}
        </nav>

        <button
          type="button"
          onClick={handleSignOut}
          disabled={isPending}
          title={collapsed ? t("signOutLabel") : undefined}
          aria-label={collapsed ? t("signOutLabel") : undefined}
          className={`mt-8 flex items-center rounded-lg text-sm text-muted transition-colors hover:bg-surface hover:text-foreground disabled:opacity-50 ${
            collapsed ? "h-10 w-10 justify-center" : "gap-3 px-3 py-2"
          }`}
        >
          <SignOutIcon />
          {!collapsed && t("signOutLabel")}
        </button>
      </aside>

      {/* Mobile top tabs — Container's edge padding is a flat px-6 at every
          size (no sm: variant), so the bleed/reveal margin has to match
          that exactly or this bar sits a few pixels short of the screen
          edge instead of flush with it. */}
      <nav className="sticky top-0 z-10 -mx-6 mb-6 flex gap-1 overflow-x-auto border-b border-border bg-background px-6 py-2 md:hidden">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm transition-colors ${
              isActive(item.href, item.exact)
                ? "bg-accent/10 font-medium text-accent"
                : "text-muted hover:bg-surface hover:text-foreground"
            }`}
          >
            {item.icon}
            {item.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={handleSignOut}
          disabled={isPending}
          className="flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground disabled:opacity-50"
        >
          <SignOutIcon />
          {t("signOutLabel")}
        </button>
      </nav>
    </>
  );
}
