"use client";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button, cn } from "./ui";

export interface Field {
  name: string; label: string; type?: "text" | "email" | "tel" | "number" | "date" | "time" | "select" | "textarea" | "password" | "suggest";
  /** For "suggest": look names up on the server as the person types. The value must be one of the answers. */
  search?: (q: string) => Promise<string[]>;
  options?: readonly string[]; optional?: boolean; full?: boolean; schema?: z.ZodTypeAny;
}
function schemaFor(f: Field): z.ZodTypeAny {
  if (f.schema) return f.schema;
  const req = `${f.label} is required`;
  if (f.type === "number") {
    const n = z.coerce.number({ invalid_type_error: `${f.label} must be a number` }).min(0, `${f.label} cannot be negative`);
    return f.optional ? n : z.string().min(1, req).pipe(n);
  }
  let s: z.ZodTypeAny = z.string().trim().min(1, req).max(f.type === "textarea" ? 2000 : 200, `${f.label} is too long`);
  if (f.type === "email") s = z.string().trim().email("Enter a valid email address");
  if (f.type === "tel") s = z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number");
  return f.optional ? z.union([z.literal(""), s]) : s;
}
function Suggest({ field, ...props }: { field: Field; id: string; name: string; value: string; className: string; onChange: (e: { target: { value: string } }) => void; "aria-invalid": boolean }) {
  const [found, setFound] = useState<string[]>([]);
  useEffect(() => {
    if (props.value.trim().length < 2) return setFound([]);
    const t = setTimeout(() => field.search?.(props.value.trim()).then(setFound, () => setFound([])), 250);
    return () => clearTimeout(t);
  }, [props.value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <><input {...props} autoComplete="off" list={`${props.id}-list`} placeholder="Type a name or number" /><datalist id={`${props.id}-list`}>{found.map((o) => <option key={o} value={o} />)}</datalist></>;
}
export const inputClass = "h-9 w-full rounded-lg border border-line bg-white px-3 text-sm placeholder:text-slate-400 focus:border-brand-600";

/** Zod-validated form generated from field definitions. Returns coerced values. */
export function Form({ fields, initial = {}, submit = "Save", onSubmit, onCancel, check, resetOnSubmit }: {
  fields: Field[]; initial?: object; submit?: string; onSubmit: (v: any) => void; onCancel?: () => void;
  check?: (v: any) => Record<string, string>; resetOnSubmit?: boolean;
}) {
  const start = () => Object.fromEntries(fields.map((f) => [f.name, String((initial as Record<string, unknown>)[f.name] ?? "")]));
  const [values, setValues] = useState<Record<string, string>>(start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const handle = async (e: FormEvent) => {
    e.preventDefault();
    const result = z.object(Object.fromEntries(fields.map((f) => [f.name, schemaFor(f)]))).safeParse(values);
    if (!result.success) return setErrors(Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message])));
    const extra = check?.(result.data) ?? {};
    for (const f of fields) {
      if (f.type === "suggest" && f.search && !extra[f.name] && !(await f.search(values[f.name].trim())).includes(values[f.name].trim())) extra[f.name] = "Choose one from the list";
    }
    setErrors(extra);
    if (Object.keys(extra).length) return;
    onSubmit(result.data);
    if (resetOnSubmit) setValues(start());
  };
  return (
    <form noValidate onSubmit={handle} className="grid gap-3 sm:grid-cols-2">
      {fields.map((f) => {
        const props = {
          id: f.name, name: f.name, value: values[f.name] ?? "", "aria-invalid": !!errors[f.name],
          onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [f.name]: e.target.value })),
          className: cn(inputClass, errors[f.name] && "border-red-500", f.type === "textarea" && "h-20 py-2"),
        };
        return (
          <div key={f.name} className={cn(f.full || f.type === "textarea" ? "sm:col-span-2" : "")}>
            <label htmlFor={f.name} className="mb-1 block text-xs font-medium text-slate-600">{f.label}{!f.optional && <span className="text-red-500"> *</span>}</label>
            {f.type === "select" ? (
              <select {...props}><option value="">Select…</option>{f.options?.map((o) => <option key={o}>{o}</option>)}</select>
            ) : f.type === "suggest" ? <Suggest field={f} {...props} /> : f.type === "textarea" ? <textarea {...props} /> : <input {...props} type={f.type ?? "text"} />}
            {errors[f.name] && <p role="alert" className="mt-1 text-xs text-red-600">{errors[f.name]}</p>}
          </div>
        );
      })}
      <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
        {onCancel && <Button variant="outline" onClick={onCancel}>Cancel</Button>}
        <Button type="submit">{submit}</Button>
      </div>
    </form>
  );
}
