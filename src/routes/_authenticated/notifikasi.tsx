import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell } from "lucide-react";
import { notificationsQuery, pageSearch, pageHead } from "@/lib/sfe-data";
import { fmtDateTime, unwrap, errMsg } from "@/lib/sfe";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, Panel, Empty, Pill } from "@/components/sfe/ui";
import { Button } from "@/components/ui/button";
import { RouteError, RouteNotFound } from "@/components/sfe/route-error";
export const Route = createFileRoute("/_authenticated/notifikasi")({
  validateSearch: pageSearch,
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(notificationsQuery(deps.page)),
  head: () => pageHead("Notifikasi"),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Notifications,
});
function Notifications() {
  const { page = 1 } = Route.useSearch();
  const { data } = useSuspenseQuery(notificationsQuery(page));
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (id: string) =>
      unwrap(
        supabase
          .from("notifications")
          .update({ read_at: new Date().toISOString() })
          .eq("id", id)
          .select("id"),
      ),
    onSuccess: async () => {
      await qc.invalidateQueries();
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifikasi"
        subtitle="Perubahan status dan informasi yang ditujukan kepada Anda."
      />
      <Panel>
        {data.length ? (
          <div className="divide-y">
            {data.map((n) => (
              <div key={n.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-4">
                <div className="grid size-10 place-items-center rounded-xl bg-primary/10">
                  <Bell className="size-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-bold">{n.title}</h2>
                    {!n.read_at ? <Pill tone="info">Baru</Pill> : null}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>
                  <p className="mt-2 text-xs text-muted-foreground">{fmtDateTime(n.created_at)}</p>
                  {!n.read_at ? (
                    <Button
                      className="mt-3"
                      size="sm"
                      variant="outline"
                      disabled={m.isPending}
                      onClick={() => m.mutate(n.id)}
                    >
                      Tandai dibaca
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Empty title="Belum ada notifikasi">
            Informasi afiliasi, roster, dan verifikasi akan muncul di sini.
          </Empty>
        )}
      </Panel>
      <div className="flex justify-between">
        <Button asChild variant="outline" disabled={page <= 1}>
          <Link to="/notifikasi" search={{ page: Math.max(1, page - 1) }}>
            Sebelumnya
          </Link>
        </Button>
        <Pill>Halaman {page}</Pill>
        <Button asChild variant="outline" disabled={data.length < 30}>
          <Link to="/notifikasi" search={{ page: page + 1 }}>
            Berikutnya
          </Link>
        </Button>
      </div>
    </div>
  );
}
