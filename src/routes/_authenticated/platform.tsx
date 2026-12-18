import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { platformQuery, pageHead } from "@/lib/sfe-data";
import { meQuery, ROLE_NAMES, PRIVACY_TYPES, fmtDateTime, rpc } from "@/lib/sfe";
import { useWorkspace } from "@/components/sfe/shell";
import { RpcForm, ActionButton } from "@/components/sfe/forms";
import { Panel, PageHeader, StatusPill, ReasonDialog, useAct, Empty } from "@/components/sfe/ui";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
import { exportAudit } from "@/lib/sfe-export";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/_authenticated/platform")({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (
      !me.platform_roles.some((r) => ["PAD", "AUD", "GOV", "SUP", "FIN", "AST", "ASV"].includes(r))
    )
      throw new Error("Halaman ini hanya untuk petugas platform.");
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(platformQuery),
  head: () => pageHead("Operasional platform"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Platform,
});
function Platform() {
  const { me } = useWorkspace();
  const { data: d } = useSuspenseQuery(platformQuery);
  const pad = me.platform_roles.includes("PAD");
  const act = useAct();
  return (
    <div className="space-y-5">
      <PageHeader
        title="Operasional platform"
        subtitle="Akses sesuai mandat; data anak tidak ditampilkan pada ringkasan platform."
      />
      {d.overview ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [d.overview.stats.accounts, "Akun dewasa"],
              [d.overview.stats.players, "Profil pemain"],
              [d.overview.stats.teams, "Tim aktif"],
              [d.overview.stats.active_rosters, "Roster aktif"],
            ].map(([n, label]) => (
              <Panel key={String(label)}>
                <p className="text-3xl font-extrabold text-primary">{n}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </Panel>
            ))}
          </div>
          <Panel title="Peran platform">
            {pad ? (
              <RpcForm
                fn="grant_platform_role"
                label="Berikan / undang peran"
                fields={[
                  { name: "_email", label: "Email akun petugas", type: "email", required: true },
                  {
                    name: "_role",
                    label: "Peran platform",
                    options: Object.fromEntries(
                      Object.entries(ROLE_NAMES).filter(([k]) =>
                        ["SUP", "VER", "PAD", "GOV", "FIN", "AUD", "AST", "ASV", "SCT"].includes(k),
                      ),
                    ),
                  },
                  {
                    name: "_reason",
                    label: "Alasan pemberian peran",
                    type: "textarea",
                    required: true,
                  },
                ]}
              />
            ) : null}
            <div className="mt-5 divide-y">
              {d.overview.roles.map((r) => (
                <div key={r.id} className="py-3">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <p className="font-bold">{r.full_name ?? r.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.email} · {ROLE_NAMES[r.role]}
                      </p>
                    </div>
                    <StatusPill status={r.status} />
                  </div>
                  {pad && r.status === "active" ? (
                    <div className="mt-2">
                      <ReasonDialog
                        trigger={
                          <Button size="sm" variant="outline">
                            Cabut peran
                          </Button>
                        }
                        title="Cabut peran platform"
                        required
                        onConfirm={(reason) =>
                          act.run(
                            () => rpc("revoke_platform_role", { _id: r.id, _reason: reason }),
                            "Peran dicabut.",
                          )
                        }
                      />
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
            {d.overview.invites.map((i) => (
              <div
                key={i.id}
                className="mt-3 flex flex-wrap justify-between gap-2 rounded-xl border p-3"
              >
                <span className="text-sm">
                  {i.email} · {ROLE_NAMES[i.role]} · menunggu login
                </span>
                {pad ? (
                  <ActionButton
                    fn="revoke_platform_invite"
                    args={{ _id: i.id }}
                    label="Cabut undangan peran"
                  />
                ) : null}
              </div>
            ))}
          </Panel>
        </>
      ) : null}
      {d.gov ? (
        <>
          <Panel title="Permintaan privasi">
            {d.gov.privacy.map((p) => (
              <div key={p.id} className="border-b py-5">
                <div className="flex flex-wrap justify-between gap-2">
                  <h3 className="font-bold">{p.case_number}</h3>
                  <StatusPill status={p.status} />
                </div>
                <p className="mt-2 text-sm">
                  {p.requester_name} · {PRIVACY_TYPES[p.request_type]}{" "}
                  {p.for_child ? "· mewakili anak" : ""}
                </p>
                <p className="my-2 text-sm text-muted-foreground">
                  {p.description} · Batas {fmtDateTime(p.due_at)}
                </p>
                {!["completed", "rejected"].includes(p.status) ? (
                  <RpcForm
                    fn="handle_privacy_request"
                    fixed={{ _id: p.id }}
                    label="Simpan penanganan privasi"
                    fields={[
                      {
                        name: "_status",
                        label: "Status penanganan",
                        options: {
                          in_review: "Sedang ditangani",
                          completed: "Selesai",
                          rejected: "Ditolak",
                        },
                      },
                      {
                        name: "_resolution",
                        label: "Hasil / alasan",
                        type: "textarea",
                        required: true,
                      },
                    ]}
                  />
                ) : (
                  <p className="text-sm">{p.resolution}</p>
                )}
              </div>
            ))}
            {!d.gov.privacy.length ? <Empty title="Tidak ada permintaan privasi" /> : null}
          </Panel>
          <Panel title="Safeguarding — akses terbatas">
            {d.gov.safeguarding.map((s) => (
              <div key={s.id} className="border-b py-5">
                <h3 className="font-bold">{s.case_number}</h3>
                <div className="my-2">
                  <StatusPill status={s.status} />
                </div>
                <p className="mb-3 text-sm text-muted-foreground">
                  {s.category} · {s.description}
                </p>
                {s.status !== "closed" ? (
                  <div className="flex gap-2">
                    <ActionButton
                      fn="update_safeguarding_status"
                      args={{ _id: s.id, _status: "in_review" }}
                      label="Mulai penanganan"
                    />
                    <ActionButton
                      fn="update_safeguarding_status"
                      args={{ _id: s.id, _status: "closed" }}
                      label="Tutup laporan"
                    />
                  </div>
                ) : null}
              </div>
            ))}
          </Panel>
        </>
      ) : null}
      <Panel
        title="Audit platform"
        description="50 catatan terbaru. Ekspor memuat seluruh catatan sesuai hak akses, tanpa identitas anak atau rincian kasus."
        action={
          me.platform_roles.some((r) => ["PAD", "AUD", "GOV"].includes(r)) ? (
            <Button
              size="sm"
              variant="outline"
              disabled={act.pending}
              onClick={() => act.run(exportAudit, "Audit diekspor.")}
            >
              Ekspor audit (CSV)
            </Button>
          ) : null
        }
      >
        {d.audit.length ? (
          d.audit.map((a) => (
            <div key={a.id} className="border-b py-3 text-sm">
              <p className="font-semibold">{a.action}</p>
              <p className="text-xs text-muted-foreground">
                {fmtDateTime(a.created_at)} · {a.actor_name ?? "Sistem"} · {a.resource_type}
              </p>
            </div>
          ))
        ) : (
          <Empty title="Tidak ada catatan untuk hak akses Anda" />
        )}
      </Panel>
    </div>
  );
}
