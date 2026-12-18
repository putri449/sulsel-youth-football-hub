import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Building2, Compass, Mail, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/sfe/ui";
import { useWorkspace } from "@/components/sfe/shell";
import { onboardingDismissedKey } from "@/lib/sfe";
import { pageHead } from "@/lib/sfe-data";

export const Route = createFileRoute("/_authenticated/mulai")({
  head: () => pageHead("Mulai di SFE"),
  component: Mulai,
});

function Mulai() {
  const { me } = useWorkspace();
  const navigate = useNavigate();

  function continueTo(path: "/anak" | "/organisasi" | "/beranda") {
    window.localStorage.setItem(onboardingDismissedKey(me.person.id), "true");
    void navigate({ to: path });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Mulai di SFE"
        subtitle="Pilih alur yang ingin Anda kerjakan. Pilihan ini tidak mengubah hak akses akun."
      />
      <Panel title="Apa yang ingin Anda lakukan?">
        <div className="divide-y">
          <div className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0">
            <div className="flex min-w-0 items-start gap-3">
              <Users className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <h2 className="font-semibold">Mengelola anak sebagai orang tua atau wali</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Buat profil anak, atur consent, lalu lengkapi verifikasi hubungan wali.
                </p>
              </div>
            </div>
            <Button className="shrink-0" onClick={() => continueTo("/anak")}>
              Lanjut
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="flex min-w-0 items-start gap-3">
              <Building2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <h2 className="font-semibold">Mengelola organisasi</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ajukan klub, SSB, akademi, penyelenggara, atau asosiasi untuk diverifikasi.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              className="shrink-0"
              onClick={() => continueTo("/organisasi")}
            >
              Lihat organisasi
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="flex min-w-0 items-start gap-3">
              <Mail className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <h2 className="font-semibold">Menerima atau mencari undangan</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Undangan staf dan organisasi ditampilkan di halaman Organisasi.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              className="shrink-0"
              onClick={() => continueTo("/organisasi")}
            >
              Buka undangan
            </Button>
          </div>
        </div>
      </Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Compass className="size-4" aria-hidden />
          Anda bisa mengubah alur kapan saja dari ruang kerja.
        </p>
        <Button variant="ghost" onClick={() => continueTo("/beranda")}>
          Nanti saja
        </Button>
      </div>
    </div>
  );
}
