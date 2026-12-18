import { Suspense } from "react";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { meQuery, rpc } from "@/lib/sfe";
import { AppShell } from "@/components/sfe/shell";
import { Loading } from "@/components/sfe/ui";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    try {
      const me = await rpc<{ person: { birth_date: string | null; registration_status: string } }>(
        "bootstrap_me",
      );
      if (me.person.registration_status === "pending_email") {
        await supabase.auth.signOut({ scope: "local" });
        throw redirect({ to: "/auth", search: { mode: "konfirmasi" } });
      }
      if (me.person.registration_status !== "active" || !me.person.birth_date) {
        throw redirect({ to: "/auth", search: { mode: "lengkapi" } });
      }
    } catch (error) {
      if (error instanceof Response) throw error;
      if (error instanceof Error && error.message.includes("Akun ditangguhkan")) {
        await supabase.auth.signOut({ scope: "global" });
        throw redirect({ to: "/auth" });
      }
      throw redirect({ to: "/auth", search: { mode: "lengkapi" } });
    }
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery),
  component: () => (
    <AppShell>
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
    </AppShell>
  ),
});
