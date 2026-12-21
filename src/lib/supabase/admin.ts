import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Service-role client. Bypasses row level security, so use it only after an explicit
 *  permission check (for example requireAdmin()), and never import it into client code. */
export function createAdminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
