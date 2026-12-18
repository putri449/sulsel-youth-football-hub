import { useId, type FormEvent, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { rpc, errMsg } from "@/lib/sfe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, selectCls } from "./ui";
export interface FormField {
  name: string;
  label: string;
  type?: string;
  value?: string | number | null;
  options?: Record<string, string>;
  required?: boolean;
  hint?: string;
  min?: number;
  max?: number;
}
export function RpcForm({
  fn,
  fields,
  fixed = {},
  label = "Simpan",
  children,
  onSuccess,
}: {
  fn: string;
  fields: FormField[];
  fixed?: Record<string, unknown>;
  label?: string;
  children?: ReactNode;
  onSuccess?: (result: unknown) => void;
}) {
  const qc = useQueryClient();
  const formId = useId();
  const m = useMutation({
    mutationFn: (args: Record<string, unknown>) => rpc(fn, args),
    onSuccess: async (result) => {
      toast.success("Data tersimpan.");
      await qc.invalidateQueries();
      onSuccess?.(result);
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const args = { ...fixed };
    for (const f of fields) {
      const val = String(data.get(f.name) ?? "").trim();
      args[f.name] =
        f.type === "number"
          ? val
            ? Number(val)
            : null
          : f.type === "boolean"
            ? val === "true"
            : f.type === "uuid" || f.type === "date"
              ? val || null
              : f.type === "datetime-local"
                ? val
                  ? `${val}:00+08:00`
                  : null
                : val;
    }
    m.mutate(args);
  }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((f) => (
          <Field
            key={f.name}
            label={f.label}
            htmlFor={`${formId}-${f.name}`}
            {...(f.hint ? { hint: f.hint } : {})}
          >
            {f.options ? (
              <select
                id={`${formId}-${f.name}`}
                name={f.name}
                className={selectCls}
                defaultValue={f.value ?? ""}
                required={f.required}
              >
                {Object.entries(f.options).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            ) : f.type === "textarea" ? (
              <Textarea
                id={`${formId}-${f.name}`}
                name={f.name}
                defaultValue={f.value ?? ""}
                required={f.required}
                maxLength={2000}
              />
            ) : (
              <Input
                id={`${formId}-${f.name}`}
                name={f.name}
                type={f.type ?? "text"}
                defaultValue={f.value ?? ""}
                required={f.required}
                {...(f.min !== undefined ? { min: f.min } : {})}
                {...(f.max !== undefined ? { max: f.max } : {})}
              />
            )}
          </Field>
        ))}
      </div>
      {children}
      <div>
        <Button type="submit" disabled={m.isPending}>
          {m.isPending ? "Menyimpan…" : label}
        </Button>
      </div>
    </form>
  );
}
export function ActionButton({
  fn,
  args,
  label,
  variant = "outline",
  disabled = false,
}: {
  fn: string;
  args: Record<string, unknown>;
  label: string;
  variant?: "outline" | "default" | "destructive";
  disabled?: boolean;
}) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: () => rpc(fn, args),
    onSuccess: async () => {
      toast.success("Perubahan tersimpan.");
      await qc.invalidateQueries();
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  return (
    <Button
      variant={variant}
      size="sm"
      disabled={disabled || m.isPending}
      onClick={() => m.mutate()}
    >
      {m.isPending ? "Memproses…" : label}
    </Button>
  );
}
