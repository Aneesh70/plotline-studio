"use client";

import { useState } from "react";
import { lookupLocation } from "@/app/actions/location";

type Status = { kind: "idle" } | { kind: "busy" } | { kind: "ok"; text: string } | { kind: "error"; text: string };

/** PROF-3. Fills the city and pincode fields of the surrounding form. Always falls back to typing. */
export function LocationButton() {
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  function fill(form: HTMLFormElement, name: string, value: string) {
    const el = form.elements.namedItem(name);
    if (el instanceof HTMLInputElement) el.value = value;
  }

  function useMyLocation(e: React.MouseEvent<HTMLButtonElement>) {
    const form = e.currentTarget.form;
    if (!form) return;
    if (!("geolocation" in navigator)) {
      setStatus({ kind: "error", text: "Your browser cannot share its location. Please type your city and pincode." });
      return;
    }
    setStatus({ kind: "busy" });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const r = await lookupLocation(pos.coords.latitude, pos.coords.longitude);
        if (!r.ok) { setStatus({ kind: "error", text: r.message }); return; }
        fill(form, "city", r.city);
        if (r.pincode) fill(form, "pincode", r.pincode);
        setStatus({ kind: "ok", text: `Filled in ${r.city}${r.pincode ? ` ${r.pincode}` : ""}. Check it and change anything that is wrong.` });
      },
      (err) =>
        setStatus({
          kind: "error",
          text: err.code === err.PERMISSION_DENIED
            ? "Location permission was blocked. No problem: please type your city and pincode."
            : "We could not find your location. Please type your city and pincode.",
        }),
      { timeout: 10000, maximumAge: 60_000 },
    );
  }

  return (
    <div className="sm:col-span-2">
      <button type="button" onClick={useMyLocation} disabled={status.kind === "busy"} className="rounded-md border border-border px-4 py-2 text-sm font-semibold hover:border-foreground disabled:opacity-60">
        {status.kind === "busy" ? "Finding your location..." : "Use my location"}
      </button>
      <p id="location-status" aria-live="polite" className={`mt-2 text-sm ${status.kind === "error" ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
        {status.kind === "ok" || status.kind === "error" ? status.text : "Fills in your city and pincode. You can still type them."}
      </p>
    </div>
  );
}
