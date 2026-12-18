import { useEffect, useState } from "react";
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return offline ? (
    <div role="status" className="mb-4 rounded-xl bg-warning-soft text-warning p-4 text-sm">
      Koneksi internet terputus. Perubahan belum dapat disimpan; jangan menutup formulir. Data
      privat tidak tersedia untuk penggunaan offline.
    </div>
  ) : null;
}
