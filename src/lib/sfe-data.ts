import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { rpc, unwrap } from "./sfe";

export const pageSearch = (s: Record<string, unknown>): { page?: number } =>
  typeof s["page"] === "number" ? { page: Math.max(1, Math.floor(s["page"])) } : {};
export const pageHead = (
  title: string,
  description = "Kelola ekosistem sepakbola usia dini Sulawesi Selatan dengan aman.",
) => ({
  meta: [
    { title: `${title} — SFE` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} — SFE` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ],
});
export const childrenQuery = (page = 1) =>
  queryOptions({
    queryKey: ["children", page],
    queryFn: async () => {
      const relationships = await unwrap(
        supabase
          .from("guardian_relationships")
          .select("*")
          .order("created_at", { ascending: false })
          .order("id")
          .range((page - 1) * 30, page * 30 - 1),
      );
      const ids = relationships.map((r) => r.player_person_id);
      const persons = ids.length
        ? await unwrap(supabase.from("persons").select("*").in("id", ids))
        : [];
      const profiles = ids.length
        ? await unwrap(supabase.from("player_profiles").select("*").in("person_id", ids))
        : [];
      return relationships.map((r) => ({
        relationship: r,
        person: persons.find((p) => p.id === r.player_person_id),
        profile: profiles.find((p) => p.person_id === r.player_person_id),
      }));
    },
  });
export const childQuery = (id: string) =>
  queryOptions({
    queryKey: ["child", id],
    queryFn: async () => {
      const [
        person,
        profile,
        relations,
        consents,
        purposes,
        history,
        affiliations,
        rosters,
        docs,
        corrections,
      ] = await Promise.all([
        unwrap<Tables<"persons"> | null>(
          supabase.from("persons").select("*").eq("id", id).maybeSingle(),
        ),
        unwrap<Tables<"player_profiles"> | null>(
          supabase.from("player_profiles").select("*").eq("person_id", id).maybeSingle(),
        ),
        unwrap(supabase.from("guardian_relationships").select("*").eq("player_person_id", id)),
        unwrap(supabase.from("consent_records").select("*").eq("player_person_id", id)),
        unwrap(supabase.from("consent_purposes").select("*").order("sort_order")),
        unwrap(
          supabase
            .from("consent_history")
            .select("*")
            .eq("player_person_id", id)
            .order("id", { ascending: false })
            .limit(50),
        ),
        unwrap(
          supabase
            .from("affiliations")
            .select("*, organizations(name)")
            .eq("player_person_id", id)
            .order("created_at", { ascending: false })
            .order("id")
            .limit(50),
        ),
        unwrap(
          supabase
            .from("roster_entries")
            .select("*, teams(name)")
            .eq("player_person_id", id)
            .order("valid_from", { ascending: false })
            .order("id")
            .limit(50),
        ),
        unwrap(
          supabase
            .from("documents")
            .select("*")
            .eq("subject_type", "guardian_relationship")
            .order("created_at", { ascending: false })
            .order("id")
            .limit(100),
        ),
        unwrap(
          supabase
            .from("correction_requests")
            .select("*")
            .eq("subject_id", id)
            .order("created_at", { ascending: false })
            .order("id")
            .limit(30),
        ),
      ]);
      if (!person || !profile) throw notFound();
      return {
        person,
        profile,
        relations,
        consents,
        purposes,
        history,
        affiliations,
        rosters,
        docs: docs.filter((d) => relations.some((r) => r.id === d.subject_id)),
        corrections,
      };
    },
  });
export const organizationsQuery = (page = 1) =>
  queryOptions({
    queryKey: ["organizations", page],
    queryFn: () =>
      unwrap(
        supabase
          .from("organizations")
          .select("*")
          .order("name")
          .order("id")
          .range((page - 1) * 30, page * 30 - 1),
      ),
  });
export const invitationQuery = queryOptions({
  queryKey: ["invitations"],
  queryFn: () =>
    rpc<
      { id: string; role: string; org_name: string; team_name: string | null; expires_at: string }[]
    >("my_invitations"),
});
export interface OrgPlayer {
  affiliation_id: string;
  status: string;
  player_person_id: string;
  full_name: string;
  football_id: string;
  birth_year: number;
  guardian_name: string;
  guardian_verified: boolean;
  consent_membership: boolean;
  review_note: string | null;
  end_reason: string | null;
  teams: { roster_id: string; team_id: string; team_name: string; jersey_number: number | null }[];
}
export interface OrgMember {
  membership_id: string;
  person_id: string;
  full_name: string;
  email: string;
  role: string;
  status: string;
  teams: { assignment_id: string; team_id: string; team_name: string }[];
}
export const orgQuery = (id: string) =>
  queryOptions({
    queryKey: ["organization", id],
    queryFn: async () => {
      const org = await unwrap<Tables<"organizations"> | null>(
        supabase.from("organizations").select("*").eq("id", id).maybeSingle(),
      );
      if (!org) throw notFound();
      const me = await rpc<{
        person: { id: string };
        memberships: { organization_id: string; role: string }[];
      }>("bootstrap_me");
      const manage = me.memberships.some(
        (m) => m.organization_id === id && ["OWN", "OADM"].includes(m.role),
      );
      const [teams, groups, docs, reviews, players, members, invites] = await Promise.all([
        unwrap(
          supabase
            .from("teams")
            .select("*, age_groups(code)")
            .eq("organization_id", id)
            .order("name")
            .order("id")
            .limit(100),
        ),
        unwrap(supabase.from("age_groups").select("*").order("sort_order")),
        unwrap(
          supabase
            .from("documents")
            .select("*")
            .eq("organization_id", id)
            .order("created_at", { ascending: false })
            .order("id")
            .limit(100),
        ),
        unwrap(
          supabase
            .from("organization_reviews")
            .select("*")
            .eq("organization_id", id)
            .order("id", { ascending: false })
            .limit(50),
        ),
        manage ? rpc<OrgPlayer[]>("org_players", { _org: id }) : [],
        manage ? rpc<OrgMember[]>("org_members", { _org: id }) : [],
        manage
          ? unwrap(
              supabase
                .from("staff_invitations")
                .select("*")
                .eq("organization_id", id)
                .order("created_at", { ascending: false })
                .order("id")
                .limit(50),
            )
          : [],
      ]);
      return { org, manage, teams, groups, docs, reviews, players, members, invites };
    },
  });
export interface TeamDetail {
  team: {
    id: string;
    name: string;
    organization_id: string;
    org_name: string;
    age_group: string;
    max_age: number;
    season_year: number;
    status: string;
  };
  can_manage: boolean;
  roster: {
    roster_id: string;
    player_person_id: string;
    full_name: string;
    football_id: string;
    birth_year: number;
    position: string;
    jersey_number: number | null;
    since: string;
  }[];
  staff: { assignment_id: string; person_id: string; full_name: string; role: string }[];
  eligible_players: {
    player_person_id: string;
    full_name: string;
    football_id: string;
    birth_year: number;
    guardian_verified: boolean;
    consent_membership: boolean;
  }[];
  available_staff: { person_id: string; full_name: string; role: string }[];
}
export const teamQuery = (id: string) =>
  queryOptions({
    queryKey: ["team", id],
    queryFn: () => rpc<TeamDetail>("team_detail", { _team: id }),
  });
export const coachQuery = (id: string) =>
  queryOptions({
    queryKey: ["coach", id],
    queryFn: async () => ({
      profile: await unwrap<Tables<"coach_profiles"> | null>(
        supabase.from("coach_profiles").select("*").eq("person_id", id).maybeSingle(),
      ),
      docs: await unwrap(
        supabase
          .from("documents")
          .select("*")
          .eq("subject_type", "coach_credential")
          .eq("subject_id", id)
          .order("created_at", { ascending: false })
          .order("id")
          .limit(50),
      ),
    }),
  });
export const notificationsQuery = (page = 1) =>
  queryOptions({
    queryKey: ["notifications", page],
    queryFn: () =>
      unwrap(
        supabase
          .from("notifications")
          .select("*")
          .order("created_at", { ascending: false })
          .order("id")
          .range((page - 1) * 30, page * 30 - 1),
      ),
  });
export const profileQuery = queryOptions({
  queryKey: ["profile-records"],
  queryFn: async () => ({
    privacy: await unwrap(
      supabase
        .from("privacy_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(50),
    ),
    corrections: await unwrap(
      supabase
        .from("correction_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(50),
    ),
    audit: await unwrap(
      supabase.from("audit_logs").select("*").order("id", { ascending: false }).limit(50),
    ),
  }),
});
export type Row<
  K extends keyof import("@/integrations/supabase/types").Database["public"]["Tables"],
> = Tables<K>;
export interface VerifyOrg {
  id: string;
  name: string;
  org_type: string;
  regency: string;
  status: string;
  applicant_name: string;
  documents: { id: string; title: string; doc_type: string; status: string }[];
}
export interface VerifyGuardian {
  id: string;
  guardian_name: string;
  relation_type: string;
  child_name: string;
  child_birth_year: number;
  documents: { id: string; title: string; doc_type: string; status: string }[];
}
export interface VerifyCorrection {
  id: string;
  case_number: string;
  subject_name: string;
  field_name: string;
  current_value: string;
  proposed_value: string;
  reason: string;
  requester_name: string;
}
export interface VerifyQueue {
  organizations: VerifyOrg[];
  verified_organizations: VerifyOrg[];
  guardians: VerifyGuardian[];
  credentials: (Tables<"documents"> & { owner_name: string })[];
  corrections: VerifyCorrection[];
}
export const verifierQuery = queryOptions({
  queryKey: ["verifier"],
  queryFn: () => rpc<VerifyQueue>("verifier_queue"),
});
export interface PlatformOverview {
  roles: {
    id: string;
    full_name: string;
    email: string;
    role: string;
    status: string;
    reason: string;
  }[];
  invites: { id: string; email: string; role: string }[];
  stats: {
    accounts: number;
    players: number;
    teams: number;
    active_rosters: number;
    organizations: Record<string, number>;
  };
}
export interface GovQueue {
  privacy: (Tables<"privacy_requests"> & { requester_name: string; for_child: boolean })[];
  safeguarding: (Tables<"safeguarding_reports"> & { org_name: string })[];
}
export const platformQuery = queryOptions({
  queryKey: ["platform"],
  queryFn: async () => {
    const me = await rpc<{ platform_roles: string[] }>("bootstrap_me");
    return {
      overview: me.platform_roles.some((r) => ["PAD", "AUD"].includes(r))
        ? await rpc<PlatformOverview>("platform_overview")
        : null,
      gov: me.platform_roles.includes("GOV") ? await rpc<GovQueue>("gov_queue") : null,
      audit: me.platform_roles.some((r) => ["PAD", "AUD", "GOV"].includes(r))
        ? await unwrap(
            supabase.from("audit_logs").select("*").order("id", { ascending: false }).limit(50),
          )
        : [],
    };
  },
});
export const reportsQuery = queryOptions({
  queryKey: ["reports"],
  queryFn: () =>
    unwrap(
      supabase
        .from("safeguarding_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(50),
    ),
});

// Operational modules. Projections are caller-scoped in Lovable Cloud.
export interface CompetitionSummary {
  id: string;
  name: string;
  regency: string;
  location: string | null;
  start_date: string;
  end_date: string;
  status: string;
  org_name: string;
  mine: boolean;
  categories: string[];
  teams: number;
  my_registrations: number;
}
export interface CompetitionList {
  total: number;
  organizer_orgs: { id: string; name: string }[];
  items: CompetitionSummary[];
}
export interface Category {
  id: string;
  age_group: string;
  max_age: number;
  format: string;
  max_teams: number;
  min_players: number;
  fee_amount: number;
  approved: number;
  cutoff_date: string;
}
export interface SnapshotPlayer {
  player_person_id?: string;
  full_name: string | null;
  football_id: string | null;
  birth_year: number | null;
  jersey_number: number | null;
  age_ok: boolean;
  guardian_ok: boolean;
  consent_ok: boolean;
  eligible: boolean;
}
export interface MatchSummary {
  id: string;
  category_id: string;
  round_label: string;
  scheduled_at: string;
  venue_name: string | null;
  status: string;
  home_name: string;
  away_name: string;
  home_score: number;
  away_score: number;
}
export interface CompetitionDetail {
  competition: {
    id: string;
    name: string;
    regency: string;
    location: string | null;
    start_date: string;
    end_date: string;
    description: string | null;
    regulation_text: string | null;
    regulation_version: number;
    status: string;
    organization_id: string;
    org_name: string;
    points_win: number;
    points_draw: number;
    rules_confirmed: boolean;
  };
  can_manage: boolean;
  categories: Category[];
  registrations: {
    id: string;
    category_id: string;
    team_id: string;
    age_group: string;
    team_name: string;
    org_name: string;
    status: string;
    eligibility_ok: boolean;
    decision_note: string | null;
    mine: boolean;
    created_at: string;
    roster: SnapshotPlayer[];
  }[];
  teams: { registration_id: string; category_id: string; team_name: string; org_name: string }[];
  my_teams: { team_id: string; team_name: string; age_group: string; org_name: string }[];
  matches: MatchSummary[];
  standings: {
    category_id: string;
    registration_id: string;
    team_name: string;
    played: number;
    win: number;
    draw: number;
    loss: number;
    gf: number;
    ga: number;
    pts: number;
    h2h_pts: number;
    yellow_cards: number;
    red_cards: number;
  }[];
  venues: { id: string; name: string; address: string | null; regency: string | null }[];
}
export interface MatchDetail {
  match: {
    id: string;
    competition_id: string;
    competition: string;
    round_label: string;
    scheduled_at: string;
    status: string;
    home_score: number;
    away_score: number;
    change_note: string | null;
    venue_id: string | null;
    venue_name: string | null;
    venue_address: string | null;
    home_name: string;
    away_name: string;
    age_group: string;
  };
  can_manage: boolean;
  can_record: boolean;
  events: {
    id: string;
    side: string;
    kind: string;
    minute: number | null;
    jersey_number: number | null;
    note: string | null;
    voided: boolean;
    void_reason: string | null;
  }[];
  officials: { id: string; name: string; role: string; status: string; mine: boolean }[];
  report: {
    status: string;
    summary: string;
    incidents: string | null;
    review_note: string | null;
    author: string;
    updated_at: string;
  } | null;
  report_status: string | null;
  lineups: {
    home: { jersey_number: number | null; full_name: string | null }[];
    away: { jersey_number: number | null; full_name: string | null }[];
  } | null;
  venues: { id: string; name: string }[];
}
export interface Schedule {
  matches: (Omit<MatchSummary, "scheduled_at" | "category_id"> & {
    at: string;
    competition: string;
  })[];
  trainings: {
    id: string;
    at: string;
    status: string;
    title: string;
    team_name: string;
    location: string | null;
    can_open: boolean;
  }[];
}
export interface OfficialOverview {
  assignments: {
    id: string;
    match_id: string;
    role: string;
    status: string;
    scheduled_at: string;
    match_status: string;
    competition: string;
    home_name: string;
    away_name: string;
    venue_name: string | null;
    report_status: string | null;
  }[];
  managed: {
    match_id: string;
    scheduled_at: string;
    match_status: string;
    competition: string;
    home_name: string;
    away_name: string;
    report_status: string | null;
    officials: { id: string; name: string; role: string; status: string }[];
  }[];
}
export interface TrainingOverview {
  teams: { team_id: string; team_name: string; org_name: string }[];
  sessions: {
    id: string;
    team_name: string;
    title: string;
    scheduled_at: string;
    location: string | null;
    focus: string | null;
    status: string;
    present: number;
    recorded: number;
  }[];
  children: {
    id: string;
    child_name: string;
    team_name: string;
    title: string;
    scheduled_at: string;
    location: string | null;
    status: string;
    notes: string | null;
    attendance: string | null;
  }[];
}
export interface TrainingDetail {
  session: {
    id: string;
    team_id: string;
    team_name: string;
    title: string;
    scheduled_at: string;
    location: string | null;
    focus: string | null;
    notes: string | null;
    status: string;
  };
  roster: {
    player_person_id: string;
    full_name: string;
    jersey_number: number | null;
    consent: boolean;
    attendance: string | null;
  }[];
}
export interface DevelopmentNote {
  id: string;
  created_at: string;
  observation: string;
  focus: string | null;
  author: string;
  team_name?: string;
}
export interface DevelopmentOverview {
  players: {
    player_person_id: string;
    full_name: string;
    team_id: string;
    team_name: string;
    consent: boolean;
    notes: DevelopmentNote[];
  }[];
  children: {
    player_person_id: string;
    full_name: string;
    consent: boolean;
    notes: DevelopmentNote[];
    attendance: Record<string, number>;
  }[];
}
export interface ScoutAccess {
  id: string;
  status: string;
  expires_at: string | null;
  player_name?: string;
}
export interface ScoutRequest {
  id: string;
  org_name: string;
  purpose: string;
  valid_days: number;
  status: string;
  review_note: string | null;
  created_at: string;
  accesses: ScoutAccess[];
}
export interface ScoutingOverview {
  is_scout: boolean;
  organizations: { id: string; name: string; regency: string }[];
  my_requests: ScoutRequest[];
  incoming: (ScoutRequest & {
    scout_name: string;
    scout_email: string;
    candidates: { player_person_id: string; full_name: string }[];
  })[];
  guardian: {
    id: string;
    child_name: string;
    scout_name: string;
    org_name: string;
    purpose: string;
    valid_days: number;
    status: string;
    expires_at: string | null;
  }[];
}
export interface ScoutProfile {
  football_id: string;
  birth_year: number;
  position: string | null;
  dominant_foot: string | null;
  org_name: string;
  teams: string[];
  expires_at: string;
}
export interface AnalyticsOverview {
  totals: Record<string, number>;
  orgs_by_regency: { label: string; n: number }[];
  orgs_by_type: { label: string; n: number }[];
  teams_by_age: { label: string; n: number }[];
  players_by_regency: { label: string; n: number | null }[];
  players_by_birth_year: { label: string; n: number | null }[];
  competitions_by_status: { label: string; n: number }[];
}
export interface Invoice {
  id: string;
  number: string;
  description: string;
  amount: number;
  status: string;
  due_date: string;
  paid_at: string | null;
  payment_method: string | null;
  payment_reference: string | null;
  status_note: string | null;
  party: string;
}
export interface BillingOverview {
  issued: Invoice[];
  payable: Invoice[];
  summary: {
    count: number;
    issued_total: number;
    paid_total: number;
    outstanding: number;
    overdue: number;
  } | null;
}
export const competitionsPageQuery = (page = 1) =>
  queryOptions({
    queryKey: ["competitions", page],
    queryFn: () => rpc<CompetitionList>("competitions_page", { _page: page }),
  });
export const competitionsQuery = competitionsPageQuery();
export const competitionQuery = (id: string) =>
  queryOptions({
    queryKey: ["competition", id],
    queryFn: () => rpc<CompetitionDetail>("competition_detail", { _id: id }),
  });
export const matchQuery = (id: string) =>
  queryOptions({
    queryKey: ["match", id],
    queryFn: () => rpc<MatchDetail>("match_detail", { _id: id }),
  });
export const scheduleQuery = queryOptions({
  queryKey: ["schedule"],
  queryFn: () => rpc<Schedule>("my_schedule"),
});
export const officialsQuery = queryOptions({
  queryKey: ["officials"],
  queryFn: () => rpc<OfficialOverview>("my_officiating"),
});
export const trainingQuery = queryOptions({
  queryKey: ["training"],
  queryFn: () => rpc<TrainingOverview>("training_overview"),
});
export const trainingDetailQuery = (id: string) =>
  queryOptions({
    queryKey: ["training-detail", id],
    queryFn: () => rpc<TrainingDetail>("training_detail", { _id: id }),
  });
export const developmentQuery = queryOptions({
  queryKey: ["development"],
  queryFn: () => rpc<DevelopmentOverview>("development_overview"),
});
export const scoutingQuery = queryOptions({
  queryKey: ["scouting"],
  queryFn: () => rpc<ScoutingOverview>("scouting_overview"),
});
export const associationQuery = queryOptions({
  queryKey: ["association"],
  queryFn: () => rpc<AnalyticsOverview>("association_analytics"),
});
export const billingQuery = queryOptions({
  queryKey: ["billing"],
  queryFn: () => rpc<BillingOverview>("billing_overview"),
});
