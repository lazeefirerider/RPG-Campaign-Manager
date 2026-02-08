"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, makeSessionLink, type Entity, type Session, type SessionLink } from "@/lib/db";
import { getThemeMode } from "@/lib/theme";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function labelForType(t: string) {
  if (t === "npc") return "NPC";
  if (t === "location") return "Location";
  if (t === "faction") return "Faction";
  return "Asset";
}

export default function SessionDetailPage() {
  const params = useParams<{ id: string; sid: string }>();
  const campaignId = params.id;
  const sessionId = params.sid;

  const [terminal, setTerminal] = useState(false);
  useEffect(() => setTerminal(getThemeMode() === "terminal"), []);

  const session = useLiveQuery(() => db.sessions.get(sessionId), [sessionId]) as Session | undefined;

  const links = useLiveQuery(async () => {
    const list = await db.sessionLinks.where({ sessionId }).toArray();
    list.sort((a, b) => b.createdAt - a.createdAt);
    return list;
  }, [sessionId]) as SessionLink[] | undefined;

  const entities = useLiveQuery(async () => {
    const list = await db.entities.where({ campaignId }).toArray();
    list.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
    return list;
  }, [campaignId]) as Entity[] | undefined;

  const [pick, setPick] = useState<string>(""); // entityId
  const [filter, setFilter] = useState("");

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
      row: cx(
        "rounded-2xl p-4 flex items-start justify-between gap-4",
        terminal ? "border border-green-500/30" : "border"
      ),
      tag: cx(
        "text-xs px-2 py-1 rounded-lg",
        terminal ? "border border-green-500/30 text-green-200/80" : "border opacity-70"
      ),
    };
  }, [terminal]);

  async function saveSession(update: Partial<Session>) {
    await db.sessions.update(sessionId, { ...update, updatedAt: Date.now() });
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
  }

  async function addLink() {
    if (!pick) return;
    // prevent duplicates
    const exists = await db.sessionLinks
      .where({ sessionId, entityId: pick })
      .count();
    if (exists > 0) return;

    await db.sessionLinks.add(makeSessionLink(campaignId, sessionId, pick));
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
    setPick("");
  }

  async function removeLink(id: string) {
    await db.sessionLinks.delete(id);
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
  }

  async function updateLinkNote(linkId: string, note: string) {
    await db.sessionLinks.update(linkId, { note });
  }

  const linkedEntityIds = useMemo(() => new Set((links ?? []).map((l) => l.entityId)), [links]);

  const entityById = useMemo(() => {
    const m = new Map<string, Entity>();
    (entities ?? []).forEach((e) => m.set(e.id, e));
    return m;
  }, [entities]);

    const enabledManifestIds = useLiveQuery(async () => {
    const rows = await db.campaignModules.where({ campaignId, enabled: true }).toArray();
    return rows.map((r) => r.manifestId);
    }, [campaignId]);

    const enabledModules = useLiveQuery(async () => {
     const ids = enabledManifestIds ?? [];
     if (ids.length === 0) return [];
    const all = await db.modules.toArray();
    return all.filter((m) => ids.includes(m.manifestId));
    }, [enabledManifestIds]) as InstalledModule[] | undefined;

    const moduleFields = useMemo(() => {
  const list: ModuleField[] = [];
  const type = entity?.type as "npc" | "location" | "faction" | "asset" | undefined;
  if (!type) return list;

  for (const mod of enabledModules ?? []) {
    const schema = mod.manifest.schema;
    const fields =
      schema && schema[type]
        ? (schema[type] as ModuleField[])
        : [];

    for (const f of fields) list.push(f);
  }

  // de-duplicate by key (first wins)
  const seen = new Set<string>();
  return list.filter((f) => (seen.has(f.key) ? false : (seen.add(f.key), true)));
}, [enabledModules, entity?.type]);


  for (const mod of (enabledModules ?? [])) {
    const schema = mod.manifest.schema;
const fields =
  type && schema && schema[type]
    ? (schema[type] as ModuleField[])
    : [];
    for (const f of fields) list.push(f);
  }

     // prevent duplicate keys (first wins)
     const seen = new Set<string>();
     return list.filter((f) => (seen.has(f.key) ? false : (seen.add(f.key), true)));
    }, [enabledModules, entity?.type]);


  const pickOptions = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return (entities ?? [])
      .filter((e) => !linkedEntityIds.has(e.id))
      .filter((e) => {
        if (!q) return true;
        return (
          e.name.toLowerCase().includes(q) ||
          e.type.toLowerCase().includes(q) ||
          e.tags.join(" ").toLowerCase().includes(q)
        );
      })
      .slice(0, 200); // keep dropdown sane
  }, [entities, linkedEntityIds, filter]);

  if (!session) {
    return (
      <div className={ui.card}>
        <p className={ui.subtle}>Session not found.</p>
        <Link className="underline" href={`/c/${campaignId}/sessions`}>Back to sessions</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className={cx(ui.subtle, "text-sm")}>{terminal ? "SESSION" : "Session"}</div>
          <h1 className={cx("text-3xl font-bold", terminal && "tracking-widest")}>
            #{session.number} — {session.title}
          </h1>
          <div className={cx(ui.subtle, "text-sm mt-1")}>{session.date}</div>
        </div>
        <Link className={ui.button} href={`/c/${campaignId}/sessions`}>
          {terminal ? "BACK" : "Back"}
        </Link>
      </div>

      <div className={ui.card}>
        <div className="grid md:grid-cols-4 gap-2">
          <div>
            <label className="block font-semibold mb-2">{terminal ? "NUMBER" : "Number"}</label>
            <input
              className={ui.input}
              type="number"
              value={session.number}
              onChange={(e) => saveSession({ number: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block font-semibold mb-2">{terminal ? "DATE" : "Date"}</label>
            <input
              className={ui.input}
              type="date"
              value={session.date}
              onChange={(e) => saveSession({ date: e.target.value })}
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-semibold mb-2">{terminal ? "TITLE" : "Title"}</label>
            <input
              className={ui.input}
              value={session.title}
              onChange={(e) => saveSession({ title: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div className={ui.card}>
        <label className="block font-semibold mb-2">{terminal ? "NOTES" : "Notes"}</label>
        <textarea
          className={cx(ui.input, "min-h-[260px]")}
          value={session.notes}
          onChange={(e) => saveSession({ notes: e.target.value })}
          placeholder={terminal ? "SESSION LOG..." : "Session notes…"}
        />
        <p className={cx(ui.subtle, "text-sm mt-2")}>
          {terminal ? "AUTO-SAVED ON CHANGE." : "Auto-saved as you type."}
        </p>
      </div>

      <div className={ui.card}>
        <h2 className={cx("text-xl font-bold mb-2", terminal && "tracking-wider")}>
          {terminal ? "LINKED ITEMS" : "Linked NPCs / Locations / Factions / Assets"}
        </h2>
        <p className={cx(ui.subtle, "text-sm mb-3")}>
          {terminal
            ? "ADD ANYTHING THAT APPEARED IN THIS SESSION."
            : "Add anything that appeared in this session."}
        </p>

        <div className="grid md:grid-cols-5 gap-2">
          <input
            className={cx(ui.input, "md:col-span-2")}
            placeholder={terminal ? "FILTER..." : "Filter options…"}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />

          <select
            className={cx(ui.input, "md:col-span-2")}
            value={pick}
            onChange={(e) => setPick(e.target.value)}
          >
            <option value="">{terminal ? "SELECT ENTITY..." : "Select an item…"}</option>
            {pickOptions.map((e) => (
              <option key={e.id} value={e.id}>
                {labelForType(e.type)}: {e.name}
              </option>
            ))}
          </select>

          <button className={ui.button} onClick={addLink}>
            {terminal ? "LINK" : "Link"}
          </button>
        </div>

        <div className="mt-4 space-y-2">
          {(links ?? []).map((l) => {
            const ent = entityById.get(l.entityId);
            if (!ent) return null;

            return (
              <div key={l.id} className={ui.row}>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold">
                      {labelForType(ent.type)}: {ent.name}
                    </span>
                    {ent.tags.slice(0, 6).map((t) => (
                      <span key={t} className={ui.tag}>
                        {t}
                      </span>
                    ))}
                  </div>

                  <div className="mt-2">
                    <label className={cx(ui.subtle, "text-sm")}>
                      {terminal ? "NOTE" : "Note"}{" "}
                      {terminal ? "(OPTIONAL)" : "(optional)"}
                    </label>
                    <input
                      className={cx(ui.input, "mt-1")}
                      value={l.note}
                      onChange={(e) => updateLinkNote(l.id, e.target.value)}
                      placeholder={terminal ? "E.G. MET AT THE BAR..." : "e.g. met at the bar"}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Link className={ui.button} href={`/c/${campaignId}/e/${ent.id}`}>
                    {terminal ? "OPEN" : "Open"}
                  </Link>
                  <button className={ui.danger} onClick={() => removeLink(l.id)}>
                    {terminal ? "UNLINK" : "Unlink"}
                  </button>
                </div>
              </div>
            );
          })}

          {(links ?? []).length === 0 && (
            <div className={ui.subtle}>{terminal ? "NO LINKS YET." : "No links yet."}</div>
          )}
        </div>
      </div>
    </div>
  );
}
