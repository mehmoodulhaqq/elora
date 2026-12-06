
import { redirect } from "next/navigation";

import EloraAIPage from "@/components/elora-ai-page";
import { createClient } from "@/lib/supabase/server";

export default async function EloraAIChatPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/welcome");
  }

  return <EloraAIPage />;
}
