import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { MODULES } from "@/lib/sfe-modules";
import {
  pageHead,
  competitionsPageQuery,
  scheduleQuery,
  officialsQuery,
  trainingQuery,
  developmentQuery,
  scoutingQuery,
  associationQuery,
  billingQuery,
} from "@/lib/sfe-data";
import { PageHeader, Panel, Pill } from "@/components/sfe/ui";
import { CompetitionList } from "@/components/sfe/module-competition-list";
import {
  ScheduleModule,
  OfficialsModule,
  TrainingModule,
  DevelopmentModule,
  AssociationModule,
  BillingModule,
} from "@/components/sfe/module-operations";
import { ScoutingModule } from "@/components/sfe/module-scouting";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
export const Route = createFileRoute("/_authenticated/modul/$slug")({
  validateSearch: (s: Record<string, unknown>): { tab?: string; page?: number } => ({
    ...(typeof s["tab"] === "string" ? { tab: s["tab"] } : {}),
    ...(typeof s["page"] === "number" && Number.isFinite(s["page"])
      ? { page: Math.max(1, Math.floor(s["page"])) }
      : {}),
  }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  beforeLoad: ({ params }) => {
    if (!MODULES.some((m) => m.slug === params.slug)) throw notFound();
  },
  loader: async ({ context, params, deps }) => {
    switch (params.slug) {
      case "jadwal":
      case "pertandingan":
        await context.queryClient.ensureQueryData(scheduleQuery);
        break;
      case "wasit":
      case "laporan":
        await context.queryClient.ensureQueryData(officialsQuery);
        break;
      case "latihan":
        await context.queryClient.ensureQueryData(trainingQuery);
        break;
      case "perkembangan":
        await context.queryClient.ensureQueryData(developmentQuery);
        break;
      case "scouting":
        await context.queryClient.ensureQueryData(scoutingQuery);
        break;
      case "asosiasi":
        await context.queryClient.ensureQueryData(associationQuery);
        break;
      case "billing":
        await context.queryClient.ensureQueryData(billingQuery);
        break;
      default:
        await context.queryClient.ensureQueryData(competitionsPageQuery(deps.page));
    }
  },
  head: ({ params }) => pageHead(MODULES.find((m) => m.slug === params.slug)?.title ?? "Modul SFE"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Module,
});
function Module() {
  const { slug } = Route.useParams();
  const m = MODULES.find((m) => m.slug === slug)!;
  return (
    <div className="space-y-5">
      <Link to="/modul" className="text-sm font-semibold text-primary">
        ← Semua modul
      </Link>
      <PageHeader
        title={m.title}
        subtitle={m.description}
        action={<Pill tone="success">Data nyata</Pill>}
      />
      {slug === "jadwal" || slug === "pertandingan" ? (
        <ScheduleModule />
      ) : slug === "wasit" ? (
        <OfficialsModule />
      ) : slug === "laporan" ? (
        <OfficialsModule reports />
      ) : slug === "latihan" ? (
        <TrainingModule />
      ) : slug === "perkembangan" ? (
        <DevelopmentModule />
      ) : slug === "scouting" ? (
        <ScoutingModule />
      ) : slug === "asosiasi" ? (
        <AssociationModule />
      ) : slug === "billing" ? (
        <BillingModule />
      ) : (
        <CompetitionList slug={slug} />
      )}
      <Panel title="Alur & perlindungan">
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-primary">
            Lihat alur operasional
          </summary>
          <ol className="list-decimal pl-5 mt-3 space-y-2 text-sm">
            {m.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </details>
      </Panel>
    </div>
  );
}
