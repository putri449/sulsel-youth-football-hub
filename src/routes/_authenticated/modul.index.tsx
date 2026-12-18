import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { modulesForWorkspace } from "@/lib/sfe-modules";
import { pageHead } from "@/lib/sfe-data";
import { PageHeader, Pill } from "@/components/sfe/ui";
import { useWorkspace } from "@/components/sfe/shell";
export const Route = createFileRoute("/_authenticated/modul/")({
  head: () => pageHead("Semua modul"),
  component: Modules,
});
function Modules() {
  const { me, workspace } = useWorkspace();
  const modules = modulesForWorkspace(me, workspace);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Modul workspace"
        subtitle={`Ruang kerja ${workspace.label} · ${modules.length} modul tersedia`}
      />
      <div className="rounded-xl border border-info/20 bg-info-soft p-4 text-sm text-info">
        <p className="font-bold">Sesuai peran aktif</p>
        <p className="mt-1">
          Modul di bawah mengikuti peran dan penugasan pada workspace yang dipilih. Ganti workspace
          untuk melihat aktivitas peran lainnya.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {modules.map((m, i) => (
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
