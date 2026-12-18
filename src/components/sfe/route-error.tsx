import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const message = error instanceof Error ? error.message : "";
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-xl font-bold">Data tidak dapat dimuat</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {message || "Terjadi kesalahan. Periksa koneksi Anda lalu coba lagi."}
      </p>
      <Button
        className="mt-5"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Coba lagi
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-xl font-bold">Tidak ditemukan</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Data tidak ada atau Anda tidak berwenang melihatnya.
      </p>
    </div>
  );
}
