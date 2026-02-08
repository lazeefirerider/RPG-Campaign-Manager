"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { getThemeMode } from "@/lib/theme";
import { useEffect, useMemo, useState } from "react";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export default function CampaignOverviewPage() {
  const params = useParams<{ id: string }>();
  const campaignId = params.id;

  const [terminal, setTerminal] = useState(false);
  useEffect(() => setTerminal(getThemeMode() === "terminal"), []);

  const counts = useLiveQuery(async () => {
    const [npcs, locations, factions, assets] = await Promise.all([
      db.entities.where({ campaignId, type: "npc" }).count(),
      db.entities.where({ campaignId, type: "location" }).count(),
      db.entities.where({ campaignId, type: "faction" }).count(),
      db.entities.where({ campaignId, type: "asset" }).count(),
    ]);
    return { npcs, locations, factions, assets };
  }, [campaignId]);

  const card = useMemo(
    () =>
      cx(
        "rounded-2xl p-4",
        terminal ? "border border-green-500/30 bg-green-950/20" : "border"
      ),
    [terminal]
  );

  const subtle = terminal ? "text-green-200/70" : "opacity-70";

  return (
    <div className="space-y-4">
      <h1 className={cx("text-3xl font-bold", terminal && "tracking-widest")}>
        {terminal ? "OVERVIEW" : "Overview"}
      </h1>
      <p className={subtle}>
        {terminal
          ? "SYSTEM-AGNOSTIC CORE // MODULES CAN ADD FIELDS LATER"
          : "This is the base, system-agnostic campaign hub. Modules will add Traveller/Drinax fields later."}
      </p>

      <div className="grid md:grid-cols-4 gap-3">
        <div className={card}>
          <div className={subtle}>NPCs</div>
          <div className="text-2xl font-bold">{counts?.npcs ?? "—"}</div>
          <Link className="underline" href={`/c/${campaignId}/npcs`}>
            Open
          </Link>
        </div>

        <div className={card}>
          <div className={subtle}>Locations</div>
          <div className="text-2xl font-bold">{counts?.locations ?? "—"}</div>
          <Link className="underline" href={`/c/${campaignId}/locations`}>
            Open
          </Link>
        </div>

        <div className={card}>
          <div className={subtle}>Factions</div>
          <div className="text-2xl font-bold">{counts?.factions ?? "—"}</div>
          <Link className="underline" href={`/c/${campaignId}/factions`}>
            Open
          </Link>
        </div>

        <div className={card}>
          <div className={subtle}>Assets</div>
          <div className="text-2xl font-bold">{counts?.assets ?? "—"}</div>
          <Link className="underline" href={`/c/${campaignId}/assets`}>
            Open
          </Link>
        </div>
      </div>

      <div className={card}>
        <div className="font-bold mb-2">{terminal ? "NEXT" : "Next"}</div>
        <ul className={cx("list-disc pl-6", subtle)}>
          <li>Add list pages for NPCs/Locations/Factions/Assets</li>
          <li>Add entity detail pages (name, tags, notes)</li>
          <li>Add sessions log later</li>
        </ul>
      </div>
    </div>
  );
}
