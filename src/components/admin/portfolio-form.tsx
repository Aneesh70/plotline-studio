"use client";

import Link from "next/link";
import { useActionState } from "react";
import { savePortfolio } from "@/app/actions/admin";
import { Field, field } from "@/components/admin/fields";

export type PortfolioDraft = {
  id: string; title: string; slug: string; location: string; project_type_id: string | null;
  area_sqft: number | null; year: number | null; description: string; is_active: boolean;
  cover_image: string | null; before_image: string | null; after_image: string | null;
};

const file = "block w-full text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-card file:px-3 file:py-2";

export function PortfolioForm({ types, editing }: { types: { id: string; label: string }[]; editing?: PortfolioDraft }) {
  const [state, action, pending] = useActionState(savePortfolio, undefined);
  const v = (k: string, fallback = "") => state?.values?.[k] ?? fallback;
  const e = state?.errors;
  const num = (k: "area_sqft" | "year") => v(k, editing?.[k] == null ? "" : String(editing[k]));

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {editing && <input type="hidden" name="id" value={editing.id} />}
      <Field name="title" label="Title" errors={e?.title} wide>
        <input id="title" name="title" defaultValue={v("title", editing?.title)} className={field} aria-describedby="title-error" />
      </Field>
      <Field name="slug" label="Web address" hint="Leave blank to make it from the title." errors={e?.slug}>
        <input id="slug" name="slug" defaultValue={v("slug", editing?.slug)} className={`${field} font-mono`} aria-describedby="slug-error" />
      </Field>
      <Field name="location" label="Location" errors={e?.location}>
        <input id="location" name="location" defaultValue={v("location", editing?.location)} className={field} aria-describedby="location-error" />
      </Field>
      <Field name="project_type_id" label="Project type" errors={e?.project_type_id}>
        <select key={`t-${state?.values?.project_type_id ?? ""}`} id="project_type_id" name="project_type_id" defaultValue={v("project_type_id", editing?.project_type_id ?? "")} className={field}>
          <option value="">Not set</option>
          {types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </Field>
      <Field name="area_sqft" label="Area (sq ft)" errors={e?.area_sqft}>
        <input id="area_sqft" name="area_sqft" inputMode="numeric" defaultValue={num("area_sqft")} className={field} aria-describedby="area_sqft-error" />
      </Field>
      <Field name="year" label="Year" errors={e?.year}>
        <input id="year" name="year" inputMode="numeric" defaultValue={num("year")} className={field} aria-describedby="year-error" />
      </Field>
      <Field name="description" label="Description" errors={e?.description} wide>
        <textarea id="description" name="description" rows={4} defaultValue={v("description", editing?.description)} className={`${field} h-auto py-2`} aria-describedby="description-error" />
      </Field>
      <Field name="cover" label="Cover picture" hint="PNG, JPG or WebP, up to 2 MB. Choose a file only to replace the current one." errors={e?.cover} wide>
        <input id="cover" name="cover" type="file" accept="image/png,image/jpeg,image/webp" className={file} aria-describedby="cover-error" />
      </Field>
      <Field name="before" label="Before picture (optional)" errors={e?.before}>
        <input id="before" name="before" type="file" accept="image/png,image/jpeg,image/webp" className={file} aria-describedby="before-error" />
      </Field>
      <Field name="after" label="After picture (optional)" errors={e?.after}>
        <input id="after" name="after" type="file" accept="image/png,image/jpeg,image/webp" className={file} aria-describedby="after-error" />
      </Field>
      <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" name="is_active" defaultChecked={state?.values ? state.values.is_active === "on" : (editing?.is_active ?? true)} /> Visible on the public site</label>
      {state?.message && <p role="alert" className="text-sm text-destructive sm:col-span-2">{state.message}</p>}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button type="submit" disabled={pending} className="h-11 rounded-md bg-cta px-6 font-semibold text-cta-foreground hover:opacity-90 disabled:opacity-60">{pending ? "Saving..." : editing ? "Save changes" : "Create project"}</button>
        <Link href="/admin/portfolio" className="font-semibold underline">Cancel</Link>
      </div>
    </form>
  );
}
