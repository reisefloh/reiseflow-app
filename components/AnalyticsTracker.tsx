"use client";

import { useEffect } from "react";
import { trackActive } from "@/lib/analytics/api-wrapper";

export function AnalyticsTracker() {
  useEffect(() => {
    void trackActive();
  }, []);
  return null;
}
