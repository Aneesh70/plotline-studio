import Link from "next/link";

export default function Forbidden() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-20 text-center">
      <p className="font-mono text-sm tracking-widest text-muted-foreground">403</p>
      <h1 className="mt-2 text-4xl font-semibold">You do not have access to this page</h1>
      <p className="mt-3 text-muted-foreground">This area is for the Plotline Studio team. If you think this is a mistake, contact us.</p>
      <Link href="/" className="mt-8 inline-block rounded-md bg-primary px-5 py-2.5 text-primary-foreground">Back to home</Link>
    </div>
  );
}
