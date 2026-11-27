import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Container from "@/components/Container";
import { createClient } from "@/lib/supabase/server";
import AppShell from "./AppShell";
import { SIDEBAR_COLLAPSED_COOKIE } from "./sidebarCookie";

export default async function DashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    // proxy.ts already guards this route; this is just a defensive fallback.
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, avatar_url, status, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return (
      <Container className="max-w-md py-16">
        <p className="text-sm text-muted">
          A tua conta ainda não tem um perfil associado. Fala com quem te
          convidou.
        </p>
      </Container>
    );
  }

  if (profile.status === "revoked") {
    await supabase.auth.signOut();
    redirect(`/${locale}/login?revoked=1`);
  }

  const cookieStore = await cookies();
  const sidebarCollapsed = cookieStore.get(SIDEBAR_COLLAPSED_COOKIE)?.value === "1";

  return (
    <AppShell
      initialCollapsed={sidebarCollapsed}
      fullName={profile.full_name}
      email={profile.email}
      avatarUrl={profile.avatar_url}
      showArchive={profile.role === "coach"}
    >
      {children}
    </AppShell>
  );
}
