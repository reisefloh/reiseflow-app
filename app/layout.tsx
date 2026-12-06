import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Geist } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { PwaStatus } from "@/components/PwaStatus";
import { Toaster } from "@/components/ui/sonner";
import { RequestDialog } from "@/components/RequestDialog";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Reisefloh",
  description: "Reisekostenabrechnung für Fachleiter einfach ausfüllen und drucken.",
  applicationName: "Reisefloh",
};

export default function RootLayout({ children }: {
  children: React.ReactNode;
}) {
  return (
    <html lang="de" className={`${geistSans.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("rka-theme")||"light";if(t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <Nav />
        </Suspense>
        <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-[calc(7rem+env(safe-area-inset-bottom))] md:p-6 print:p-0 [&:has([data-welcome])_[data-note]]:hidden">
          <Suspense fallback={null}>
            <PwaStatus />
          </Suspense>
          {children}
          <footer className="mt-10 border-t pt-4 text-xs text-muted-foreground print:hidden">
                    <span data-note>Ihre Abrechnungsdaten werden nur auf diesem Gerät gespeichert. Für die Entfernungsberechnung werden lediglich Adressen an einen Routendienst gesendet.</span>{" "}<Link className="underline" href="/impressum">Impressum</Link> · <Link className="underline" href="/datenschutz">Datenschutz</Link> · <RequestDialog footer />
            <span className="ml-2 opacity-60">Build {new Date(process.env.NEXT_PUBLIC_BUILD_TIME ?? 0).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" })}</span>
          </footer>
        </main>
        <Toaster />
      </body>
    </html>
  );
}
