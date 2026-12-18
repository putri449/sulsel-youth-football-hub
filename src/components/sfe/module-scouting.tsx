import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { scoutingQuery, type ScoutProfile } from "@/lib/sfe-data";
import { rpc, fmtDateTime } from "@/lib/sfe";
import { Panel, Empty, StatusPill, useAct } from "./ui";
import { RpcForm, ActionButton } from "./forms";
import { Button } from "@/components/ui/button";
export function ScoutingModule() {
  const { data: d } = useSuspenseQuery(scoutingQuery);
  const act = useAct();
  const [profile, setProfile] = useState<ScoutProfile | null>(null);
  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-info-soft text-info p-4 text-sm">
        Tidak ada direktori anak. Organisasi memilih kandidat; wali memutuskan setiap permintaan.
        Akses hanya Football ID, tahun lahir, posisi, kaki dominan, dan tim, tanpa nama, kontak,
        atau dokumen anak.
      </div>
      {d.is_scout && (
        <Panel title="Ajukan akses ke organisasi">
          {d.organizations.length ? (
            <RpcForm
              fn="create_scouting_request"
              label="Ajukan permintaan scouting"
              fields={[
                {
                  name: "_org",
                  label: "Organisasi tujuan",
                  options: Object.fromEntries(
                    d.organizations.map((o) => [o.id, `${o.name} · ${o.regency}`]),
                  ),
                },
                { name: "_purpose", label: "Tujuan akses", type: "textarea", required: true },
                {
                  name: "_days",
                  label: "Masa akses (hari)",
                  type: "number",
                  min: 1,
                  max: 90,
                  value: 30,
                  required: true,
                },
              ]}
            />
          ) : (
            <Empty title="Belum ada organisasi terverifikasi" />
          )}
        </Panel>
      )}
      {profile && (
        <Panel title="Profil terbatas yang disetujui">
          <p className="font-bold">{profile.football_id}</p>
          <p className="mt-2 text-sm">
            Tahun lahir {profile.birth_year} · {profile.position ?? "Posisi belum diisi"} · Kaki{" "}
            {profile.dominant_foot ?? "belum diisi"}
          </p>
          <p className="mt-2 text-sm">
            {profile.org_name} · {profile.teams.join(", ")}
          </p>
          <p className="mt-2 text-xs">
            Berlaku sampai {fmtDateTime(profile.expires_at)}. Pemeriksaan akses dilakukan setiap
            kali dibuka.
          </p>
          <Button className="mt-3" size="sm" variant="outline" onClick={() => setProfile(null)}>
            Tutup profil
          </Button>
        </Panel>
      )}
      <Panel title="Keputusan wali">
        {d.guardian.map((a) => (
          <div key={a.id} className="border-b py-4">
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-bold">{a.child_name}</h3>
              <StatusPill status={a.status} />
            </div>
            <p className="mt-2 text-sm">
              {a.scout_name} melalui {a.org_name}
            </p>
            <p className="mt-2 text-sm">Tujuan: {a.purpose}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              Lingkup: Football ID, tahun lahir, posisi, kaki dominan, tim · {a.valid_days} hari
              {a.expires_at && ` · Hingga ${fmtDateTime(a.expires_at)}`}
            </p>
            <div className="mt-3 flex gap-2">
              {a.status === "pending_guardian" && (
                <>
                  <ActionButton
                    fn="decide_scouting_access"
                    args={{ _id: a.id, _approve: true }}
                    label="Setujui akses terbatas"
                  />
                  <ActionButton
                    fn="decide_scouting_access"
                    args={{ _id: a.id, _approve: false }}
                    label="Tolak akses"
                  />
                </>
              )}
              {a.status === "granted" && (
                <ActionButton
                  fn="revoke_scouting_access"
                  args={{ _id: a.id }}
                  label="Cabut akses"
                />
              )}
            </div>
          </div>
        ))}
        {!d.guardian.length && <Empty title="Belum ada permintaan untuk anak Anda" />}
      </Panel>
      <Panel title="Permintaan ke organisasi Anda">
        {d.incoming.map((r) => (
          <div key={r.id} className="border-b py-5 space-y-3">
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-bold">
                {r.scout_name} · {r.org_name}
              </h3>
              <StatusPill status={r.status} />
            </div>
            <p className="text-sm">
              {r.purpose} · {r.valid_days} hari
            </p>
            {r.status === "submitted" && (
              <RpcForm
                fn="review_scouting_request"
                fixed={{ _id: r.id }}
                label="Simpan keputusan organisasi"
                fields={[
                  {
                    name: "_approve",
                    type: "boolean",
                    label: "Keputusan akses",
                    options: { true: "Teruskan kepada wali", false: "Tolak permintaan" },
                  },
                  { name: "_note", label: "Alasan / catatan", type: "textarea" },
                ]}
              />
            )}
            {r.status === "forwarded" && r.candidates.length > 0 && (
              <RpcForm
                fn="propose_scouting_player"
                fixed={{ _request: r.id }}
                label="Ajukan pemain kepada wali"
                fields={[
                  {
                    name: "_player",
                    label: "Pemain dengan persetujuan scouting aktif",
                    options: Object.fromEntries(
                      r.candidates.map((p) => [p.player_person_id, p.full_name]),
                    ),
                  },
                ]}
              />
            )}
            {r.accesses.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap gap-2 items-center rounded-xl bg-muted/40 p-3"
              >
                <p className="text-sm">{a.player_name}</p>
                <StatusPill status={a.status} />
                {["granted", "pending_guardian"].includes(a.status) && (
                  <ActionButton
                    fn="revoke_scouting_access"
                    args={{ _id: a.id }}
                    label="Cabut akses pemain"
                  />
                )}
              </div>
            ))}
          </div>
        ))}
        {!d.incoming.length && <Empty title="Tidak ada permintaan ke organisasi Anda" />}
      </Panel>
      <Panel title="Permintaan yang Anda ajukan">
        {d.my_requests.map((r) => (
          <div key={r.id} className="border-b py-4 space-y-3">
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-bold">{r.org_name}</h3>
              <StatusPill status={r.status} />
            </div>
            <p className="text-sm">{r.purpose}</p>
            {r.review_note && <p className="text-sm">{r.review_note}</p>}
            {r.accesses.map((a, i) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center gap-2 rounded-xl bg-muted/40 p-3"
              >
                <p className="text-sm">Permintaan pemain {i + 1}</p>
                <StatusPill status={a.status} />
                {a.status === "granted" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={act.pending}
                    onClick={async () => {
                      setProfile(null);
                      const p = await act.run(() =>
                        rpc<ScoutProfile>("view_scouting_player", { _access: a.id }),
                      );
                      if (p) setProfile(p);
                    }}
                  >
                    Buka profil terbatas
                  </Button>
                )}
              </div>
            ))}
          </div>
        ))}
        {!d.my_requests.length && <Empty title="Belum ada permintaan yang Anda ajukan" />}
      </Panel>
    </div>
  );
}
