import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Loader2, MailCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { rpc, REGENCIES, errMsg, onboardingDismissedKey, workspacesOf } from "@/lib/sfe";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/sfe/ui";

type Mode = "masuk" | "daftar" | "lupa" | "lengkapi" | "konfirmasi";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: Mode } => {
    const m = s["mode"];
    return m === "daftar" || m === "lupa" || m === "lengkapi" || m === "konfirmasi"
      ? { mode: m }
      : {};
  },
  head: () => ({
    meta: [
      { title: "Masuk — Sulsel Football Ecosystem" },
      { name: "description", content: "Masuk atau buat akun dewasa Sulsel Football Ecosystem." },
      { property: "og:title", content: "Masuk — Sulsel Football Ecosystem" },
      {
        property: "og:description",
        content: "Masuk atau buat akun dewasa Sulsel Football Ecosystem.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-4.5" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const mode: Mode = search.mode ?? "masuk";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [phone, setPhone] = useState("");
  const [regency, setRegency] = useState("");
  const [adult, setAdult] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<null | "confirm" | "reset">(null);

  useEffect(() => {
    void supabase.auth.getSession().then(async ({ data }) => {
      if (mode === "konfirmasi") return;
      if (!data.session) {
        if (mode === "lengkapi") {
          void navigate({ to: "/auth", replace: true });
        }
        return;
      }
      if (mode === "lengkapi") return;
      try {
        const me = await rpc<{
          person: {
            id: string;
            birth_date: string | null;
            email: string | null;
            registration_status: string;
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
        }>("bootstrap_me");
        if (me.person.registration_status === "pending_email") {
          setEmail(me.person.email ?? "");
          setSent("confirm");
          await supabase.auth.signOut({ scope: "local" });
        } else if (me.person.registration_status === "active" && me.person.birth_date) {
          const hasWorkspace = workspacesOf(me).some((workspace) => workspace.kind !== "account");
          const onboardingDismissed =
            window.localStorage.getItem(onboardingDismissedKey(me.person.id)) === "true";
          void navigate({
            to: !hasWorkspace && !onboardingDismissed ? "/mulai" : "/beranda",
            replace: true,
          });
        } else {
          void navigate({ to: "/auth", search: { mode: "lengkapi" }, replace: true });
        }
      } catch (error) {
        if (error instanceof Error && error.message.includes("Akun ditangguhkan")) {
          await supabase.auth.signOut({ scope: "global" });
          toast.error("Akun Anda ditangguhkan. Hubungi pengelola SFE.");
          return;
        }
        void navigate({ to: "/auth", search: { mode: "lengkapi" }, replace: true });
      }
    });
  }, [navigate, mode]);

  async function resendConfirmation() {
    if (!email.trim()) {
      toast.error("Masukkan email akun Anda.");
      return false;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) {
        toast.error("Permintaan tidak dapat diproses. Coba lagi nanti.");
        return false;
      }
      setSent("confirm");
      toast.success("Jika akun belum diverifikasi, tautan konfirmasi akan dikirim.");
      return true;
    } catch {
      toast.error("Permintaan tidak dapat diproses. Coba lagi nanti.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "lengkapi") {
        if (name.trim().length < 2) {
          toast.error("Isi nama lengkap Anda.");
          return;
        }
        if (!birthDate) {
          toast.error("Tanggal lahir wajib diisi.");
          return;
        }
        if (!adult || !termsAccepted || !privacyAccepted) {
          toast.error("Lengkapi semua pernyataan dewasa dan consent.");
          return;
        }
        await rpc("complete_registration", {
          _full_name: name.trim(),
          _birth_date: birthDate,
          _phone: phone.trim() || null,
          _regency: regency || null,
          _adult_declaration: adult,
          _terms_accepted: termsAccepted,
          _privacy_accepted: privacyAccepted,
          _terms_version: "2026-12",
          _privacy_version: "2026-12",
        });
        toast.success("Registrasi akun selesai.");
        void navigate({ to: "/mulai", replace: true });
      } else if (mode === "masuk") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          toast.error("Email atau kata sandi salah, atau email belum dikonfirmasi.");
          return;
        }
        void navigate({ to: "/beranda", replace: true });
      } else if (mode === "daftar") {
        if (name.trim().length < 2) {
          toast.error("Isi nama lengkap Anda.");
          return;
        }
        if (password.length < 12) {
          toast.error("Kata sandi minimal 12 karakter.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: name.trim() } },
        });
        if (error) {
          toast.error("Pendaftaran gagal. Periksa email dan kata sandi Anda.");
          return;
        }
        if (data.session && data.user?.email_confirmed_at) {
          void navigate({ to: "/auth", search: { mode: "lengkapi" }, replace: true });
        } else {
          if (data.session) await supabase.auth.signOut({ scope: "local" });
          setSent("confirm");
        }
      } else if (mode === "konfirmasi") {
        await resendConfirmation();
      } else if (mode === "lupa") {
        await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        setSent("reset");
      }
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    try {
      const r = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if ("error" in r && r.error) {
        toast.error("Masuk dengan Google gagal. Coba lagi.");
        return;
      }
      if (!("redirected" in r && r.redirected)) {
        void navigate({ to: "/auth", search: { mode: "lengkapi" }, replace: true });
      }
    } catch {
      toast.error("Masuk dengan Google gagal. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  const titles: Record<Mode, string> = {
    masuk: "Masuk ke SFE",
    daftar: "Buat akun dewasa",
    lupa: "Pulihkan kata sandi",
    lengkapi: "Lengkapi registrasi akun",
    konfirmasi: "Konfirmasi email",
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden bg-pitch p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="size-9 rounded-xl" />
          <span className="font-display text-xl font-black">SFE</span>
        </Link>
        <div>
          <p className="font-display text-4xl font-black leading-tight">
            Data anak privat secara default.
          </p>
          <p className="mt-3 max-w-sm text-primary-foreground/80">
            Akun dibuat oleh orang dewasa. Profil pemain anak dibuat dan dikendalikan oleh orang tua
            atau wali.
          </p>
        </div>
        <p className="text-xs text-primary-foreground/70">PT. POWER SPORT MANAGEMENT</p>
      </div>
      <div className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <img src="/favicon.svg" alt="" className="size-9 rounded-xl" />
            <span className="font-display text-xl font-black">SFE</span>
          </Link>
          {sent ? (
            <div className="rounded-2xl border bg-card p-6 text-center shadow-card">
              <MailCheck className="mx-auto size-10 text-primary" aria-hidden />
              <h1 className="mt-3 text-xl font-extrabold">Periksa email Anda</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {sent === "confirm"
                  ? "Jika email ini memiliki akun yang belum diverifikasi, tautan konfirmasi akan dikirim."
                  : "Jika email terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim."}
              </p>
              {sent === "confirm" ? (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4"
                  onClick={resendConfirmation}
                  disabled={busy}
                >
                  {busy ? <Loader2 className="animate-spin" /> : <MailCheck aria-hidden />}
                  Kirim ulang tautan
                </Button>
              ) : null}
              <Button asChild variant="outline" className="mt-5">
                <Link to="/auth" onClick={() => setSent(null)}>
                  Kembali ke halaman masuk
                </Link>
              </Button>
            </div>
          ) : (
            <>
              <h1 className="text-3xl font-black">{titles[mode]}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {mode === "daftar"
                  ? "Satu akun bisa dipakai sebagai wali, pengurus organisasi, dan pelatih sekaligus."
                  : mode === "lengkapi"
                    ? "Lengkapi identitas dewasa dan consent sebelum menggunakan SFE."
                    : mode === "lupa"
                      ? "Masukkan email akun Anda."
                      : mode === "konfirmasi"
                        ? "Masukkan email untuk meminta tautan konfirmasi baru."
                        : "Lanjutkan ke ruang kerja Anda."}
              </p>
              {mode === "masuk" || mode === "daftar" || mode === "lengkapi" ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-6 w-full bg-card"
                    onClick={google}
                    disabled={busy}
                  >
                    <GoogleMark /> Lanjutkan dengan Google
                  </Button>
                  <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="h-px flex-1 bg-border" /> atau dengan email{" "}
                    <span className="h-px flex-1 bg-border" />
                  </div>
                </>
              ) : mode === "lupa" ? (
                <div className="mt-6" />
              ) : null}
              <p className="mb-4 text-xs text-muted-foreground">
                <Link to="/ketentuan" className="underline">
                  Ketentuan layanan
                </Link>{" "}
                ·{" "}
                <Link to="/privasi" className="underline">
                  Pemberitahuan privasi
                </Link>{" "}
                (draf pengesahan pengelola)
              </p>
              <form onSubmit={submit} className="grid gap-4">
                {mode === "daftar" || mode === "lengkapi" ? (
                  <Field label="Nama lengkap" htmlFor="name">
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      required
                      maxLength={120}
                    />
                  </Field>
                ) : null}
                {mode === "lengkapi" ? (
                  <>
                    <Field
                      label="Tanggal lahir"
                      htmlFor="birth-date"
                      hint="Akun SFE hanya untuk pengguna berusia 18 tahun ke atas."
                    >
                      <Input
                        id="birth-date"
                        type="date"
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                        required
                      />
                    </Field>
                    {mode === "lengkapi" ? (
                      <>
                        <Field label="Nomor telepon" htmlFor="phone">
                          <Input
                            id="phone"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            autoComplete="tel"
                          />
                        </Field>
                        <Field label="Kabupaten/Kota" htmlFor="regency">
                          <select
                            id="regency"
                            value={regency}
                            onChange={(e) => setRegency(e.target.value)}
                            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                          >
                            <option value="">Belum diisi</option>
                            {REGENCIES.map((item) => (
                              <option key={item} value={item}>
                                {item}
                              </option>
                            ))}
                          </select>
                        </Field>
                      </>
                    ) : null}
                  </>
                ) : null}
                {mode !== "lengkapi" ? (
                  <>
                    <Field label="Email" htmlFor="email">
                      <Input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        required
                      />
                    </Field>
                    {mode !== "lupa" && mode !== "konfirmasi" ? (
                      <Field
                        label="Kata sandi"
                        htmlFor="password"
                        {...(mode === "daftar" ? { hint: "Minimal 12 karakter." } : {})}
                      >
                        <Input
                          id="password"
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete={mode === "daftar" ? "new-password" : "current-password"}
                          required
                        />
                      </Field>
                    ) : null}
                  </>
                ) : null}
                {mode === "lengkapi" ? (
                  <div className="grid gap-3">
                    <label className="flex items-start gap-2.5 text-sm">
                      <Checkbox
                        checked={adult}
                        onCheckedChange={(v) => setAdult(v === true)}
                        className="mt-0.5"
                      />
                      <span>
                        Saya berusia 18 tahun ke atas dan membuat akun untuk diri sendiri.
                      </span>
                    </label>
                    <label className="flex items-start gap-2.5 text-sm">
                      <Checkbox
                        checked={termsAccepted}
                        onCheckedChange={(v) => setTermsAccepted(v === true)}
                        className="mt-0.5"
                      />
                      <span>Saya menyetujui versi 2026-12 Ketentuan layanan SFE.</span>
                    </label>
                    <label className="flex items-start gap-2.5 text-sm">
                      <Checkbox
                        checked={privacyAccepted}
                        onCheckedChange={(v) => setPrivacyAccepted(v === true)}
                        className="mt-0.5"
                      />
                      <span>Saya menyetujui versi 2026-12 Pemberitahuan privasi SFE.</span>
                    </label>
                  </div>
                ) : null}
                <Button type="submit" disabled={busy} size="lg">
                  {busy ? <Loader2 className="animate-spin" /> : null}
                  {mode === "masuk"
                    ? "Masuk"
                    : mode === "daftar"
                      ? "Buat akun"
                      : mode === "lengkapi"
                        ? "Selesaikan registrasi"
                        : mode === "konfirmasi"
                          ? "Kirim tautan konfirmasi"
                          : "Kirim tautan pemulihan"}
                </Button>
              </form>
              <div className="mt-5 grid gap-2 text-sm">
                {mode === "masuk" ? (
                  <>
                    <Link
                      to="/auth"
                      search={{ mode: "lupa" }}
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Lupa kata sandi?
                    </Link>
                    <Link
                      to="/auth"
                      search={{ mode: "konfirmasi" }}
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Belum menerima tautan konfirmasi?
                    </Link>
                    <p className="text-muted-foreground">
                      Belum punya akun?{" "}
                      <Link
                        to="/auth"
                        search={{ mode: "daftar" }}
                        className="font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        Daftar
                      </Link>
                    </p>
                  </>
                ) : (
                  <p className="text-muted-foreground">
                    Sudah punya akun?{" "}
                    <Link
                      to="/auth"
                      className="font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      Masuk
                    </Link>
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
