import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { MODULES } from "@/lib/sfe-modules";
import { pageHead } from "@/lib/sfe-data";
import { PageHeader, Panel, Pill } from "@/components/sfe/ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { RouteNotFound } from "@/components/sfe/route-error";
export const Route = createFileRoute("/_authenticated/modul/$slug")({
  validateSearch: (s: Record<string, unknown>): { tab?: string } =>
    typeof s["tab"] === "string" ? { tab: s["tab"] } : {},
  beforeLoad: ({ params }) => {
    if (!MODULES.some((m) => m.slug === params.slug)) throw notFound();
  },
  head: ({ params }) => pageHead(MODULES.find((m) => m.slug === params.slug)?.title ?? "Modul SFE"),
  notFoundComponent: RouteNotFound,
  component: Module,
});
function Module() {
  const { slug } = Route.useParams();
  const { tab } = Route.useSearch();
  const m = MODULES.find((m) => m.slug === slug)!;
  const [detail, setDetail] = useState<string[] | null>(null);
  return (
    <div className="space-y-5">
      <Link to="/modul" className="text-sm font-semibold text-primary">
        ← Semua modul
      </Link>
      <PageHeader
        title={m.title}
        subtitle={m.description}
        action={<Pill tone="info">Data contoh</Pill>}
      />
      <div className="flex items-start gap-3 rounded-xl bg-info-soft p-4 text-sm text-info">
        <m.icon className="size-5 shrink-0" />
        <p>
          <strong>UI-first · {m.role}.</strong> Seluruh data fiktif untuk meninjau tampilan. Tidak
          ada transaksi, publikasi, atau aktivitas nyata yang disimpan.
        </p>
      </div>
      <nav aria-label="Bagian modul" className="flex gap-2 border-b pb-3">
        <Button asChild variant={tab !== "aturan" ? "default" : "outline"}>
          <Link to="/modul/$slug" params={{ slug }} search={{ tab: "ringkasan" }}>
            Ringkasan
          </Link>
        </Button>
        <Button asChild variant={tab === "aturan" ? "default" : "outline"}>
          <Link to="/modul/$slug" params={{ slug }} search={{ tab: "aturan" }}>
            Alur & aturan
          </Link>
        </Button>
      </nav>
      {tab === "aturan" ? (
        <>
          <Panel title="Alur operasional">
            <ol className="space-y-3">
              {m.steps.map((s, i) => (
                <li
                  key={s}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl bg-muted/50 p-4"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-primary/10 font-bold text-primary">
                    {i + 1}
                  </span>
                  <span className="text-sm font-semibold">{s}</span>
                </li>
              ))}
            </ol>
          </Panel>
          <Panel title="Batas & perlindungan">
            <ul className="list-disc space-y-3 pl-5 text-sm text-muted-foreground">
              {m.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </Panel>
        </>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            {m.stats.map(([n, l]) => (
              <Panel key={l} className="min-w-0">
                <p className="break-words text-lg font-extrabold text-primary sm:text-2xl">{n}</p>
                <p className="mt-1 text-xs text-muted-foreground">{l}</p>
              </Panel>
            ))}
          </div>
          {slug === "pertandingan" ? (
            <section className="rounded-2xl bg-pitch p-6 text-center text-primary-foreground">
              <p className="text-xs uppercase tracking-wider text-primary-foreground/75">
                Festival Sulsel · U12 · Contoh
              </p>
              <div className="my-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4">
                <p className="font-bold">SSB Nusantara</p>
                <p className="text-4xl font-extrabold">2 : 1</p>
                <p className="font-bold">Akademi Tunas</p>
              </div>
              <Pill tone="warning">Selesai · Belum disahkan</Pill>
            </section>
          ) : null}
          <Panel
            title={
              slug === "klasemen"
                ? "Klasemen tim · Grup A"
                : slug === "perkembangan"
                  ? "Catatan privat · Pemain A"
                  : slug === "jadwal"
                    ? "Agenda contoh"
                    : "Daftar contoh"
            }
            description="Pilih rincian untuk meninjau informasi. Tidak ada data anak nyata."
          >
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b">
                    {m.columns.map((c) => (
                      <th key={c} className="px-2 py-3 text-xs font-semibold text-muted-foreground">
                        {c}
                      </th>
                    ))}
                    <th className="px-2 py-3">
                      <span className="sr-only">Rincian</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {m.rows.map((r, i) => (
                    <tr key={i} className="border-b">
                      {r.map((cell, j) => (
                        <td key={j} className="px-2 py-4">
                          <span className={j === 0 ? "font-semibold" : ""}>{cell}</span>
                        </td>
                      ))}
                      <td className="px-2 py-4">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setDetail(r)}
                          aria-label={`Lihat rincian ${r[0]}`}
                        >
                          Rincian
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 sm:hidden">
              {m.rows.map((r, i) => (
                <div key={i} className="rounded-xl border p-4">
                  <h3 className="font-bold">{r[0]}</h3>
                  <dl className="mt-3 space-y-2">
                    {r.slice(1).map((c, j) => (
                      <div
                        key={j}
                        className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 text-xs"
                      >
                        <dt className="text-muted-foreground">{m.columns[j + 1]}</dt>
                        <dd className="text-right font-medium">{c}</dd>
                      </div>
                    ))}
                  </dl>
                  <Button
                    className="mt-4 w-full"
                    size="sm"
                    variant="outline"
                    onClick={() => setDetail(r)}
                    aria-label={`Lihat rincian ${r[0]}`}
                  >
                    Lihat rincian
                  </Button>
                </div>
              ))}
            </div>
          </Panel>
          {slug === "klasemen" ? (
            <Panel title="Bracket contoh · Semifinal">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border p-4 font-semibold">
                  SSB Nusantara <span className="text-muted-foreground">vs</span> SSB Bina
                </div>
                <div className="rounded-xl border p-4 font-semibold">
                  Akademi Tunas <span className="text-muted-foreground">vs</span> Klub Selatan
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Bagan fiktif, bukan hasil pengundian atau proyeksi nyata.
              </p>
            </Panel>
          ) : null}
          <Panel title="Yang perlu dijaga">
            <p className="text-sm text-muted-foreground">{m.rules[0]}</p>
            <Link
              to="/modul/$slug"
              params={{ slug }}
              search={{ tab: "aturan" }}
              className="mt-3 inline-block text-sm font-semibold text-primary"
            >
              Lihat alur & aturan →
            </Link>
          </Panel>
        </>
      )}
      <Dialog
        open={detail !== null}
        onOpenChange={(o) => {
          if (!o) setDetail(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{detail?.[0] ?? "Rincian"}</DialogTitle>
            <DialogDescription>Data contoh · bukan aktivitas operasional nyata.</DialogDescription>
          </DialogHeader>
          <dl className="space-y-3">
            {detail?.map((c, i) => (
              <div key={i} className="grid grid-cols-2 gap-3 text-sm">
                <dt className="text-muted-foreground">{m.columns[i]}</dt>
                <dd className="font-semibold">{c}</dd>
              </div>
            ))}
          </dl>
          <p className="rounded-xl bg-info-soft p-3 text-xs text-info">{m.rules[0]}</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
