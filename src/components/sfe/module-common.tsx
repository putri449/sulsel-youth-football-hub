import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Panel, Empty, StatusPill } from "./ui";
import { fmtDateTime, fmtDate } from "@/lib/sfe";
import type { MatchSummary, Invoice } from "@/lib/sfe-data";
export const money = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
export function MatchCards({ matches }: { matches: MatchSummary[] }) {
  return matches.length ? (
    <div className="grid gap-3 md:grid-cols-2">
      {matches.map((m) => (
        <Panel
          key={m.id}
          title={`${m.home_name} vs ${m.away_name}`}
          action={<StatusPill status={m.status} />}
        >
          <p className="text-sm text-muted-foreground">
            {m.round_label} · {fmtDateTime(m.scheduled_at)} WITA ·{" "}
            {m.venue_name ?? "Venue belum dipilih"}
          </p>
          <p className="my-3 text-2xl font-bold">
            {m.home_score} : {m.away_score}
          </p>
          <Button asChild size="sm" variant="outline">
            <Link to="/pertandingan/$id" params={{ id: m.id }}>
              Buka pertandingan
            </Link>
          </Button>
        </Panel>
      ))}
    </div>
  ) : (
    <Empty title="Belum ada pertandingan" />
  );
}
export function InvoiceInfo({ invoice: i }: { invoice: Invoice }) {
  return (
    <>
      <p className="font-bold text-xl">{money(i.amount)}</p>
      <p className="mt-2 text-sm">{i.description}</p>
      <p className="mt-2 text-sm text-muted-foreground">
        {i.party} · Jatuh tempo {fmtDate(i.due_date)}
      </p>
      {i.paid_at && (
        <p className="mt-2 text-sm">
          Lunas {fmtDate(i.paid_at)} · {i.payment_method} · {i.payment_reference}
        </p>
      )}
      {i.status_note && <p className="text-sm mt-2">{i.status_note}</p>}
    </>
  );
}
