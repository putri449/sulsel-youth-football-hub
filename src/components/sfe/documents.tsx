import { useRef, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, FileText, Loader2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { errMsg, fmtDate, rpc } from "@/lib/sfe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, StatusPill, selectCls, useAct } from "./ui";

export interface DocItem {
  id: string;
  title: string;
  doc_type: string;
  status: string;
  issuer?: string | null;
  issued_on?: string | null;
  expires_on?: string | null;
  verification_source?: string | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  created_at?: string;
}

export function createDocumentObjectId(cryptoApi: Crypto = globalThis.crypto): string {
  if (typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID();
  if (typeof cryptoApi.getRandomValues !== "function") {
    throw new Error("Peramban ini tidak mendukung unggahan dokumen dengan aman.");
  }

  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Opens a private document through an audited, 60-second signed link. */
export async function openDocument(id: string) {
  const tab = window.open("", "_blank");
  try {
    const path = await rpc<string | null>("access_document", { _id: id });
    if (!path) throw new Error("Anda tidak berwenang membuka dokumen ini.");
    const { data, error } = await supabase.storage.from("documents").createSignedUrl(path, 60);
    if (error || !data) throw new Error("Tautan dokumen tidak dapat dibuat.");
    if (tab) tab.location.href = data.signedUrl;
    else window.location.href = data.signedUrl;
  } catch (e) {
    tab?.close();
    toast.error(errMsg(e));
  }
}

export function DocList({
  docs,
  empty = "Belum ada dokumen.",
}: {
  docs: DocItem[];
  empty?: string;
}) {
  if (docs.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y rounded-xl border">
      {docs.map((d) => {
        const expired = d.expires_on ? new Date(d.expires_on) < new Date() : false;
        return (
          <li
            key={d.id}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-3"
          >
            <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{d.title}</p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <StatusPill status={expired ? "expired" : d.status} />
                {d.issuer ? <span>Penerbit (dinyatakan): {d.issuer}</span> : null}
                {d.expires_on ? <span>Berlaku s.d. {fmtDate(d.expires_on)}</span> : null}
              </div>
              {d.status === "verified" && d.verification_source ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Diperiksa SFE terhadap: {d.verification_source} · {fmtDate(d.reviewed_at)}
                </p>
              ) : null}
              {d.status === "rejected" && d.review_note ? (
                <p className="mt-1 text-xs text-destructive">Alasan: {d.review_note}</p>
              ) : null}
            </div>
            <Button variant="outline" size="sm" onClick={() => openDocument(d.id)}>
              <ExternalLink /> Lihat
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

export function DocUpload({
  subjectType,
  subjectId,
  docTypes,
  withMeta = false,
  cta = "Unggah dokumen",
}: {
  subjectType: "organization" | "guardian_relationship" | "coach_credential";
  subjectId: string;
  docTypes: Record<string, string>;
  withMeta?: boolean;
  cta?: string;
}) {
  const act = useAct();
  const fileRef = useRef<HTMLInputElement>(null);
  const first = Object.keys(docTypes)[0] ?? "lainnya";
  const [docType, setDocType] = useState(first);
  const [title, setTitle] = useState("");
  const [issuer, setIssuer] = useState("");
  const [issued, setIssued] = useState("");
  const [expires, setExpires] = useState("");
  const [busy, setBusy] = useState(false);
  const uid = `${subjectType}-${subjectId}`;

  async function submit() {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      toast.error("Pilih berkas terlebih dahulu.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Ukuran berkas maksimal 10 MB.");
      return;
    }
    setBusy(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sesi berakhir. Masuk kembali.");
      const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${auth.user.id}/${subjectType}/${createDocumentObjectId()}.${ext}`;
      const up = await supabase.storage
        .from("documents")
        .upload(path, file, { contentType: file.type });
      if (up.error) throw new Error(`Unggah gagal: ${up.error.message}`);
      await act.run(async () => {
        const result = await rpc("register_document", {
          _subject_type: subjectType,
          _subject_id: subjectId,
          _doc_type: docType,
          _title: title.trim() || (docTypes[docType] ?? file.name),
          _storage_path: path,
          _mime: file.type,
          _size: file.size,
          _issuer: issuer,
          _issued_on: issued || null,
          _expires_on: expires || null,
        });
        if (subjectType === "guardian_relationship") {
          await rpc("resubmit_guardian_evidence", { _relationship: subjectId });
        }
        return result;
      }, "Dokumen tersimpan.");
      setTitle("");
      setIssuer("");
      setIssued("");
      setExpires("");
      if (fileRef.current) fileRef.current.value = "";
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3 rounded-xl border bg-muted/40 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Jenis dokumen" htmlFor={`${uid}-type`}>
          <select
            id={`${uid}-type`}
            className={selectCls}
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
          >
            {Object.entries(docTypes).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Judul (opsional)" htmlFor={`${uid}-title`}>
          <Input
            id={`${uid}-title`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
          />
        </Field>
        {withMeta ? (
          <>
            <Field
              label="Penerbit"
              htmlFor={`${uid}-issuer`}
              hint="Lembaga yang menerbitkan, sesuai dokumen."
            >
              <Input
                id={`${uid}-issuer`}
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tanggal terbit" htmlFor={`${uid}-issued`}>
                <Input
                  id={`${uid}-issued`}
                  type="date"
                  value={issued}
                  onChange={(e) => setIssued(e.target.value)}
                />
              </Field>
              <Field label="Berlaku s.d." htmlFor={`${uid}-exp`}>
                <Input
                  id={`${uid}-exp`}
                  type="date"
                  value={expires}
                  onChange={(e) => setExpires(e.target.value)}
                />
              </Field>
            </div>
          </>
        ) : null}
      </div>
      <Field
        label="Berkas"
        htmlFor={`${uid}-file`}
        hint="PDF, JPG, PNG, atau WEBP. Maksimal 10 MB. Disimpan privat."
      >
        <Input
          id={`${uid}-file`}
          ref={fileRef}
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
        />
      </Field>
      <div>
        <Button onClick={submit} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Upload />} {cta}
        </Button>
      </div>
    </div>
  );
}
