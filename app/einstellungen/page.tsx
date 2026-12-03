"use client";

import { useEffect, useState } from "react";
import { Settings } from "lucide-react";
import { toast } from "sonner";
import { DefaultDurationsEditor } from "@/components/DefaultDurationsEditor";
import { DataPanel } from "@/components/DataPanel";
import { ThemePicker } from "@/components/ThemePicker";
import { HintsToggle } from "@/components/HintsToggle";
import { AboutApp } from "@/components/AboutApp";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StepBank } from "@/components/wizard/StepBank";
import { StepPersonal } from "@/components/wizard/StepPersonal";
import { StartLocationsEditor } from "@/components/wizard/StartLocationsEditor";
import { getProfile, seedStartLocations } from "@/lib/db/profile";
import type { TeacherProfile } from "@/lib/db/types";

export default function EinstellungenPage() {
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  useEffect(() => {
    getProfile().then(setProfile);
  }, []);
  if (!profile) return <p>Lädt …</p>;

  const saved = async (p: TeacherProfile) => {
    setProfile(p);
    await seedStartLocations(p);
    toast.success("Gespeichert.");
  };

  return (
    <div className="grid gap-4">
      <h1 className="flex flex-wrap items-center gap-x-2 text-2xl font-semibold"><Settings className="size-6 shrink-0" aria-hidden />Einstellungen</h1>
      <Tabs defaultValue="personal">
        <TabsList className="max-w-full justify-start overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&>*]:flex-none [&>*]:px-4">
          <TabsTrigger value="personal">Persönliches</TabsTrigger>
          <TabsTrigger value="bank">Bank</TabsTrigger>
          <TabsTrigger value="start">Startorte</TabsTrigger>
          <TabsTrigger value="times">Standarddauer</TabsTrigger>
          <TabsTrigger value="look">Darstellung</TabsTrigger>
          <TabsTrigger value="data">Daten</TabsTrigger>
          <TabsTrigger value="about">Über</TabsTrigger>
        </TabsList>
        <TabsContent value="personal" className="pt-4 max-w-xl">
          <StepPersonal profile={profile} onDone={saved} submitLabel="Speichern" />
        </TabsContent>
        <TabsContent value="bank" className="pt-4 max-w-xl">
          <StepBank profile={profile} onDone={saved} submitLabel="Speichern" />
        </TabsContent>
        <TabsContent value="start" className="pt-4 max-w-xl">
          <StartLocationsEditor />
        </TabsContent>
        <TabsContent value="times" className="pt-4 max-w-xl">
          <DefaultDurationsEditor />
        </TabsContent>
        <TabsContent value="look" className="pt-4 max-w-xl grid gap-6">
          <ThemePicker />
          <HintsToggle />
        </TabsContent>
        <TabsContent value="data" className="pt-4 max-w-xl">
          <DataPanel />
        </TabsContent>
        <TabsContent value="about" className="pt-4 max-w-2xl">
          <AboutApp />
        </TabsContent>
      </Tabs>
    </div>
  );
}
