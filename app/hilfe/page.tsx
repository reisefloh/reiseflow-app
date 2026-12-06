import type { Metadata } from "next";
import { HelpContent } from "@/components/HelpContent";

export const metadata: Metadata = { title: "Hilfe – Reisefloh" };

export default function HilfePage() {
  return <HelpContent />;
}
