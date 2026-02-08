"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { db, makeEntity, type Entity } from "@/lib/db";
import { getThemeMode } from "@/lib/theme";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export default function FactionListPage() {
  const params = useParams<{ id: string }>();
  const campaignId = params.id;

  const [terminal, setTerminal] = useState(false);
  useEffect(() => setTerminal(getThemeMode() === "terminal"), []);

  const [q, setQ] = useState("");
  const [newName, setNewName] = useState("");

  const rows = useLiveQuery(async () => {
    const list = await db.entities.where({ campaignId, type: "faction" }).toArray();
    list.sort((a, b) => b.updatedAt - a.updatedAt);
    return list;
  }, [campaignId]);

  const ui = useMemo(() => {
    return {
      subtle: terminal ? "text-green-200/70" : "opacity-70",
      input: cx(
        "w-full rounded-xl p-3 bg-transparent",
        terminal ? "border border-green-500/40 placeholder:text-green-200/40" : "border"
      ),
      button: cx(
        "rounded-xl px-4 py-2 font-semibold",
        terminal ? "border border-green-500/50 hover:bg-green-500/10" : "border"
      ),
      danger: cx(
        "rounded-xl px-4 py-2",
        terminal ? "border border-red-500/50 text-red-200 hover:bg-red-500/10" : "border"
      ),
      card: cx(
        "rounded-2xl p-4",
        terminal ? "border border-green-500/30 bg-green-950/20" : "border"
      ),
      item: cx(
        "rounded-2xl p-4 flex items-center justify-between gap-4",
        terminal ? "border border-green-500/30" : "border"
      ),
    };
  }, [terminal]);

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return (rows ?? []).filter((e) => {
      if (!qq) return true;
      return (
        e.name.toLowerCase().includes(qq) ||
        e.notes.toLowerCase().includes(qq) ||
        e.tags.join(" ").toLowerCase().includes(qq)
      );
    });
  }, [rows, q]);

  async function add() {
    const n = newName.trim();
    if (!n) return;
    await db.entities.add(makeEntity(campaignId, "faction", n));
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
    setNewName("");
  }

  async function del(id: string) {
    const ok = confirm("Delete this faction?");
    if (!ok) return;
    await db.entities.delete(id);
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
  }

  return (
    <div className="space-y-4">
      <h1 className={cx("text-3xl font-bold", terminal && "tracking-widest")}>
        {terminal ? "FACTIONS" : "Factions"}
      </h1>
      <p className={ui.subtle}>
        {terminal
          ? "HOUSES, GUILDS, PIRATE BANDS, MEGACORPS // RELATIONSHIPS LATER VIA MODULE"
          : "Houses, guilds, pirate bands, megacorps. (Relationship tracking will come later.)"}
      </p>

      <div className={ui.card}>
        <div className="grid md:grid-cols-4 gap-2">
          <input
            className={cx(ui.input, "md:col-span-3")}
            placeholder={terminal ? "NEW FACTION..." : "New faction name"}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") add();
            }}
          />
          <button className={ui.button} onClick={add}>
            {terminal ? "ADD" : "Add"}
          </button>
        </div>

        <div className="mt-3">
          <input
            className={ui.input}
            placeholder={terminal ? "SEARCH NAME / TAGS / NOTES..." : "Search name, tags, notes…"}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <ul className="space-y-2">
        {filtered.map((e: Entity) => (
          <li key={e.id} className={ui.item}>
            <div>
              <div className="font-semibold text-lg">{e.name}</div>
              {e.tags.length > 0 && (
                <div className={cx(ui.subtle, "text-sm")}>Tags: {e.tags.join(", ")}</div>
              )}
            </div>

            <div className="flex gap-2">
              <Link className={ui.button} href={`/c/${campaignId}/e/${e.id}`}>
                {terminal ? "OPEN" : "Open"}
              </Link>
              <button className={ui.danger} onClick={() => del(e.id)}>
                {terminal ? "PURGE" : "Delete"}
              </button>
            </div>
          </li>
        ))}

        {filtered.length === 0 && <li className={ui.subtle}>Nothing found.</li>}
      </ul>
    </div>
  );
}
