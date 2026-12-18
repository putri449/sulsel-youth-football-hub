import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Building2, ArrowUpRight } from "lucide-react";
import { organizationsQuery, invitationQuery, pageHead, pageSearch } from "@/lib/sfe-data";
import { REGENCIES, ORG_TYPES, ROLE_NAMES, fmtDate } from "@/lib/sfe";
import { useWorkspace } from "@/components/sfe/shell";
import { RpcForm, ActionButton } from "@/components/sfe/forms";
import { PageHeader, Panel, Empty, StatusPill, Pill } from "@/components/sfe/ui";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
import { exportOrganizations } from "@/lib/sfe-export";
import { useAct } from "@/components/sfe/ui";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/_authenticated/organisasi/")({
  validateSearch: pageSearch,
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(organizationsQuery(deps.page)),
      context.queryClient.ensureQueryData(invitationQuery),
    ]);
  },
  head: () => pageHead("Organisasi"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Organizations,
});
function Organizations() {
  const { page = 1 } = Route.useSearch();
  const { data: orgs } = useSuspenseQuery(organizationsQuery(page));
  const { data: invites } = useSuspenseQuery(invitationQuery);
  const { me } = useWorkspace();
  const [add, setAdd] = useState(false);
  const nav = useNavigate();
  const act = useAct();
  return (
    <div className="space-y-5">
      <PageHeader
        title="Organisasi"
        subtitle="Klub, SSB, akademi, penyelenggara, dan asosiasi Sulawesi Selatan."
        action={
          <Button onClick={() => setAdd(!add)}>
            <Plus /> Ajukan
          </Button>
        }
      />
      <div>
        <Button
          variant="outline"
          disabled={act.pending}
          onClick={() => act.run(exportOrganizations, "Daftar organisasi terverifikasi diekspor.")}
        >
          Ekspor organisasi terverifikasi (CSV)
        </Button>
      </div>
      {invites.length ? (
        <Panel title="Undangan untuk Anda">
          {invites.map((i) => (
            <div key={i.id} className="border-b py-3">
              <p className="font-bold">{i.org_name}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {ROLE_NAMES[i.role]} · {i.team_name ?? "Organisasi"} · berlaku sampai{" "}
                {fmtDate(i.expires_at)}
              </p>
              <div className="mt-3 flex gap-2">
                <ActionButton
                  fn="respond_invitation"
                  args={{ _id: i.id, _accept: true }}
                  label="Terima undangan"
                  variant="default"
                />
                <ActionButton
                  fn="respond_invitation"
                  args={{ _id: i.id, _accept: false }}
                  label="Tolak undangan"
                />
              </div>
            </div>
          ))}
        </Panel>
      ) : null}
      {add ? (
        <Panel
          title="Ajukan organisasi baru"
          description="Setelah dibuat, unggah dokumen pendukung lalu kirim untuk verifikasi."
        >
          <RpcForm
            fn="create_organization"
            label="Buat draf organisasi"
            onSuccess={(id) => {
              if (typeof id === "string") void nav({ to: "/organisasi/$id", params: { id } });
            }}
            fields={[
              { name: "_name", label: "Nama organisasi", required: true },
              { name: "_org_type", label: "Jenis organisasi", options: ORG_TYPES },
              {
                name: "_regency",
                label: "Kabupaten/Kota",
                options: Object.fromEntries(REGENCIES.map((r) => [r, r])),
              },
              { name: "_address", label: "Alamat", required: true },
              { name: "_phone", label: "Nomor telepon" },
              { name: "_email", label: "Email organisasi", type: "email" },
              { name: "_description", label: "Tentang organisasi", type: "textarea" },
            ]}
          />
        </Panel>
      ) : null}
      {me.memberships.length ? (
        <Panel title="Organisasi saya">
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from(new Map(me.memberships.map((m) => [m.organization_id, m])).values()).map(
              (m) => (
                <Link
                  key={m.organization_id}
                  to="/organisasi/$id"
                  params={{ id: m.organization_id }}
                  className="rounded-xl border p-4 hover:bg-muted/50"
                >
                  <p className="font-bold">{m.org_name}</p>
                  <p className="my-2 text-xs text-muted-foreground">
                    {me.memberships
                      .filter((x) => x.organization_id === m.organization_id)
                      .map((x) => ROLE_NAMES[x.role])
                      .join(" · ")}
                  </p>
                  <StatusPill status={m.org_status} />
                </Link>
              ),
            )}
          </div>
        </Panel>
      ) : null}
      <Panel
        title="Direktori organisasi"
        description="Organisasi terverifikasi serta pengajuan yang boleh Anda lihat."
      >
        {orgs.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {orgs.map((o) => (
              <Link
                key={o.id}
                to="/organisasi/$id"
                params={{ id: o.id }}
                className="rounded-xl border p-4 hover:border-primary"
              >
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                  <Building2 className="size-7 text-primary" />
                  <div className="min-w-0">
                    <h2 className="truncate font-bold">{o.name}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {ORG_TYPES[o.org_type]} · {o.regency}
                    </p>
                  </div>
                  <ArrowUpRight className="size-4" />
                </div>
                <div className="mt-4">
                  <StatusPill status={o.status} />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <Empty title="Belum ada organisasi">
            Ajukan organisasi Anda untuk mulai mengelola anggota dan tim.
          </Empty>
        )}
      </Panel>
      <div className="flex justify-between gap-3">
        <Button asChild variant="outline" disabled={page <= 1}>
          <Link to="/organisasi" search={{ page: Math.max(1, page - 1) }}>
            Sebelumnya
          </Link>
        </Button>
        <Pill>Halaman {page}</Pill>
        <Button asChild variant="outline" disabled={orgs.length < 30}>
          <Link to="/organisasi" search={{ page: page + 1 }}>
            Berikutnya
          </Link>
        </Button>
      </div>
    </div>
  );
}
