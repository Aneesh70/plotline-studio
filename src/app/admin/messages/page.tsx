import { requireAdmin } from "@/lib/auth/dal";
import type { Metadata } from "next";
import { setMessageRead } from "@/app/actions/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin: messages" };

export default async function AdminMessages() {
  await requireAdmin();   // every admin page checks for itself; the layout alone is not enough
  const supabase = await createClient();
  const { data, error } = await supabase.from("contact_messages").select("id, name, email, phone, message, is_read, created_at").order("created_at", { ascending: false }).limit(200);

  return (
    <>
      <h1 className="mb-6 text-4xl font-semibold">Messages</h1>
      {error ? <p role="alert" className="text-destructive">We could not load messages. Please refresh.</p>
        : !data?.length ? <p className="text-muted-foreground">No messages yet.</p> : (
        <ul className="flex flex-col gap-3">
          {data.map((m) => (
            <li key={m.id} className={`rounded-lg border bg-card p-4 ${m.is_read ? "border-border" : "border-foreground"}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className={m.is_read ? "" : "font-semibold"}>{m.name} <span className="font-normal text-muted-foreground">&middot; {m.email}{m.phone ? ` · ${m.phone}` : ""}</span></p>
                <p className="text-sm text-muted-foreground">{new Date(m.created_at).toLocaleString("en-IN")}</p>
              </div>
              {/* Rendered as plain text by React, so anything a visitor typed cannot run as HTML. */}
              <p className="mt-2 whitespace-pre-wrap">{m.message}</p>
              <form action={setMessageRead} className="mt-3">
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="read" value={m.is_read ? "0" : "1"} />
                <button type="submit" className="rounded-md border border-border px-3 py-1.5 text-sm font-semibold hover:border-foreground">{m.is_read ? "Mark as unread" : "Mark as read"}</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
