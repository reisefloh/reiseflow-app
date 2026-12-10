import type { Metadata } from "next";
import { AppIntro } from "@/components/AppIntro";

export const metadata: Metadata = { title: "Was kann Reisefloh? – Reisefloh" };

export default function UeberPage() {
  return <AppIntro />;
}
