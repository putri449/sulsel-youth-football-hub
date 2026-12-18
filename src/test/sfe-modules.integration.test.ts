import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readFileSync, writeFileSync } from "node:fs";
import { beforeAll, describe, it, expect } from "vitest";
const enabled = Boolean(process.env["SFE_MODULE_TEST_DIR"]);
describe.skipIf(!enabled)(
  "SFE operational modules, temporary accounts and fictional fixtures only",
  () => {
    let owner: SupabaseClient, verifier: SupabaseClient, ids: Record<string, string>;
    let root: string;
    interface CompetitionDetailResult {
      registrations: {
        id: string;
        eligibility_ok: boolean;
        roster: { full_name: string | null; player_person_id?: string }[];
      }[];
      teams: unknown[];
      standings: { registration_id: string; pts: number }[];
    }
    interface BillingResult {
      issued: { id: string; amount: number; status: string }[];
    }
    interface DevelopmentResult {
      children: { player_person_id: string; notes: unknown[] }[];
    }
    const rpc = async <T = unknown>(
      c: SupabaseClient,
      f: string,
      a: Record<string, unknown> = {},
    ): Promise<T> => {
      const { data, error } = await c.rpc(f, a);
      if (error) throw new Error(f + ": " + error.message);
      return data as T;
    };
    beforeAll(async () => {
      root = process.env["SFE_MODULE_TEST_DIR"]!;
      ids = JSON.parse(readFileSync(root + "/ids.json", "utf8"));
      const make = async (r: string) => {
        const sess = JSON.parse(readFileSync(root + "/" + r + "-session.json", "utf8"));
        const c = createClient(
          import.meta.env["VITE_SUPABASE_URL"],
          import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
          { auth: { persistSession: false, autoRefreshToken: false, storageKey: r } },
        );
        await c.auth.setSession(sess.session);
        return c;
      };
      owner = await make("owner");
      verifier = await make("verifier");
    });
    it("creates a competition, requires explicit rules, cutoff, and publishes only configured categories", async () => {
      for (const [child, team] of [
        [ids["child"], ids["team"]],
        [ids["child2"], ids["team2"]],
      ]) {
        const existing = await owner
          .from("roster_entries")
          .select("id")
          .eq("team_id", team!)
          .eq("player_person_id", child!)
          .eq("status", "active");
        if (existing.data?.length) continue;
        const aff = await rpc(owner, "request_affiliation", { _player: child, _org: ids["org"] });
        await rpc(owner, "review_affiliation", { _id: aff, _approve: true, _note: "Test" });
        await rpc(owner, "add_to_roster", { _team: team, _player: child, _jersey: 10 });
      }
      await rpc(owner, "set_consent", {
        _player: ids["child"],
        _purpose: "kompetisi",
        _grant: true,
      });
      ids["competition"] = await rpc(owner, "create_competition", {
        _org: ids["org"],
        _name: "Event Fiktif Uji Produksi",
        _regency: "Kota Makassar",
        _location: "Lapangan fiktif",
        _start_date: "2026-12-18",
        _end_date: "2027-01-31",
        _description: "Pengujian modul, bukan event operasional",
      });
      const bad = await owner.rpc("set_competition_status", {
        _id: ids["competition"],
        _status: "published",
      });
      expect(bad.error?.message).toContain("Konfirmasi regulasi");
      await rpc(owner, "update_competition", {
        _id: ids["competition"],
        _name: "Event Fiktif Uji Produksi",
        _regency: "Kota Makassar",
        _location: "Lapangan fiktif",
        _start_date: "2026-12-18",
        _end_date: "2027-01-31",
        _description: "Pengujian fiktif",
        _regulation:
          "Regulasi uji: U12 cutoff 31 Desember 2026; poin 3/1; jeda tim 2 jam, venue 90 menit. Bukan aturan resmi.",
        _points_win: 3,
        _points_draw: 1,
        _confirmed: true,
      });
      ids["category"] = await rpc(owner, "add_competition_category", {
        _competition: ids["competition"],
        _age_group: ids["age"],
        _format: "liga",
        _max_teams: 8,
        _min_players: 1,
        _fee: 10000,
        _cutoff: "2026-12-31",
      });
      await rpc(owner, "set_competition_status", { _id: ids["competition"], _status: "published" });
      await rpc(owner, "set_competition_status", {
        _id: ids["competition"],
        _status: "registration_open",
      });
      const locked = await owner.rpc("update_competition", {
        _id: ids["competition"],
        _name: "Change",
        _regency: "Kota Makassar",
        _location: "",
        _start_date: "2026-12-18",
        _end_date: "2027-01-31",
        _description: "",
        _regulation: "changed",
        _points_win: 3,
        _points_draw: 1,
        _confirmed: true,
      });
      expect(locked.error?.message).toContain("dikunci");
    }, 30000);
    it("registers eligible roster snapshots and issues real invoices on approval", async () => {
      ids["registration"] = await rpc(owner, "register_team", {
        _category: ids["category"],
        _team: ids["team"],
      });
      ids["registration2"] = await rpc(owner, "register_team", {
        _category: ids["category"],
        _team: ids["team2"],
      });
      for (const id of [ids["registration"], ids["registration2"]])
        await rpc(owner, "review_registration", {
          _id: id,
          _action: "approve",
          _note: "Fixture memenuhi aturan uji",
        });
      const d = await rpc<CompetitionDetailResult>(owner, "competition_detail", {
        _id: ids["competition"],
      });
      expect(d.registrations.every((r) => r.eligibility_ok)).toBe(true);
      expect(d.teams).toHaveLength(2);
      const billing = await rpc(owner, "billing_overview");
      expect(billing.issued.length).toBeGreaterThanOrEqual(2);
      expect(billing.issued[0].amount).toBe(10000);
      ids["invoice"] = billing.issued[0].id;
    }, 30000);
    it("schedules fixtures and rejects team/venue time conflicts and foreign actor writes", async () => {
      await rpc(owner, "set_competition_status", {
        _id: ids["competition"],
        _status: "registration_closed",
      });
      ids["venue"] = await rpc(owner, "create_venue", {
        _org: ids["org"],
        _name: "Venue Fiktif Uji",
        _address: "",
        _regency: "Kota Makassar",
      });
      const args = {
        _category: ids["category"],
        _home: ids["registration"],
        _away: ids["registration2"],
        _venue: ids["venue"],
        _scheduled_at: "2026-12-20T08:00:00+08:00",
        _round: "Pekan 1",
      };
      ids["match"] = await rpc(owner, "create_match", args);
      const conflict = await owner.rpc("create_match", args);
      expect(conflict.error?.message).toContain("Benturan jadwal");
      const denied = await verifier.rpc("create_match", args);
      expect(denied.error?.code).toBe("42501");
    }, 30000);
    it("records goals, corrections, report review and validated standings with independent officials", async () => {
      const sess = JSON.parse(readFileSync(root + "/verifier-session.json", "utf8"));
      ids["official"] = await rpc(owner, "assign_official", {
        _match: ids["match"],
        _email: sess.email,
        _role: "wasit",
      });
      await rpc(verifier, "respond_official", { _id: ids["official"], _accept: true });
      await rpc(verifier, "set_match_status", { _id: ids["match"], _action: "start", _reason: "" });
      const goal = await rpc(verifier, "record_match_event", {
        _match: ids["match"],
        _side: "home",
        _kind: "gol",
        _minute: 5,
        _jersey: 10,
        _note: "",
      });
      await rpc(verifier, "void_match_event", { _id: goal, _reason: "Koreksi fixture uji" });
      await rpc(verifier, "record_match_event", {
        _match: ids["match"],
        _side: "home",
        _kind: "gol",
        _minute: 10,
        _jersey: 10,
        _note: "",
      });
      let d = await rpc<CompetitionDetailResult>(owner, "competition_detail", {
        _id: ids["competition"],
      });
      expect(d.standings.every((s) => s.pts === 0)).toBe(true);
      await rpc(verifier, "set_match_status", {
        _id: ids["match"],
        _action: "finish",
        _reason: "",
      });
      const premature = await owner.rpc("validate_match_result", { _id: ids["match"] });
      expect(premature.error?.message).toContain("Laporan pertandingan belum disetujui");
      await rpc(verifier, "submit_match_report", {
        _match: ids["match"],
        _summary: "Pertandingan fiktif uji selesai dengan skor satu nol.",
        _incidents: "",
      });
      await rpc(owner, "review_match_report", {
        _match: ids["match"],
        _approve: true,
        _note: "Laporan uji sesuai",
      });
      await rpc(owner, "validate_match_result", { _id: ids["match"] });
      d = await rpc<CompetitionDetailResult>(owner, "competition_detail", {
        _id: ids["competition"],
      });
      expect(d.standings.find((s) => s.registration_id === ids["registration"])?.pts).toBe(3);
      expect(d.standings.find((s) => s.registration_id === ids["registration2"])?.pts).toBe(0);
    }, 30000);
    it("records attendance and qualitative development only for authorized assigned staff", async () => {
      // owner may manage training but development authors must have explicit team assignment
      ids["training"] = await rpc(owner, "create_training_session", {
        _team: ids["team"],
        _title: "Latihan Fiktif Uji",
        _scheduled_at: "2026-12-21T08:00:00+08:00",
        _location: "Lapangan uji",
        _focus: "Kontrol bola",
      });
      const foreign = await rpc(owner, "create_training_session", {
        _team: ids["team2"],
        _title: "Latihan Tim Lain Uji",
        _scheduled_at: "2026-12-22T08:00:00+08:00",
        _location: "",
        _focus: "",
      });
      const denied = await verifier.rpc("set_attendance", {
        _session: foreign,
        _player: ids["child2"],
        _status: "hadir",
      });
      expect(denied.error?.code).toBe("42501");
      await rpc(owner, "set_attendance", {
        _session: ids["training"],
        _player: ids["child"],
        _status: "hadir",
      });
      const d = await rpc(owner, "training_detail", { _id: ids["training"] });
      expect(d.roster[0].attendance).toBe("hadir");
      const noteDenied = await owner.rpc("add_development_note", {
        _player: ids["child"],
        _team: ids["team"],
        _observation: "Catatan perkembangan uji",
        _focus: "",
      });
      expect(noteDenied.error?.message).toContain("ditugaskan");
      const member = await verifier
        .from("memberships")
        .select("id")
        .eq("organization_id", ids["org"]!)
        .eq("role", "COA")
        .eq("status", "active");
      if (!member.data?.length) {
        const inv = await rpc(owner, "invite_staff", {
          _org: ids["org"],
          _email: JSON.parse(readFileSync(root + "/verifier-session.json", "utf8")).email,
          _role: "COA",
          _team: null,
        });
        await rpc(verifier, "respond_invitation", { _id: inv, _accept: true });
      }
      const assigned = await verifier
        .from("staff_assignments")
        .select("id")
        .eq("team_id", ids["team"]!)
        .eq("status", "active");
      if (!assigned.data?.length)
        await rpc(owner, "assign_staff", {
          _team: ids["team"],
          _person: ids["verifier"],
          _role: "COA",
        });
      await rpc(verifier, "add_development_note", {
        _player: ids["child"],
        _team: ids["team"],
        _observation: "Pemain belajar kontrol bola secara bertahap. Catatan fiktif uji.",
        _focus: "Latihan sentuhan pertama",
      });
      const dev = await rpc<DevelopmentResult>(owner, "development_overview");
      expect(
        dev.children.find((p) => p.player_person_id === ids["child"])?.notes.length,
      ).toBeGreaterThanOrEqual(1);
    }, 30000);
    it("requires specific guardian approval for scouting and immediately denies withdrawn consent", async () => {
      await rpc(owner, "set_consent", {
        _player: ids["child"],
        _purpose: "scouting",
        _grant: true,
      });
      ids["scout_request"] = await rpc(verifier, "create_scouting_request", {
        _org: ids["org"],
        _purpose: "Meninjau profil terbatas untuk kegiatan pembinaan fiktif uji.",
        _days: 5,
      });
      await rpc(owner, "review_scouting_request", {
        _id: ids["scout_request"],
        _approve: true,
        _note: "Uji",
      });
      ids["scout_access"] = await rpc(owner, "propose_scouting_player", {
        _request: ids["scout_request"],
        _player: ids["child"],
      });
      const denied = await verifier.rpc("view_scouting_player", { _access: ids["scout_access"] });
      expect(denied.error?.message).toContain("belum disetujui");
      await rpc(owner, "decide_scouting_access", { _id: ids["scout_access"], _approve: true });
      const profile = await rpc(verifier, "view_scouting_player", { _access: ids["scout_access"] });
      expect(profile.football_id).toMatch(/^SFE-/);
      expect(profile.full_name).toBeUndefined();
      expect(profile.birth_date).toBeUndefined();
      await rpc(owner, "set_consent", {
        _player: ids["child"],
        _purpose: "scouting",
        _grant: false,
      });
      const withdrawn = await verifier.rpc("view_scouting_player", {
        _access: ids["scout_access"],
      });
      expect(withdrawn.error?.message).toContain("menarik persetujuan");
    }, 30000);
    it("reconciles invoice and forbids payer/foreign actor marking received payment", async () => {
      const denied = await verifier.rpc("mark_invoice_paid", {
        _id: ids["invoice"],
        _method: "transfer",
        _reference: "UJI-001",
      });
      expect(denied.error?.code).toBe("42501");
      await rpc(owner, "mark_invoice_paid", {
        _id: ids["invoice"],
        _method: "transfer",
        _reference: "UJI-001-FIKTIF",
      });
      const d = await rpc<BillingResult>(owner, "billing_overview");
      expect(d.issued.find((i) => i.id === ids["invoice"])?.status).toBe("paid");
    }, 30000);
    it("masks competition identities after consent withdrawal and stores aggregate analytics without child rows", async () => {
      await rpc(owner, "set_consent", {
        _player: ids["child"],
        _purpose: "kompetisi",
        _grant: false,
      });
      const d = await rpc<CompetitionDetailResult>(owner, "competition_detail", {
        _id: ids["competition"],
      });
      const r = d.registrations.find((row) => row.id === ids["registration"]);
      expect(r?.roster[0]?.full_name).toBeNull();
      expect(r?.roster[0]?.player_person_id).toBeUndefined();
      const a = await rpc(verifier, "association_analytics");
      expect(a.totals.competitions).toBeGreaterThanOrEqual(1);
      expect(a.players).toBeUndefined();
      writeFileSync(root + "/ids.json", JSON.stringify(ids));
    }, 30000);
  },
);
