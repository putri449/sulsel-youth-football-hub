import { createContext, useContext, useMemo, useState, useEffect, type ReactNode } from "react";
import { Link, linkOptions, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  Bell,
  Building2,
  CalendarDays,
  ChartNoAxesColumn,
  ClipboardCheck,
  Dumbbell,
  GraduationCap,
  Home,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { meQuery, workspacesOf, defaultWorkspaceKey, type Me, type Workspace } from "@/lib/sfe";
import { modulesForWorkspace } from "@/lib/sfe-modules";
import { cn } from "@/lib/utils";
import { selectCls } from "./ui";
import { OfflineBanner } from "./offline-banner";

interface Ctx {
  me: Me;
  workspaces: Workspace[];
  workspace: Workspace;
  setWorkspace: (key: string) => void;
}
const WorkspaceCtx = createContext<Ctx | null>(null);

export function useWorkspace(): Ctx {
  const c = useContext(WorkspaceCtx);
  if (!c) throw new Error("useWorkspace di luar AppShell");
  return c;
}

const STORE_KEY = "sfe.workspace";

function navFor(ws: Workspace, me: Me) {
  const home = { label: "Beranda", icon: Home, link: linkOptions({ to: "/beranda" }) };
  const notif = { label: "Notifikasi", icon: Bell, link: linkOptions({ to: "/notifikasi" }) };
  const account = { label: "Akun", icon: UserRound, link: linkOptions({ to: "/profil" }) };
  const modulesItem = {
    label: "Modul workspace",
    icon: LayoutGrid,
    link: linkOptions({ to: "/modul" }),
  };
  const onboarding = {
    label: "Mulai di SFE",
    icon: LayoutGrid,
    link: linkOptions({ to: "/mulai" }),
  };
  const availableModules = modulesForWorkspace(me, ws);
  const help = { label: "Bantuan & lapor", icon: LifeBuoy, link: linkOptions({ to: "/bantuan" }) };
  const orgs = { label: "Organisasi", icon: Building2, link: linkOptions({ to: "/organisasi" }) };
  const mod = (label: string, icon: LucideIcon, slug: string) => ({
    label,
    icon,
    link: linkOptions({ to: "/modul/$slug", params: { slug } }),
  });
  const children = { label: "Anak", icon: Users, link: linkOptions({ to: "/anak" }) };
  const coaches = { label: "Tim saya", icon: GraduationCap, link: linkOptions({ to: "/pelatih" }) };
  const verification = {
    label: "Verifikasi",
    icon: ShieldCheck,
    link: linkOptions({ to: "/verifikasi" }),
  };
  const platform = { label: "Platform", icon: ShieldCheck, link: linkOptions({ to: "/platform" }) };
  const orgDetail = {
    label: "Organisasi",
    icon: Building2,
    link: linkOptions({ to: "/organisasi/$id", params: { id: ws.orgId ?? "" } }),
  };
  type Item =
    | typeof home
    | typeof notif
    | typeof account
    | typeof modules
    | typeof help
    | typeof orgs
    | typeof children
    | typeof coaches
    | typeof verification
    | typeof platform
    | typeof orgDetail
    | typeof modulesItem
    | typeof onboarding
    | ReturnType<typeof mod>;
  let main: Item[];
  let extra: Item[];
  switch (ws.kind) {
    case "account":
      main = [home, onboarding];
      extra = [orgs];
      break;
    case "org":
      main = [home, orgDetail, mod("Kompetisi", Trophy, "kompetisi")];
      extra = [
        orgs,
        mod("Pendaftaran event", ClipboardCheck, "pendaftaran"),
        mod("Billing", ChartNoAxesColumn, "billing"),
      ];
      break;
    case "pelatih":
      main = [home, coaches, mod("Latihan", Dumbbell, "latihan")];
      extra = [orgs, mod("Perkembangan", ChartNoAxesColumn, "perkembangan")];
      break;
    case "verifier":
      main = [home, verification, orgs];
      extra = [];
      break;
    case "scout":
      main = [home, mod("Scouting", Users, "scouting"), orgs];
      extra = [];
      break;
    case "platform":
      main = [home, platform];
      extra = [
        ...(availableModules.some((m) => m.slug === "asosiasi")
          ? [mod("Analitik asosiasi", ChartNoAxesColumn, "asosiasi")]
          : []),
        ...(availableModules.some((m) => m.slug === "billing")
          ? [mod("Billing", ClipboardCheck, "billing")]
          : []),
      ];
      break;
    case "association":
      main = [home, mod("Dashboard asosiasi", Building2, "asosiasi")];
      extra = [];
      break;
    case "official":
      main = [home, mod("Jadwal", CalendarDays, "jadwal"), mod("Wasit", Flag, "wasit")];
      extra = [
        mod("Pertandingan", Activity, "pertandingan"),
        mod("Laporan", ClipboardCheck, "laporan"),
      ];
      break;
    case "wali":
      main = [home, children, mod("Jadwal", CalendarDays, "jadwal")];
      extra = [orgs];
      break;
    default:
      main = [home];
      extra = [orgs];
  }
  return {
    mobile: [
      ...main.slice(0, 2),
      ...(availableModules.length ? [{ ...modulesItem, label: "Modul" }] : []),
      notif,
      account,
    ],
    desktop: [
      ...main,
      notif,
      ...extra,
      ...(availableModules.length ? [modulesItem] : []),
      help,
      account,
    ],
  };
}

function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link to="/beranda" className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-9 rounded-xl" />
      <span className="leading-none">
        <span
          className={cn(
            "block font-display text-lg font-black tracking-tight",
            light ? "text-sidebar-foreground" : "text-foreground",
          )}
        >
          SFE
        </span>
        <span
          className={cn(
            "block text-[10px] font-semibold uppercase tracking-[0.14em]",
            light ? "text-sidebar-foreground/70" : "text-muted-foreground",
          )}
        >
          Sulsel Football
        </span>
      </span>
    </Link>
  );
}

function WorkspaceSelect({ id, dark = false }: { id: string; dark?: boolean }) {
  const { workspaces, workspace, setWorkspace } = useWorkspace();
  return (
    <div className="grid gap-1">
      <label
        htmlFor={id}
        className={cn(
          "text-[10px] font-semibold uppercase tracking-[0.14em]",
          dark ? "text-sidebar-foreground/70" : "text-muted-foreground",
        )}
      >
        Ruang kerja
      </label>
      <select
        id={id}
        value={workspace.key}
        onChange={(e) => setWorkspace(e.target.value)}
        className={cn(
          selectCls,
          "font-semibold",
          dark && "border-sidebar-border bg-sidebar-accent text-sidebar-accent-foreground",
        )}
      >
        {workspaces.map((w) => (
          <option key={w.key} value={w.key}>
            {w.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { data: me } = useSuspenseQuery(meQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const workspaces = useMemo(() => workspacesOf(me), [me]);
  const [key, setKey] = useState<string>(() => defaultWorkspaceKey(me));
  useEffect(() => {
    setKey(defaultWorkspaceKey(me, window.localStorage.getItem(`${STORE_KEY}.${me.person.id}`)));
  }, [me]);
  const workspace = workspaces.find((w) => w.key === key) ?? workspaces[0]!;
  const nav = navFor(workspace, me);

  const ctx: Ctx = {
    me,
    workspaces,
    workspace,
    setWorkspace: (k) => {
      window.localStorage.setItem(`${STORE_KEY}.${me.person.id}`, k);
      setKey(k);
      void navigate({ to: "/beranda" });
    },
  };

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    window.localStorage.removeItem(`sfe.workspace.${me.person.id}`);
    await supabase.auth.signOut({ scope: "global" });
    void navigate({ to: "/auth", replace: true });
  }

  const itemCls =
    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
  const activeCls =
    "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground";

  return (
    <WorkspaceCtx.Provider value={ctx}>
      <div className="min-h-screen lg:pl-64">
        <a
          href="#konten"
          className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
        >
          Lewati ke konten
        </a>
        {/* desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col gap-5 bg-sidebar p-4 lg:flex">
          <Brand light />
          <WorkspaceSelect id="ws-desktop" dark />
          <nav aria-label="Navigasi utama" className="flex flex-1 flex-col gap-1 overflow-y-auto">
            {nav.desktop.map((n) => (
              <Link
                key={n.label}
                {...n.link}
                className={itemCls}
                activeProps={{ className: activeCls }}
              >
                <n.icon className="size-4.5 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{n.label}</span>
                {n.label === "Notifikasi" && me.unread_notifications > 0 ? (
                  <span className="rounded-full bg-sidebar-primary px-1.5 text-xs font-bold text-sidebar-primary-foreground">
                    {me.unread_notifications}
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>
          <div className="border-t border-sidebar-border pt-3">
            <p className="truncate text-sm font-semibold text-sidebar-foreground">
              {me.person.full_name}
            </p>
            <p className="truncate text-xs text-sidebar-foreground/70">{me.person.email}</p>
            <button onClick={signOut} className={cn(itemCls, "mt-2 w-full px-0")}>
              <LogOut className="size-4" aria-hidden /> Keluar
            </button>
          </div>
        </aside>

        {/* mobile top bar */}
        <header className="sticky top-0 z-30 grid grid-cols-[auto_minmax(0,1fr)] items-end gap-3 border-b bg-background/95 px-4 py-2.5 backdrop-blur lg:hidden">
          <Brand />
          <div className="min-w-0 justify-self-end w-full max-w-[13rem]">
            <WorkspaceSelect id="ws-mobile" />
          </div>
        </header>

        <main
          id="konten"
          className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 lg:px-8 lg:pb-12 lg:pt-8"
        >
          <OfflineBanner />
          {children}
        </main>

        {/* mobile bottom nav */}
        <nav
          aria-label="Navigasi utama"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          {nav.mobile.map((n) => (
            <Link
              key={n.label}
              {...n.link}
              className="relative flex flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-semibold text-muted-foreground"
              activeProps={{ className: "text-primary" }}
            >
              <n.icon className="size-5" aria-hidden />
              <span className="max-w-full truncate">{n.label}</span>
              {n.label === "Notifikasi" && me.unread_notifications > 0 ? (
                <span className="absolute right-[22%] top-1.5 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] font-bold text-destructive-foreground">
                  {me.unread_notifications}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
      </div>
    </WorkspaceCtx.Provider>
  );
}
