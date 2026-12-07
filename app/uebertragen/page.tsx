import type { Metadata } from "next";
import { ReceivePage } from "./ReceivePage";

export const metadata: Metadata = { title: "Daten übertragen – Reisefloh", robots: { index: false } };

export default function Page() {
  return <ReceivePage />;
}
