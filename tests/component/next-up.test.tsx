import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { format } from "date-fns";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextUp } from "@/components/cycle/NextUp";
import { db } from "@/lib/db/db";
import type { Visit } from "@/lib/db/types";
import { resolveOneWayMin } from "@/lib/distance/cache";

vi.mock("@/lib/distance/cache", () => ({ resolveOneWayMin: vi.fn().mockResolvedValue(null) }));

const address = { street: "", postcode: "", city: "Dortmund" };
const visit = (n: number): Visit => ({
  id: `visit-${n}`,
  cycleId: "cycle",
  date: `2099-01-${String(n).padStart(2, "0")}`,
  purpose: "Unterrichtsbesuch",
  departure: address,
  destination: address,
  startTime: "08:00",
  endTime: "09:00",
  vehicle: "car",
  distanceSource: "manual",
  passengers: 0,
  planned: true,
});

describe("NextUp", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await db.visits.clear();
    await db.students.clear();
    await db.routeCache.clear();
  });

  afterEach(() => cleanup());

  it("reveals all future visits in batches and collapses back to three", async () => {
    await db.visits.bulkAdd(Array.from({ length: 8 }, (_, i) => visit(i + 1)));
    const user = userEvent.setup();
    render(<NextUp cycleId="cycle" />);

    const section = await screen.findByRole("region", { name: "Als Nächstes" });
    const card = within(section);
    expect(await card.findAllByRole("listitem")).toHaveLength(3);
    expect(card.queryByRole("link", { name: /08\.01\./ })).not.toBeInTheDocument();

    await user.click(card.getByRole("button", { name: "Mehr (5)" }));
    expect(card.getAllByRole("listitem")).toHaveLength(6);
    expect(card.getByRole("button", { name: "Weniger" })).toBeVisible();
    await user.click(card.getByRole("button", { name: "Mehr (2)" }));
    expect(card.getAllByRole("listitem")).toHaveLength(8);
    expect(card.getByRole("link", { name: /08\.01\./ })).toHaveAttribute("href", "/besuche/visit-8");
    expect(card.queryByRole("button", { name: /Mehr/ })).not.toBeInTheDocument();

    await user.click(card.getByRole("button", { name: "Weniger" }));
    expect(card.getAllByRole("listitem")).toHaveLength(3);
    expect(card.getByRole("button", { name: "Mehr (5)" })).toBeVisible();
  });

  it("shows a distant upcoming visit without an expansion button", async () => {
    await db.visits.add(visit(1));
    render(<NextUp cycleId="cycle" />);

    const section = await screen.findByRole("region", { name: "Als Nächstes" });
    expect(within(section).getAllByRole("listitem")).toHaveLength(1);
    expect(within(section).queryByRole("button", { name: /Mehr|Weniger/ })).not.toBeInTheDocument();
  });

  it("only requests travel times for visible visits", async () => {
    await db.visits.bulkAdd(Array.from({ length: 8 }, (_, i) => ({
      ...visit(i + 1),
      departure: { ...address, street: `Start ${i + 1}` },
      destination: { ...address, street: `Ziel ${i + 1}` },
    })));
    const user = userEvent.setup();
    render(<NextUp cycleId="cycle" />);

    const requestedStarts = () => [...new Set(vi.mocked(resolveOneWayMin).mock.calls.map(([from]) => from.street))].sort();
    await waitFor(() => expect(requestedStarts()).toEqual(["Start 1", "Start 2", "Start 3"]));
    await user.click(screen.getByRole("button", { name: "Mehr (5)" }));
    await waitFor(() => expect(requestedStarts()).toEqual(["Start 1", "Start 2", "Start 3", "Start 4", "Start 5", "Start 6"]));
    await user.click(screen.getByRole("button", { name: "Mehr (2)" }));
    await waitFor(() => expect(requestedStarts()).toEqual(["Start 1", "Start 2", "Start 3", "Start 4", "Start 5", "Start 6", "Start 7", "Start 8"]));
  });

  it("highlights today's visit and opens the complete overview", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 9, 8, 0));
    try {
      await db.visits.add({ ...visit(1), date: format(new Date(), "yyyy-MM-dd") });
      const onShowAll = vi.fn();
      render(<NextUp cycleId="cycle" onShowAll={onShowAll} />);
      expect(await screen.findByText("Heute")).toBeVisible();
      await userEvent.click(screen.getByRole("button", { name: "Alle Termine" }));
      expect(onShowAll).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
