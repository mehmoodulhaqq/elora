import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

/** Deduplicate session verification during a server render. */
export const getAuthContext = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  return { supabase, user, error };
});
