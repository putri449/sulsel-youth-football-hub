import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "./sfe";
/** Spreadsheet formula injection protection, even after leading whitespace. */
export function csvCell(v: unknown): string {
  let s = String(v ?? "");
  if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function csvText(headers: string[], rows: unknown[][]): string {
  return "\uFEFF" + [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}
export function downloadCsv(name: string, headers: string[], rows: unknown[][]) {
  const url = URL.createObjectURL(
    new Blob([csvText(headers, rows)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadJson(name: string, value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
export async function exportOrganizations() {
  const rows: unknown[][] = [];
  let cursor: string | null = null;
  for (;;) {
    let q = supabase
      .from("organizations")
      .select("id,name,org_type,regency,verified_at")
      .eq("status", "verified")
      .order("id")
      .limit(300);
    if (cursor) q = q.gt("id", cursor);
    const page = await unwrap(q);
    if (!page.length) break;
    rows.push(...page.map((r) => [r.name, r.org_type, r.regency, r.verified_at]));
    cursor = page[page.length - 1]!.id;
  }
  downloadCsv(
    "SFE-organisasi-terverifikasi.csv",
    ["Nama organisasi", "Jenis", "Kabupaten/Kota", "Tanggal verifikasi"],
    rows,
  );
}
export function exportTrainingAttendance(
  rows: {
    child_name: string;
    team_name: string;
    scheduled_at: string;
    attendance: string | null;
  }[],
  period: "monthly" | "semester",
) {
  const groups = new Map<
    string,
    {
      child_name: string;
      team_name: string;
      period: string;
      hadir: number;
      izin: number;
      sakit: number;
      alpa: number;
      total: number;
    }
  >();

  for (const row of rows) {
    if (!row.attendance || row.attendance === "not_requested") continue;
    const date = new Date(row.scheduled_at);
    if (Number.isNaN(date.getTime())) continue;

    const month = date.getMonth() + 1;
    const periodLabel =
      period === "monthly"
        ? `${date.getFullYear()}-${String(month).padStart(2, "0")}`
        : `${date.getFullYear()} Semester ${month <= 6 ? 1 : 2}`;
    const key = `${row.child_name}\u001f${row.team_name}\u001f${periodLabel}`;
    const item = groups.get(key) ?? {
      child_name: row.child_name,
      team_name: row.team_name,
      period: periodLabel,
      hadir: 0,
      izin: 0,
      sakit: 0,
      alpa: 0,
      total: 0,
    };

    if (row.attendance === "hadir") item.hadir++;
    if (row.attendance === "izin") item.izin++;
    if (row.attendance === "sakit") item.sakit++;
    if (row.attendance === "alpa") item.alpa++;
    item.total++;
    groups.set(key, item);
  }

  const output = [...groups.values()].sort((a, b) =>
    `${a.child_name}${a.team_name}${a.period}`.localeCompare(
      `${b.child_name}${b.team_name}${b.period}`,
    ),
  );
  downloadCsv(
    `SFE-rekap-kehadiran-${period}.csv`,
    ["Periode", "Nama anak", "Tim", "Hadir", "Izin", "Sakit", "Alpa", "Total", "Persentase hadir"],
    output.map((item) => [
      item.period,
      item.child_name,
      item.team_name,
      item.hadir,
      item.izin,
      item.sakit,
      item.alpa,
      item.total,
      `${item.total ? ((item.hadir / item.total) * 100).toFixed(1) : "0.0"}%`,
    ]),
  );
}
export async function exportAudit() {
  const rows: unknown[][] = [];
  let cursor: number | null = null;
  for (;;) {
    let q = supabase
      .from("audit_logs")
      .select("id,created_at,action,actor_name,resource_type,outcome")
      .order("id")
      .limit(300);
    if (cursor !== null) q = q.gt("id", cursor);
    const page = await unwrap(q);
    if (!page.length) break;
    rows.push(
      ...page.map((r) => [r.created_at, r.action, r.actor_name, r.resource_type, r.outcome]),
    );
    cursor = page[page.length - 1]!.id;
  }
  downloadCsv("SFE-audit.csv", ["Waktu", "Aktivitas", "Pelaku", "Jenis sumber", "Hasil"], rows);
}
