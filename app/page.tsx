"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/db/db";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    db.profile.get("profile").then((p) => {
      router.replace(p?.setupComplete ? "/zyklus" : "/einrichtung");
    });
  }, [router]);
  return <div className="h-24 animate-pulse rounded-lg bg-muted" aria-label="Lädt" />;
}
