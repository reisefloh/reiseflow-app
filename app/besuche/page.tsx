import { redirect } from "next/navigation";

// Besuche now live in the "Besuche" tab of Zyklus.
export default function BesuchePage() {
  redirect("/zyklus");
}
