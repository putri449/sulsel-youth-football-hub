import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { MODULES } from "@/lib/sfe-modules";
import { pageHead } from "@/lib/sfe-data";
import { PageHeader, Pill } from "@/components/sfe/ui";
export const Route = createFileRoute("/_authenticated/modul/")({
  head: () => pageHead("Semua modul"),
  component: Modules,
});
function Modules() {
  return (
    <div className="space-y-5">
      <PageHeader title="Semua modul" subtitle="Aktivitas sepakbola dalam satu ekosistem." />
      <div className="rounded-xl border border-info/20 bg-info-soft p-4 text-sm text-info">
        <p className="font-bold">12 modul operasional · Data nyata</p>
        <p className="mt-1">
          Aktivitas disimpan sesuai organisasi, peran, penugasan, dan persetujuan wali. Mulai dari
          event, pendaftaran, jadwal, pertandingan, atau latihan.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {MODULES.map((m, i) => (
          <Link
            key={m.slug}
            to="/modul/$slug"
            params={{ slug: m.slug }}
            className="group rounded-2xl border bg-card p-5 shadow-card transition-colors hover:border-primary"
          >
            <div className="flex items-center justify-between">
              <div className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary">
                <m.icon className="size-6" />
              </div>
              <span className="font-mono text-xs text-muted-foreground">
                {String(i + 1).padStart(2, "0")}
              </span>
            </div>
            <h2 className="mt-5 font-bold">{m.title}</h2>
            <p className="mt-2 min-h-10 text-sm text-muted-foreground">{m.description}</p>
            <div className="mt-5 flex items-center justify-between">
              <Pill tone="info">Data nyata</Pill>
              <ArrowUpRight className="size-4 text-primary" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
