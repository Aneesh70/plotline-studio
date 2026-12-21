export const field = "h-11 w-full rounded-md border border-border bg-background px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function Err({ id, m }: { id: string; m?: string[] }) {
  return m?.length ? <p id={id} role="alert" className="mt-1 text-sm text-destructive">{m.join(" ")}</p> : null;
}

export function Field({ name, label, hint, errors, children, wide }: { name: string; label: string; hint?: string; errors?: string[]; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={name} className="mb-1 block text-sm font-semibold">{label}</label>
      {children}
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <Err id={`${name}-error`} m={errors} />
    </div>
  );
}
