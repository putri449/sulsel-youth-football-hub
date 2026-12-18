import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type RpcResult = { data: unknown; error: { message: string } | null };
const rawRpc = supabase.rpc.bind(supabase) as unknown as (
  fn: string,
  args?: Record<string, unknown>,
) => PromiseLike<RpcResult>;

/** Calls a backend workflow and throws its (Indonesian) message on failure. */
export async function rpc<T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await rawRpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export async function unwrap<T>(
  p: PromiseLike<{ data: T | null; error: { message: string } | null }>,
): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}

export function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "Terjadi kesalahan. Coba lagi.";
}

export interface Me {
  person: {
    id: string;
    registration_status: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    birth_date: string | null;
    regency: string | null;
  };
  platform_roles: string[];
  memberships: {
    id: string;
    organization_id: string;
    role: string;
    org_name: string;
    org_type: string;
    org_status: string;
  }[];
  team_assignments: {
    id: string;
    team_id: string;
    team_name: string;
    organization_id: string;
    org_name: string;
    role: string;
  }[];
  official_assignments_count: number;
  children_count: number;
  pending_invitations: number;
  unread_notifications: number;
}

export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async () => {
    const [me, official_assignments_count] = await Promise.all([
      rpc<Omit<Me, "official_assignments_count">>("bootstrap_me"),
      rpc<number>("my_officiating_count"),
    ]);
    return { ...me, official_assignments_count };
  },
  staleTime: 30_000,
});

export const REGENCIES = [
  "Kota Makassar",
  "Kota Parepare",
  "Kota Palopo",
  "Kab. Gowa",
  "Kab. Maros",
  "Kab. Takalar",
  "Kab. Jeneponto",
  "Kab. Bantaeng",
  "Kab. Bulukumba",
  "Kab. Kepulauan Selayar",
  "Kab. Sinjai",
  "Kab. Bone",
  "Kab. Soppeng",
  "Kab. Wajo",
  "Kab. Sidenreng Rappang",
  "Kab. Pinrang",
  "Kab. Enrekang",
  "Kab. Luwu",
  "Kab. Luwu Utara",
  "Kab. Luwu Timur",
  "Kab. Tana Toraja",
  "Kab. Toraja Utara",
  "Kab. Barru",
  "Kab. Pangkajene dan Kepulauan",
] as const;

export const ORG_TYPES: Record<string, string> = {
  ssb: "SSB",
  klub: "Klub",
  akademi: "Akademi",
  eo: "Penyelenggara Event",
  asosiasi: "Asosiasi",
};

export const ROLE_NAMES: Record<string, string> = {
  PUB: "Pengunjung Publik",
  USER: "Pengguna Dewasa Terdaftar",
  PAR: "Orang Tua / Wali",
  PLY: "Pemain",
  OWN: "Pemilik Organisasi",
  OADM: "Admin Organisasi",
  COA: "Pelatih",
  TST: "Staf / Manajer Tim",
  EOA: "Admin Penyelenggara Event",
  REF: "Wasit",
  AST: "Admin Asosiasi",
  ASV: "Peninjau Asosiasi",
  SCT: "Pemandu Bakat",
  SUP: "Dukungan SFE",
  VER: "Verifier SFE",
  PAD: "Admin Platform SFE",
  GOV: "Petugas Privasi & Safeguarding",
  FIN: "Operator Keuangan",
  AUD: "Auditor Internal",
};

export type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const STATUS: Record<string, [string, Tone]> = {
  published: ["Dipublikasikan", "success"],
  registration_open: ["Pendaftaran dibuka", "success"],
  registration_closed: ["Pendaftaran ditutup", "neutral"],
  ongoing: ["Berlangsung", "info"],
  cancelled: ["Dibatalkan", "danger"],
  needs_correction: ["Perlu perbaikan", "warning"],
  scheduled: ["Terjadwal", "info"],
  live: ["Berlangsung", "success"],
  finished: ["Selesai · Belum disahkan", "warning"],
  validated: ["Disahkan", "success"],
  postponed: ["Ditunda", "warning"],
  assigned: ["Menunggu jawaban", "warning"],
  removed: ["Dicabut", "neutral"],
  planned: ["Direncanakan", "info"],
  done: ["Selesai", "success"],
  pending_guardian: ["Menunggu keputusan wali", "warning"],
  forwarded: ["Diteruskan kepada wali", "info"],
  issued: ["Belum dibayar", "warning"],
  paid: ["Lunas", "success"],
  void: ["Dibatalkan", "neutral"],
  hadir: ["Hadir", "success"],
  izin: ["Izin", "info"],
  sakit: ["Sakit", "warning"],
  alpa: ["Alpa", "neutral"],
  // organisasi
  draft: ["Draf", "neutral"],
  submitted: ["Diajukan", "info"],
  under_review: ["Sedang ditinjau", "info"],
  verified: ["Terverifikasi", "success"],
  rejected: ["Ditolak", "danger"],
  suspended: ["Ditangguhkan", "danger"],
  // wali
  pending: ["Menunggu", "warning"],
  verification_required: ["Perlu verifikasi", "warning"],
  revoked: ["Dicabut", "danger"],
  expired: ["Kedaluwarsa", "neutral"],
  disputed: ["Disengketakan", "danger"],
  // consent
  granted: ["Disetujui", "success"],
  denied: ["Tidak disetujui", "neutral"],
  withdrawn: ["Ditarik", "danger"],
  superseded: ["Diganti", "neutral"],
  not_requested: ["Belum diminta", "neutral"],
  // afiliasi & umum
  requested: ["Diajukan", "info"],
  pending_review: ["Menunggu tinjauan", "warning"],
  active: ["Aktif", "success"],
  ended: ["Berakhir", "neutral"],
  archived: ["Diarsipkan", "neutral"],
  // dokumen
  uploaded: ["Diunggah", "neutral"],
  // kasus
  in_review: ["Sedang ditangani", "info"],
  completed: ["Selesai", "success"],
  approved: ["Disetujui", "success"],
  closed: ["Ditutup", "neutral"],
  accepted: ["Diterima", "success"],
  declined: ["Ditolak", "neutral"],
};

export function statusInfo(status: string): { label: string; tone: Tone } {
  const s = STATUS[status];
  return s ? { label: s[0], tone: s[1] } : { label: status, tone: "neutral" };
}

export const POSITIONS: Record<string, string> = {
  GK: "Penjaga gawang",
  DF: "Bek",
  MF: "Gelandang",
  FW: "Penyerang",
};

export const RELATIONS: Record<string, string> = { ayah: "Ayah", ibu: "Ibu", wali: "Wali sah" };

export const PRIVACY_TYPES: Record<string, string> = {
  access: "Akses / salinan data",
  correction: "Koreksi data",
  restriction: "Pembatasan pemrosesan",
  erasure: "Penghapusan data",
};

export const FIELD_NAMES: Record<string, string> = {
  full_name: "Nama lengkap",
  birth_date: "Tanggal lahir",
  gender: "Jenis kelamin",
  regency: "Kabupaten/Kota",
  name: "Nama organisasi",
  org_type: "Tipe organisasi",
};

const dFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
const dtFmt = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
export function fmtDate(v: string | null | undefined): string {
  return v ? dFmt.format(new Date(v)) : "—";
}
export function fmtDateTime(v: string | null | undefined): string {
  return v ? dtFmt.format(new Date(v)) : "—";
}
export function ageOf(birthDate: string | null | undefined): number | null {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate()))
    a--;
  return a;
}

// ---------- ruang kerja (peran aktif) ----------
export type WorkspaceKind =
  | "account"
  | "wali"
  | "org"
  | "pelatih"
  | "official"
  | "verifier"
  | "association"
  | "platform"
  | "scout";
export interface Workspace {
  key: string;
  kind: WorkspaceKind;
  label: string;
  hint: string;
  orgId?: string;
}

export const onboardingDismissedKey = (personId: string) => `sfe.onboarding.${personId}`;

export function workspacesOf(me: Me): Workspace[] {
  const list: Workspace[] = [];
  if (me.children_count > 0) {
    list.push({
      key: "wali",
      kind: "wali",
      label: "Orang tua / Wali",
      hint: "Anak, persetujuan, dan jadwal",
    });
  }
  const seen = new Set<string>();
  for (const m of me.memberships) {
    if ((m.role === "OWN" || m.role === "OADM") && !seen.has(m.organization_id)) {
      seen.add(m.organization_id);
      list.push({
        key: `org:${m.organization_id}`,
        kind: "org",
        label: m.org_name,
        hint: `${m.org_type === "eo" ? ROLE_NAMES["EOA"] : ROLE_NAMES[m.role]} · ${ORG_TYPES[m.org_type] ?? m.org_type}`,
        orgId: m.organization_id,
      });
    }
  }
  if (me.memberships.some((m) => m.role === "COA" || m.role === "TST")) {
    list.push({
      key: "pelatih",
      kind: "pelatih",
      label: "Pelatih / Staf tim",
      hint: "Tim yang ditugaskan",
    });
  }
  if (me.official_assignments_count > 0) {
    list.push({
      key: "official",
      kind: "official",
      label: "Perangkat pertandingan",
      hint: "Penugasan dan laporan pertandingan",
    });
  }
  if (me.platform_roles.includes("VER")) {
    list.push({
      key: "verifier",
      kind: "verifier",
      label: "Verifier SFE",
      hint: "Antrean verifikasi",
    });
  }
  if (me.platform_roles.some((r) => ["PAD", "GOV", "AUD", "FIN"].includes(r))) {
    list.push({
      key: "platform",
      kind: "platform",
      label: "Operasional platform",
      hint: "Peran, privasi, audit",
    });
  }
  if (me.platform_roles.some((r) => ["AST", "ASV"].includes(r))) {
    list.push({
      key: "association",
      kind: "association",
      label: "Asosiasi",
      hint: "Analitik pembinaan agregat",
    });
  }
  if (me.platform_roles.includes("SCT"))
    list.push({
      key: "scout",
      kind: "scout",
      label: "Pemandu bakat",
      hint: "Akses terbatas atas keputusan wali",
    });
  if (list.length === 0) {
    list.push({
      key: "account",
      kind: "account",
      label: "Akun SFE",
      hint: "Pilih alur penggunaan SFE",
    });
  }
  return list;
}

/** Semua kode peran (dari katalog 19 peran) yang saat ini dipegang akun. */
export function heldRoles(me: Me): string[] {
  const s = new Set<string>(["USER"]);
  if (me.children_count > 0) s.add("PAR");
  if (me.official_assignments_count > 0) s.add("REF");
  for (const m of me.memberships) {
    s.add(m.role);
    if (m.org_type === "eo" && (m.role === "OWN" || m.role === "OADM")) s.add("EOA");
  }
  for (const r of me.platform_roles) s.add(r);
  return [...s];
}

/** First workspace depends on assigned roles; a valid explicitly saved choice wins. */
export function defaultWorkspaceKey(me: Me, saved?: string | null): string {
  const spaces = workspacesOf(me);
  if (saved && spaces.some((w) => w.key === saved)) return saved;
  if (me.platform_roles.some((r) => ["PAD", "GOV", "AUD", "FIN"].includes(r))) return "platform";
  if (me.platform_roles.some((r) => ["AST", "ASV"].includes(r))) return "association";
  if (me.platform_roles.includes("VER")) return "verifier";
  if (me.platform_roles.includes("SCT")) return "scout";
  if (me.children_count > 0) return "wali";
  return (
    spaces.find((w) => w.kind === "org")?.key ??
    spaces.find((w) => w.kind === "pelatih")?.key ??
    "account"
  );
}
