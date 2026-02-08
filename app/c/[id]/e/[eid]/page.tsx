"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type Entity, type ModuleField, type InstalledModule } from "@/lib/db";
import { getThemeMode } from "@/lib/theme";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export default function EntityPage() {
  const params = useParams<{ id: string; eid: string }>();
  const campaignId = params.id;
  const entityId = params.eid;

  // Theme
  const [terminal, setTerminal] = useState(false);
  useEffect(() => setTerminal(getThemeMode() === "terminal"), []);

  // Entity
  const [entity, setEntity] = useState<Entity | null>(null);
  const [tagInput, setTagInput] = useState("");

  // Load entity
  useEffect(() => {
    db.entities.get(entityId).then((e) => setEntity((e as Entity) ?? null));
  }, [entityId]);

  // Enabled module ids for this campaign
  const enabledManifestIds = useLiveQuery(async () => {
    const rows = await db.campaignModules.where({ campaignId, enabled: true }).toArray();
    return rows.map((r) => r.manifestId);
  }, [campaignId]);

  // Installed modules filtered by enabled ids
  const enabledModules = useLiveQuery(async () => {
    const ids = enabledManifestIds ?? [];
    if (ids.length === 0) return [];
    const all = await db.modules.toArray();
    return all.filter((m) => ids.includes(m.manifestId));
  }, [enabledManifestIds]) as InstalledModule[] | undefined;

  // Build module fields for this entity type
  const moduleFields = useMemo(() => {
    const list: ModuleField[] = [];
    const type = entity?.type as "npc" | "location" | "faction" | "asset" | undefined;
    if (!type) return list;

    for (const mod of enabledModules ?? []) {
      const schema = mod.manifest.schema;
      const fields = schema && schema[type] ? (schema[type] as ModuleField[]) : [];
      for (const f of fields) list.push(f);
    }

    // de-duplicate by key (first wins)
    const seen = new Set<string>();
    return list.filter((f) => (seen.has(f.key) ? false : (seen.add(f.key), true)));
  }, [enabledModules, entity?.type]);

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
      tagBtn: cx(
        "rounded-xl px-3 py-1 text-sm",
        terminal ? "border border-green-500/30 hover:bg-green-500/10" : "border"
      ),
      card: cx(
        "rounded-2xl p-4",
        terminal ? "border border-green-500/30 bg-green-950/20" : "border"
      ),
    };
  }, [terminal]);

  async function save(update: Partial<Entity>) {
    await db.entities.update(entityId, { ...update, updatedAt: Date.now() });
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
    const fresh = await db.entities.get(entityId);
    setEntity((fresh as Entity) ?? null);
  }

  async function setField(key: string, value: any) {
    if (!entity) return;
    const nextData = { ...(entity.data ?? {}), [key]: value };
    await save({ data: nextData });
  }

  function addTag() {
    if (!entity) return;
    const t = tagInput.trim();
    if (!t) return;
    if (entity.tags.includes(t)) return;
    save({ tags: [...entity.tags, t] });
    setTagInput("");
  }

  function removeTag(t: string) {
    if (!entity) return;
    save({ tags: entity.tags.filter((x) => x !== t) });
  }

  if (!entity) {
    return (
      <div className={ui.card}>
        <p className={ui.subtle}>Not found.</p>
        <Link className="underline" href={`/c/${campaignId}`}>
          Back
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className={cx(ui.subtle, "text-sm")}>{entity.type.toUpperCase()}</div>
          <h1 className={cx("text-3xl font-bold", terminal && "tracking-widest")}>
            {entity.name}
          </h1>
        </div>
        <Link className={ui.button} href={`/c/${campaignId}`}>
          {terminal ? "BACK" : "Back"}
        </Link>
      </div>

      <div className={ui.card}>
        <label className="block font-semibold mb-2">Name</label>
        <input
          className={ui.input}
          value={entity.name}
          onChange={(e) => setEntity({ ...entity, name: e.target.value })}
          onBlur={() => save({ name: entity.name })}
        />
      </div>

      <div className={ui.card}>
        <label className="block font-semibold mb-2">Tags</label>
        <div className="flex gap-2">
          <input
            className={ui.input}
            placeholder={terminal ? "ADD TAG..." : "Add tag"}
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addTag();
            }}
          />
          <button className={ui.button} onClick={addTag}>
            {terminal ? "ADD" : "Add"}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {entity.tags.map((t) => (
            <button
              key={t}
              className={ui.tagBtn}
              onClick={() => removeTag(t)}
              title="Click to remove"
            >
              {t} ✕
            </button>
          ))}
          {entity.tags.length === 0 && <span className={ui.subtle}>No tags yet.</span>}
        </div>
      </div>

      {moduleFields.length > 0 && (
        <div className={ui.card}>
          <label className="block font-semibold mb-3">
            {terminal ? "MODULE FIELDS" : "Module fields"}
          </label>

          <div className="grid md:grid-cols-2 gap-3">
            {moduleFields.map((f) => {
              const current = (entity.data ?? {})[f.key];

              if (f.type === "text") {
                return (
                  <div key={f.key}>
                    <div className={cx(ui.subtle, "text-sm mb-1")}>{f.label}</div>
                    <input
                      className={ui.input}
                      value={current ?? f.default ?? ""}
                      placeholder={f.placeholder ?? ""}
                      onChange={(e) => setField(f.key, e.target.value)}
                    />
                  </div>
                );
              }

              if (f.type === "number") {
                return (
                  <div key={f.key}>
                    <div className={cx(ui.subtle, "text-sm mb-1")}>{f.label}</div>
                    <input
                      className={ui.input}
                      type="number"
                      min={f.min}
                      max={f.max}
                      value={current ?? f.default ?? 0}
                      onChange={(e) => setField(f.key, Number(e.target.value))}
                    />
                  </div>
                );
              }

              if (f.type === "textarea") {
                return (
                  <div key={f.key} className="md:col-span-2">
                    <div className={cx(ui.subtle, "text-sm mb-1")}>{f.label}</div>
                    <textarea
                      className={cx(ui.input, "min-h-[120px]")}
                      value={current ?? f.default ?? ""}
                      placeholder={f.placeholder ?? ""}
                      onChange={(e) => setField(f.key, e.target.value)}
                    />
                  </div>
                );
              }

              return (
                <div key={f.key}>
                  <div className={cx(ui.subtle, "text-sm mb-1")}>{f.label}</div>
                  <select
                    className={ui.input}
                    value={current ?? f.default ?? ""}
                    onChange={(e) => setField(f.key, e.target.value)}
                  >
                    <option value="">{terminal ? "SELECT..." : "Select..."}</option>
                    {f.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className={ui.card}>
        <label className="block font-semibold mb-2">Notes</label>
        <textarea
          className={cx(ui.input, "min-h-[240px]")}
          value={entity.notes}
          onChange={(e) => setEntity({ ...entity, notes: e.target.value })}
          onBlur={() => save({ notes: entity.notes })}
          placeholder={terminal ? "NOTES..." : "Notes…"}
        />
        <p className={cx(ui.subtle, "text-sm mt-2")}>Saves when you click out of the box.</p>
      </div>
    </div>
  );
}
