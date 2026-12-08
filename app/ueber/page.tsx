import type { Metadata } from "next";
import { AboutContent } from "@/components/AboutContent";

export const metadata: Metadata = { title: "Was kann Reisefloh? – Reisefloh" };

export default function UeberPage() {
  return <AboutContent />;
}
