"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveItem } from "@/app/actions/admin";
import { Err, Field, field } from "@/components/admin/fields";

type Opt = { id: string; label: string };
export type ItemDraft = {
  id: string; name: string; slug: string; category_id: string; kind: string; price: number;
  area_sqft: number | null; bedrooms: number | null; floors: number | null; description: string;
  slots_total: number; slots_available: number; is_active: boolean; image_url: string | null;
  plots: string[]; types: string[]; parts: string[];
};

export function ItemForm({ categories, plots, types, partOptions, editing }: {
  categories: Opt[]; plots: Opt[]; types: Opt[]; partOptions: (Opt & { price: number })[]; editing?: ItemDraft;
}) {
  const [state, action, pending] = useActionState(saveItem, undefined);
  const v = (k: string, fallback = "") => state?.values?.[k] ?? fallback;
  const list = (k: string, fallback: string[]) => (state?.values ? (state.values[k] ?? "").split(",").filter(Boolean) : fallback);
  const e = state?.errors;
  const [kind, setKind] = useState(v("kind", editing?.kind ?? "plan"));
  const chosen = (k: string, fb: string[]) => new Set(list(k, fb));
  const pl = chosen("plots", editing?.plots ?? []);
  const ty = chosen("types", editing?.types ?? []);
  const pa = chosen("parts", editing?.parts ?? []);
  const num = (k: keyof ItemDraft, d = "") => v(k, editing?.[k] == null ? d : String(editing[k]));

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {editing && <input type="hidden" name="id" value={editing.id} />}
      <Field name="name" label="Name" errors={e?.name} wide>
        <input id="name" name="name" defaultValue={v("name", editing?.name)} className={field} aria-invalid={!!e?.name} aria-describedby="name-error" />
      </Field>
      <Field name="slug" label="Web address" hint="Leave blank to make it from the name." errors={e?.slug}>
        <input id="slug" name="slug" defaultValue={v("slug", editing?.slug)} className={`${field} font-mono`} aria-invalid={!!e?.slug} aria-describedby="slug-error" />
      </Field>
      <Field name="kind" label="Type" errors={e?.kind}>
        <select key={`k-${state?.values?.kind ?? ""}`} id="kind" name="kind" defaultValue={kind} onChange={(ev) => setKind(ev.target.value)} className={field}>
          <option value="plan">House plan</option><option value="package">Package</option>
          <option value="consultation">Consultation</option><option value="bundle">Bundle</option>
        </select>
      </Field>
      <Field name="category_id" label="Category" errors={e?.category_id}>
        <select key={`c-${state?.values?.category_id ?? ""}`} id="category_id" name="category_id" defaultValue={v("category_id", editing?.category_id)} className={field} aria-describedby="category_id-error">
          <option value="">Choose...</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </Field>
      <Field name="price" label="Price (Rs)" errors={e?.price}>
        <input id="price" name="price" inputMode="numeric" defaultValue={num("price")} className={field} aria-invalid={!!e?.price} aria-describedby="price-error" />
      </Field>
      <Field name="area_sqft" label="Area (sq ft)" hint="Optional." errors={e?.area_sqft}>
        <input id="area_sqft" name="area_sqft" inputMode="numeric" defaultValue={num("area_sqft")} className={field} aria-describedby="area_sqft-error" />
      </Field>
      <Field name="bedrooms" label="Bedrooms" hint="Optional." errors={e?.bedrooms}>
        <input id="bedrooms" name="bedrooms" inputMode="numeric" defaultValue={num("bedrooms")} className={field} aria-describedby="bedrooms-error" />
      </Field>
      <Field name="floors" label="Floors" hint="Optional." errors={e?.floors}>
        <input id="floors" name="floors" inputMode="numeric" defaultValue={num("floors")} className={field} aria-describedby="floors-error" />
      </Field>
      <Field name="slots_total" label="Total slots" errors={e?.slots_total}>
        <input id="slots_total" name="slots_total" inputMode="numeric" defaultValue={num("slots_total", "10")} className={field} aria-describedby="slots_total-error" />
      </Field>
      <Field name="slots_available" label="Slots available" errors={e?.slots_available}>
        <input id="slots_available" name="slots_available" inputMode="numeric" defaultValue={num("slots_available", "10")} className={field} aria-describedby="slots_available-error" />
      </Field>
      <Field name="description" label="Description" errors={e?.description} wide>
        <textarea id="description" name="description" rows={4} defaultValue={v("description", editing?.description)} className={`${field} h-auto py-2`} aria-describedby="description-error" />
      </Field>

      <fieldset className="sm:col-span-2">
        <legend className="mb-1 text-sm font-semibold">Suits these plot sizes</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2" id="plots">
          {plots.map((p) => (
            <label key={p.id} className="flex items-center gap-2 font-mono text-sm"><input type="checkbox" name="plots" value={p.id} defaultChecked={pl.has(p.id)} /> {p.label}</label>
          ))}
        </div>
        <Err id="plots-error" m={e?.plots} />
      </fieldset>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1 text-sm font-semibold">Suits these project types</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2" id="types">
          {types.map((t) => (
            <label key={t.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="types" value={t.id} defaultChecked={ty.has(t.id)} /> {t.label}</label>
          ))}
        </div>
        <Err id="types-error" m={e?.types} />
      </fieldset>

      {kind === "bundle" && (
        <fieldset className="sm:col-span-2">
          <legend className="mb-1 text-sm font-semibold">Items in this bundle</legend>
          <p className="mb-2 text-sm text-muted-foreground">Choose at least two. The bundle price must be lower than their total.</p>
          <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2" id="parts">
            {partOptions.filter((p) => p.id !== editing?.id).map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="parts" value={p.id} defaultChecked={pa.has(p.id)} /> {p.label} <span className="text-muted-foreground">(Rs {p.price.toLocaleString("en-IN")})</span></label>
            ))}
          </div>
          <Err id="parts-error" m={e?.parts} />
        </fieldset>
      )}

      <Field name="image" label="Picture" hint={editing?.image_url ? "A picture is already set. Choose a file only to replace it. PNG, JPG or WebP, up to 2 MB." : "PNG, JPG or WebP, up to 2 MB."} errors={e?.image} wide>
        <input id="image" name="image" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-card file:px-3 file:py-2" aria-describedby="image-error" />
      </Field>
      <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" name="is_active" defaultChecked={state?.values ? state.values.is_active === "on" : (editing?.is_active ?? true)} /> Visible on the public site</label>

      {state?.message && <p role="alert" className="text-sm text-destructive sm:col-span-2">{state.message}</p>}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button type="submit" disabled={pending} className="h-11 rounded-md bg-cta px-6 font-semibold text-cta-foreground hover:opacity-90 disabled:opacity-60">{pending ? "Saving..." : editing ? "Save changes" : "Create item"}</button>
        <Link href="/admin/items" className="font-semibold underline">Cancel</Link>
      </div>
    </form>
  );
}
