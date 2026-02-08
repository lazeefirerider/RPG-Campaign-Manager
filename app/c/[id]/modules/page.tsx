"use client";

import { useParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { db, makeCampaignModule, makeInstalledModule, type InstalledModule, type ModuleManifest } from "@/lib/db";
import { getThemeMode } from "@/lib/theme";

function cx(...p: Array<string | false | null | undefined>) {
  return p.filter(Boolean).join(" ");
}

function safeParseManifest(text: string): ModuleManifest {
  const m = JSON.parse(text);

  // minimal validation (keep it simple)
  if (!m?.id || !m?.name || !m?.version || !m?.schema) {
    throw new Error("Invalid module JSON: missing id/name/version/schema");
  }
  if (typeof m.id !== "string" || typeof m.name !== "string" || typeof m.version !== "string") {
    throw new Error("Invalid module JSON: id/name/version must be strings");
  }
  return m as ModuleManifest;
}

export default function ModulesPage() {
  const params = useParams<{ id: string }>();
  const campaignId = params.id;

  const [terminal, setTerminal] = useState(false);
  useEffect(() => setTerminal(getThemeMode() === "terminal"), []);

  const installed = useLiveQuery(() => db.modules.orderBy("updatedAt").reverse().toArray(), [], []);
  const campaignMods = useLiveQuery(() => db.campaignModules.where({ campaignId }).toArray(), [campaignId], []);

  const enabledSet = useMemo(() => {
    const s = new Set<string>();
    (campaignMods ?? []).forEach((cm) => cm.enabled && s.add(cm.manifestId));
    return s;
  }, [campaignMods]);

  const ui = useMemo(() => ({
    subtle: terminal ? "text-green-200/70" : "opacity-70",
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
      "rounded-2xl p-4 flex items-start justify-between gap-4",
      terminal ? "border border-green-500/30" : "border"
    ),
  }), [terminal]);

  async function ensureCampaignRow(manifestId: string) {
    const exists = await db.campaignModules.where({ campaignId, manifestId }).count();
    if (exists === 0) {
      await db.campaignModules.add(makeCampaignModule(campaignId, manifestId));
    }
  }

  async function onInstallFile(file: File) {
    const text = await file.text();
    const manifest = safeParseManifest(text);

    // prevent duplicates by manifestId
    const existing = await db.modules.where({ manifestId: manifest.id }).first();
    if (existing) {
      // overwrite/update existing
      await db.modules.update(existing.id, {
        name: manifest.name,
        version: manifest.version,
        manifest,
        updatedAt: Date.now(),
      });
    } else {
      await db.modules.add(makeInstalledModule(manifest));
    }

    await ensureCampaignRow(manifest.id);
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
    alert(`Installed module: ${manifest.name} (${manifest.version})`);
  }

  async function toggleEnable(mod: InstalledModule, enabled: boolean) {
    await ensureCampaignRow(mod.manifestId);

    const row = await db.campaignModules.where({ campaignId, manifestId: mod.manifestId }).first();
    if (!row) return;

    await db.campaignModules.update(row.id, { enabled, enabledAt: enabled ? Date.now() : undefined });
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });

    // If enabling and module declares counters, create missing counters
    if (enabled && mod.manifest.counters?.length) {
      for (const c of mod.manifest.counters) {
        const exists = await db.counters.where({ campaignId, name: c.name }).count();
        if (exists === 0) {
          await db.counters.add({
            id: crypto.randomUUID(),
            campaignId,
            name: c.name,
            value: c.value ?? 0,
            max: c.max,
            notes: c.notes ?? "",
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        }
      }
    }
  }

  async function uninstall(mod: InstalledModule) {
    const ok = confirm(`Uninstall "${mod.name}"? (It will NOT delete data already saved into entities.)`);
    if (!ok) return;

    await db.modules.delete(mod.id);
    await db.campaignModules.where({ campaignId, manifestId: mod.manifestId }).delete();
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
  }

  return (
    <div className="space-y-4">
      <h1 className={cx("text-3xl font-bold", terminal && "tracking-widest")}>
        {terminal ? "MODULES" : "Modules"}
      </h1>
      <p className={ui.subtle}>
        {terminal
          ? "SCHEMA-ONLY // NO RULES TEXT // LOCAL INSTALL"
          : "Schema-only modules add extra fields. No rules text is included. Install from a local JSON file."}
      </p>

      <div className={ui.card}>
        <div className="font-bold mb-2">{terminal ? "INSTALL MODULE (JSON)" : "Install module (JSON)"}</div>
        <input
          type="file"
          accept="application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onInstallFile(f);
          }}
        />
        <div className={cx(ui.subtle, "text-sm mt-2")}>
          {terminal
            ? "MODULES ARE STORED LOCALLY IN THIS BROWSER."
            : "Modules are stored locally in your browser (IndexedDB)."}
        </div>
      </div>

      <div className="space-y-2">
        {(installed ?? []).map((m) => {
          const enabled = enabledSet.has(m.manifestId);
          return (
            <div key={m.id} className={ui.item}>
              <div className="flex-1">
                <div className="font-semibold text-lg">{m.name}</div>
                <div className={cx(ui.subtle, "text-sm")}>
                  id: {m.manifestId} • v{m.version}
                </div>
                {m.manifest.description && <div className={cx(ui.subtle, "text-sm mt-1")}>{m.manifest.description}</div>}
              </div>

              <div className="flex gap-2">
                <button className={ui.button} onClick={() => toggleEnable(m, !enabled)}>
                  {enabled ? (terminal ? "DISABLE" : "Disable") : (terminal ? "ENABLE" : "Enable")}
                </button>
                <button className={ui.danger} onClick={() => uninstall(m)}>
                  {terminal ? "UNINSTALL" : "Uninstall"}
                </button>
              </div>
            </div>
          );
        })}

        {(installed ?? []).length === 0 && (
          <div className={ui.subtle}>No modules installed yet.</div>
        )}
      </div>
    </div>
  );
}
