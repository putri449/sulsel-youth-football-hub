import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Building2, FileLock2, HeartHandshake, IdCard, ShieldCheck, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sulsel Football Ecosystem — Satu rumah digital sepakbola usia dini Sulsel" },
      {
        name: "description",
        content:
          "Identitas pemain, SSB dan klub, wali, pelatih, dan kompetisi usia dini Sulawesi Selatan dalam satu platform yang menjaga privasi anak.",
      },
      { property: "og:title", content: "Sulsel Football Ecosystem" },
      {
        property: "og:description",
        content:
          "Platform terpadu sepakbola usia dini Sulawesi Selatan. Data anak privat secara default.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  {
    icon: IdCard,
    title: "Satu identitas pemain",
    body: "Setiap pemain punya Football ID platform yang tetap sama walau pindah SSB atau tim.",
  },
  {
    icon: HeartHandshake,
    title: "Wali memegang kendali",
    body: "Persetujuan diberikan per tujuan, bisa ditarik kapan saja, dan seluruh riwayatnya tercatat.",
  },
  {
    icon: Building2,
    title: "Organisasi terverifikasi",
    body: "SSB, klub, akademi, EO, dan asosiasi diperiksa Verifier SFE sebelum mengelola pemain.",
  },
  {
    icon: Users,
    title: "Tim & roster rapi",
    body: "Kelompok usia, roster, penugasan pelatih, dan riwayat afiliasi dalam satu tempat.",
  },
  {
    icon: FileLock2,
    title: "Dokumen privat",
    body: "Berkas disimpan tertutup dan hanya dibuka lewat tautan sementara yang tercatat.",
  },
  {
    icon: ShieldCheck,
    title: "Anak privat secara default",
    body: "Tidak ada direktori, peringkat, atau pencarian bakat anak yang terbuka untuk umum.",
  },
];

function Landing() {
  const navigate = useNavigate();
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/beranda", replace: true });
    });
  }, [navigate]);

  return (
    <div className="min-h-screen">
      <section className="bg-pitch text-primary-foreground">
        <div className="pitch-lines">
          <div className="mx-auto max-w-5xl px-5 pb-16 pt-6 sm:pb-24">
            <nav className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src="/favicon.svg" alt="" className="size-9 rounded-xl" />
                <span className="font-display text-xl font-black">SFE</span>
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link to="/auth">Masuk</Link>
              </Button>
            </nav>
            <p className="mt-14 text-xs font-bold uppercase tracking-[0.2em] text-accent">
              Sulsel Football Ecosystem
            </p>
            <h1 className="mt-3 max-w-3xl text-4xl font-black leading-[1.05] sm:text-6xl">
              Satu rumah digital untuk sepakbola usia dini Sulawesi Selatan.
            </h1>
            <p className="mt-5 max-w-xl text-base text-primary-foreground/85 sm:text-lg">
              Orang tua, SSB, klub, pelatih, dan penyelenggara terhubung lewat identitas pemain yang
              sama, dengan privasi dan keselamatan anak sebagai aturan pertama.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                asChild
                size="lg"
                className="bg-accent text-accent-foreground hover:bg-accent/90"
              >
                <Link to="/auth" search={{ mode: "daftar" }}>
                  Buat akun gratis
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              >
                <Link to="/auth">Saya sudah punya akun</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-14">
        <h2 className="text-2xl font-extrabold sm:text-3xl">
          Dibangun untuk lapangan, dirancang untuk melindungi anak
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <li key={f.title} className="rounded-2xl border bg-card p-5 shadow-card">
              <f.icon className="size-6 text-primary" aria-hidden />
              <h3 className="mt-3 text-base font-bold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-16">
        <div className="rounded-3xl bg-secondary p-6 sm:p-10">
          <h2 className="text-2xl font-extrabold">Cara anak bergabung dengan SSB</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              "Orang tua membuat akun dan profil anak",
              "Memberi persetujuan sesuai tujuan dan mengunggah bukti wali",
              "Mengajukan anak ke SSB terverifikasi",
              "Admin SSB menerima dan memasukkan anak ke roster tim",
            ].map((t, i) => (
              <li key={t} className="rounded-2xl bg-card p-4">
                <span className="font-display text-3xl font-black text-primary">{i + 1}</span>
                <p className="mt-2 text-sm font-medium">{t}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="border-t px-5 py-8 text-center text-xs text-muted-foreground">
        Sulsel Football Ecosystem dimiliki dan dikelola oleh PT. POWER SPORT MANAGEMENT.
        <br />
        Status "terverifikasi" adalah hasil pemeriksaan platform, bukan pengesahan federasi atau
        regulator.
      </footer>
    </div>
  );
}
