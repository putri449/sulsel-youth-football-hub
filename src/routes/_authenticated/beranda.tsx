import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Building2,
  Users,
  ShieldCheck,
  LayoutGrid,
  CheckCircle2,
} from "lucide-react";
import { useWorkspace } from "@/components/sfe/shell";
import { PageHeader, Panel, Pill } from "@/components/sfe/ui";
import { pageHead } from "@/lib/sfe-data";
import { modulesForWorkspace } from "@/lib/sfe-modules";
export const Route = createFileRoute("/_authenticated/beranda")({
  head: () => pageHead("Beranda"),
  component: Beranda,
});
function Beranda() {
  const { me, workspace } = useWorkspace();
  const quickLinks = [
    {
      key: "guardian",
      to: "/anak" as const,
      title: "Anak & persetujuan",
      text: "Buat profil, verifikasi wali, lalu ajukan ke SSB.",
      icon: Users,
    },
    {
      key: "organization",
      to: "/organisasi" as const,
      title: "Organisasi & tim",
      text: "Ajukan organisasi, kelola anggota dan roster.",
      icon: Building2,
    },
    {
      key: "modules",
      to: "/modul" as const,
      title: "Modul workspace",
      text: "Buka modul yang sesuai peran aktif Anda.",
      icon: LayoutGrid,
    },
    {
      key: "onboarding",
      to: "/mulai" as const,
      title: "Pilih alur penggunaan",
      text: "Mulai sebagai wali, pengelola organisasi, atau terima undangan.",
      icon: LayoutGrid,
    },
    {
      key: "help",
      to: "/bantuan" as const,
      title: "Privasi & safeguarding",
      text: "Pelajari perlindungan data dan laporkan masalah.",
      icon: ShieldCheck,
    },
  ].filter(
    (item) =>
      (item.key !== "guardian" || workspace.kind === "wali") &&
      (item.key !== "onboarding" || workspace.kind === "account") &&
      (item.key !== "modules" || modulesForWorkspace(me, workspace).length > 0),
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Beranda"
        eyebrow="Sulsel Football Ecosystem"
        subtitle={`Selamat datang, ${me.person.full_name}.`}
      />
      <section className="relative overflow-hidden rounded-2xl bg-pitch p-6 text-primary-foreground sm:p-8">
        <div className="absolute inset-0 pitch-lines" />
        <div className="relative">
          <Pill tone="success">Ruang kerja · {workspace.label}</Pill>
          <h2 className="mt-5 max-w-lg text-3xl font-extrabold leading-tight">
            Bersama membangun
            <br />
            sepakbola Sulawesi Selatan.
          </h2>
          <p className="mt-3 max-w-lg text-sm text-primary-foreground/80">
            Satu ekosistem untuk wali, SSB, pelatih, dan penyelenggara. Tumbuh bersama, dengan anak
            sebagai prioritas.
          </p>
          <Link
            to={
              workspace.kind === "verifier"
                ? "/verifikasi"
                : workspace.kind === "platform"
                  ? "/platform"
                  : workspace.kind === "pelatih"
                    ? "/pelatih"
                    : workspace.kind === "org"
                      ? "/organisasi"
                      : workspace.kind === "account"
                        ? "/mulai"
                        : workspace.kind === "wali"
                          ? "/anak"
                          : "/modul"
            }
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary-foreground px-4 py-2.5 text-sm font-bold text-primary"
          >
            Buka ruang kerja <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [me.children_count, "Anak terhubung"],
          [me.memberships.length, "Keanggotaan"],
          [me.team_assignments.length, "Penugasan tim"],
          [me.unread_notifications, "Notifikasi baru"],
        ].map(([n, label]) => (
          <Panel key={String(label)}>
            <p className="text-3xl font-extrabold text-primary">{n}</p>
            <p className="mt-1 text-xs text-muted-foreground">{label}</p>
          </Panel>
        ))}
      </div>
      <Panel
        title="Mulai dari sini"
        description="Selesaikan Foundation sebelum mengelola aktivitas sepakbola."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {quickLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-4 hover:bg-muted/50"
            >
              <item.icon className="size-6 text-primary" />
              <div className="min-w-0">
                <p className="font-bold">{item.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.text}</p>
              </div>
              <ArrowUpRight className="size-4 text-muted-foreground" />
            </Link>
          ))}
        </div>
      </Panel>
      <div className="flex gap-2 rounded-xl bg-success-soft p-4 text-sm text-success">
        <CheckCircle2 className="size-5 shrink-0" />
        <p>
          Data anak bersifat privat. Tidak ada peringkat anak publik atau komunikasi langsung
          dewasa–anak.
        </p>
      </div>
      <p className="text-center text-xs text-muted-foreground">
        Dikelola PT. POWER SPORT MANAGEMENT
      </p>
    </div>
  );
}
