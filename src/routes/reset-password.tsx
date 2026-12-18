import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/sfe/ui";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Atur ulang kata sandi — Sulsel Football Ecosystem" },
      { name: "description", content: "Atur kata sandi baru untuk akun SFE Anda." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Atur ulang kata sandi — SFE" },
      { property: "og:description", content: "Atur kata sandi baru untuk akun SFE Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });

    void supabase.auth.getSession().then(async ({ data: sessionData }) => {
      if (!sessionData.session) return;
      const { data: claimsData, error } = await supabase.auth.getClaims(
        sessionData.session.access_token,
      );
      const methods = claimsData?.claims?.amr;
      setReady(
        !error &&
          Array.isArray(methods) &&
          methods.some(
            (method) =>
              typeof method === "object" &&
              method !== null &&
              "method" in method &&
              method.method === "recovery",
          ),
      );
    });

    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 12) {
      toast.error("Kata sandi minimal 12 karakter.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error("Kata sandi tidak dapat diubah. Minta tautan baru.");
        return;
      }
      toast.success("Kata sandi diperbarui.");
      void navigate({ to: "/beranda", replace: true });
    } catch {
      toast.error("Kata sandi tidak dapat diubah. Minta tautan baru.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-card">
        <h1 className="text-2xl font-black">Atur kata sandi baru</h1>
        {ready ? (
          <form onSubmit={submit} className="mt-5 grid gap-4">
            <Field label="Kata sandi baru" htmlFor="new-password" hint="Minimal 12 karakter.">
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
            <Button type="submit" disabled={busy}>
              Simpan kata sandi
            </Button>
          </form>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              Tautan pemulihan tidak valid atau sudah kedaluwarsa.
            </p>
            <Button asChild variant="outline" className="mt-4">
              <Link to="/auth" search={{ mode: "lupa" }}>
                Minta tautan baru
              </Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
