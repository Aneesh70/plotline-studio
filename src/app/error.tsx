"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16 text-center">
      <h1 className="mb-3 text-3xl font-semibold">Something went wrong</h1>
      <p className="mb-6 text-muted-foreground">We could not load this page. Nothing you did was lost. Please try again.</p>
      <button onClick={reset} className="rounded-md bg-cta px-6 py-3 font-semibold text-cta-foreground hover:opacity-90">Try again</button>
    </div>
  );
}
