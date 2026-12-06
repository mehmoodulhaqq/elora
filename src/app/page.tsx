
import { redirect } from "next/navigation";

/* ==========================================
   ELORA — ROOT ROUTE
   ========================================== */

export default function Home() {
  redirect("/welcome");
}
