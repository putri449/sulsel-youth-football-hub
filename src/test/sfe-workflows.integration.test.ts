import { readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";
const enabled = Boolean(
  process.env["SFE_OWNER_STATE"] &&
  process.env["SFE_VERIFIER_STATE"] &&
  process.env["SFE_TEST_IDS"],
);
describe.skipIf(!enabled)("SFE live Foundation rules (temporary test accounts only)", () => {
  let owner: SupabaseClient<Database>;
  let verifier: SupabaseClient<Database>;
  let ids: { child: string; org: string; team: string };
  const client = async (path: string) => {
    const state = JSON.parse(readFileSync(path, "utf8"));
    const values = state.origins.flatMap(
      (o: { localStorage: { value: string }[] }) => o.localStorage,
    );
    const session = values
      .map((v: { value: string }) => {
        try {
          return JSON.parse(v.value);
        } catch {
          return null;
        }
      })
      .find((v: { access_token?: string } | null) => v?.access_token);
    if (!session) throw new Error("Temporary test session missing");
    const c = createClient<Database>(
      import.meta.env["VITE_SUPABASE_URL"],
      import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
      { auth: { persistSession: false, autoRefreshToken: false, storageKey: path } },
    );
    const { error } = await c.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
    if (error) throw error;
    return c;
  };
  beforeAll(async () => {
    owner = await client(process.env["SFE_OWNER_STATE"]!);
    verifier = await client(process.env["SFE_VERIFIER_STATE"]!);
    ids = JSON.parse(readFileSync(process.env["SFE_TEST_IDS"]!, "utf8"));
    const org = await verifier.from("organizations").select("status").eq("id", ids.org).single();
    if (org.data?.status === "suspended") {
      const result = await verifier.rpc("review_organization", {
        _id: ids.org,
        _action: "reinstate",
        _note: "Organisasi fiktif dibuka sementara untuk tes aturan consent.",
      });
      if (result.error) throw result.error;
    }
  });
  afterAll(async () => {
    const result = await verifier.rpc("review_organization", {
      _id: ids.org,
      _action: "suspend",
      _note: "Organisasi fiktif selesai diuji; bukan organisasi operasional.",
    });
    if (result.error) throw result.error;
  });
  it("withdrawal preserves history and ends roster processing", async () => {
    const consent = await owner
      .from("consent_records")
      .select("status")
      .eq("player_person_id", ids.child)
      .eq("purpose_code", "keanggotaan")
      .single();
    expect(consent.error).toBeNull();
    expect(consent.data?.status).toBe("withdrawn");
    const roster = await owner
      .from("roster_entries")
      .select("status,end_reason")
      .eq("team_id", ids.team)
      .eq("player_person_id", ids.child);
    expect(roster.error).toBeNull();
    expect(roster.data).toHaveLength(1);
    expect(roster.data?.[0]?.status).toBe("ended");
    const history = await owner
      .from("consent_history")
      .select("to_status")
      .eq("player_person_id", ids.child)
      .eq("purpose_code", "keanggotaan");
    expect(history.data?.map((h) => h.to_status)).toContain("granted");
    expect(history.data?.map((h) => h.to_status)).toContain("withdrawn");
  });
  it("does not allow affiliation without membership consent", async () => {
    const { error } = await owner.rpc("request_affiliation", { _player: ids.child, _org: ids.org });
    expect(error?.message).toContain("persetujuan");
  });
  it("does not let an owner verify their own organization", async () => {
    // Owner has no verifier role, so the server must reject even if the UI were bypassed.
    const { error } = await owner.rpc("review_organization", {
      _id: ids.org,
      _action: "verify",
      _note: "Test",
    });
    expect(error?.message).toContain("Verifier SFE");
  });
  it("does not let an assigned coach manage roster entries", async () => {
    const { error } = await verifier.rpc("add_to_roster", {
      _team: ids.team,
      _player: ids.child,
      _jersey: 12,
    });
    expect(error?.message).toContain("Tim tidak ditemukan");
  });
  it("does not expose child identity rows to a verifier or coach directly", async () => {
    const { data, error } = await verifier.from("persons").select("id").eq("id", ids.child);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
  it("keeps child profile visibility private", async () => {
    const { data, error } = await owner
      .from("player_profiles")
      .select("visibility")
      .eq("person_id", ids.child)
      .single();
    expect(error).toBeNull();
    expect(data?.visibility).toBe("private");
  });
  it("only the guardian can resubmit their rejected evidence", async () => {
    const rel = await owner
      .from("guardian_relationships")
      .select("id")
      .eq("player_person_id", ids.child)
      .single();
    expect(rel.data?.id).toBeTruthy();
    const result = await verifier.rpc("resubmit_guardian_evidence", {
      _relationship: rel.data!.id,
    });
    expect(result.error?.message).toContain("Hubungan wali tidak ditemukan");
  });
  it("requires new evidence after rejection before reopening access", async () => {
    const created = await owner.rpc("create_child_profile", {
      _full_name: `Pemain Uji Bukti Ulang ${Date.now()}`,
      _birth_date: "2017-05-03",
      _gender: "P",
      _regency: "Kota Makassar",
      _relation_type: "ibu",
      _position: "MF",
      _dominant_foot: "kanan",
    });
    expect(created.error).toBeNull();
    const rel = await owner
      .from("guardian_relationships")
      .select("id")
      .eq("player_person_id", created.data!)
      .single();
    expect(rel.error).toBeNull();
    const rejected = await verifier.rpc("review_guardian", {
      _id: rel.data!.id,
      _approve: false,
      _source: "",
      _note: "Bukti fiktif belum lengkap untuk pengujian.",
    });
    expect(rejected.error).toBeNull();
    const resubmit = await owner.rpc("resubmit_guardian_evidence", { _relationship: rel.data!.id });
    expect(resubmit.error?.message).toContain("Unggah bukti baru");
    const hidden = await owner.from("persons").select("id").eq("id", created.data!);
    expect(hidden.data).toEqual([]);
  });
});
