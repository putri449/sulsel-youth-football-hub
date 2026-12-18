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
