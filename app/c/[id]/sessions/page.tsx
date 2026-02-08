"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, makeSession, type Session } from "@/lib/db";
import { getThemeMode } from "@/lib/theme";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export default function SessionsPage() {
  const params = useParams<{ id: string }>();
  const campaignId = params.id;

  const [terminal, setTerminal] = useState(false);
  useEffect(() => setTerminal(getThemeMode() === "terminal"), []);

  const sessions = useLiveQuery(async () => {
    const list = await db.sessions.where({ campaignId }).toArray();
    list.sort((a, b) => b.number - a.number);
    return list;
  }, [campaignId]);

  const ui = useMemo(() => {
    return {
      subtle: terminal ? "text-green-200/70" : "opacity-70",
      button: cx(
        "rounded-xl px-4 py-2 font-semibold",
        terminal ? "border border-green-500/50 hover:bg-green-500/10" : "border"
      ),
      danger: cx(
        "rounded-xl px-4 py-2",
        terminal ? "border border-red-500/50 text-red-200 hover:bg-red-500/10" : "border"
      ),
      item: cx(
        "rounded-2xl p-4 flex items-center justify-between gap-4",
        terminal ? "border border-green-500/30" : "border"
      ),
      card: cx(
        "rounded-2xl p-4",
        terminal ? "border border-green-500/30 bg-green-950/20" : "border"
      ),
    };
  }, [terminal]);

  async function addSession() {
    const nextNumber = ((sessions?.[0]?.number ?? 0) + 1);
    await db.sessions.add(makeSession(campaignId, nextNumber));
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
  }

  async function delSession(id: string) {
    const ok = confirm("Delete this session and its links?");
    if (!ok) return;
    await db.sessionLinks.where({ sessionId: id }).delete();
    await db.sessions.delete(id);
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
  }

  return (
    <div className="space-y-4">
      <h1 className={cx("text-3xl font-bold", terminal && "tracking-widest")}>
        {terminal ? "SESSION LOG" : "Sessions"}
      </h1>
      <p className={ui.subtle}>
        {terminal
          ? "NOTES + LINKS TO NPCS/LOCATIONS/FACTIONS/ASSETS"
          : "Session notes plus links to NPCs/Locations/Factions/Assets."}
      </p>

      <div className={ui.card}>
        <button className={ui.button} onClick={addSession}>
          {terminal ? "ADD SESSION" : "Add session"}
        </button>
      </div>

      <ul className="space-y-2">
        {(sessions ?? []).map((s: Session) => (
          <li key={s.id} className={ui.item}>
            <div>
              <div className="font-semibold text-lg">
                #{s.number} — {s.title}
              </div>
              <div className={cx(ui.subtle, "text-sm")}>{s.date}</div>
            </div>

            <div className="flex gap-2">
              <Link className={ui.button} href={`/c/${campaignId}/sessions/${s.id}`}>
                {terminal ? "OPEN" : "Open"}
              </Link>
              <button className={ui.danger} onClick={() => delSession(s.id)}>
                {terminal ? "PURGE" : "Delete"}
              </button>
            </div>
          </li>
        ))}

        {(sessions ?? []).length === 0 && <li className={ui.subtle}>No sessions yet.</li>}
      </ul>
    </div>
  );
}
