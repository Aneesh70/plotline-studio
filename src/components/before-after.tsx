"use client";

import Image from "next/image";
import { useId, useState } from "react";

/** Drag-to-compare slider. The range input makes it work with the keyboard too. */
export function BeforeAfter({ before, after, title }: { before: string; after: string; title: string }) {
  const [pos, setPos] = useState(50);
  const id = useId();
  return (
    <figure className="flex flex-col gap-2">
      <div className="relative aspect-[720/440] w-full overflow-hidden rounded-lg border border-border focus-within:ring-2 focus-within:ring-ring">
        <Image src={after} alt={`${title}, after`} fill unoptimized className="object-cover" />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <Image src={before} alt={`${title}, before`} fill unoptimized className="object-cover" />
        </div>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-foreground" style={{ left: `${pos}%` }}>
          <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-foreground bg-background text-sm">↔</span>
        </div>
        <span className="absolute left-3 top-3 rounded bg-background/90 px-2 py-0.5 text-xs font-semibold">Before</span>
        <span className="absolute right-3 top-3 rounded bg-background/90 px-2 py-0.5 text-xs font-semibold">After</span>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="Compare before and after"
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
      <figcaption className="text-sm text-muted-foreground">Drag, or use the arrow keys, to compare before and after.</figcaption>
    </figure>
  );
}
