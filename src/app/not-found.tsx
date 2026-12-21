import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-20 text-center">
      <p className="font-mono text-sm tracking-widest text-muted-foreground">404</p>
      <h1 className="mt-2 text-4xl font-semibold">We could not find that page</h1>
      <p className="mt-3 text-muted-foreground">The link may be wrong, or the page may have moved.</p>
      <Link href="/plans" className="mt-8 inline-block rounded-md bg-primary px-5 py-2.5 text-primary-foreground">Browse plans</Link>
    </div>
  );
}
