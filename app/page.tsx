"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, makeCampaign, type Campaign } from "@/lib/db";
import { getThemeMode, setThemeMode, type ThemeMode } from "@/lib/theme";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function formatDate(ms: number) {
  return new Date(ms).toLocaleString();
}

export default function HomePage() {
  const campaigns = useLiveQuery(
    () => db.campaigns.orderBy("updatedAt").reverse().toArray(),
    [],
    []
  );

  const [name, setName] = useState("");
  const [mode, setMode] = useState<ThemeMode>("simple");

  useEffect(() => {
    setMode(getThemeMode());
  }, []);

  const ui = useMemo(() => {
    const terminal = mode === "terminal";

    return {
      page: cx(
        "min-h-screen p-6",
        terminal && "bg-black text-green-200"
      ),
      card: cx(
        "max-w-3xl mx-auto rounded-2xl p-6",
        terminal ? "border border-green-500/40 shadow-[0_0_24px_rgba(34,197,94,0.15)]" : "border"
      ),
      subtle: cx(terminal ? "text-green-200/70" : "opacity-70"),
      h1: cx("text-3xl font-bold", terminal && "tracking-widest"),
      h2: cx("text-xl font-bold mb-3", terminal && "tracking-wider"),
      panel: cx(
        "mt-8 rounded-2xl p-4",
        terminal ? "border border-green-500/30 bg-green-950/20" : "border"
      ),
      input: cx(
        "w-full rounded-xl p-3 bg-transparent",
        terminal ? "border border-green-500/40 placeholder:text-green-200/40" : "border"
      ),
      button: cx(
        "rounded-xl px-4 py-2 font-semibold",
        terminal ? "border border-green-500/50 hover:bg-green-500/10" : "border"
      ),
      dangerButton: cx(
        "rounded-xl px-4 py-2",
        terminal ? "border border-red-500/50 text-red-200 hover:bg-red-500/10" : "border"
      ),
      listItem: cx(
        "rounded-2xl p-4 flex items-center justify-between gap-4",
        terminal ? "border border-green-500/30" : "border"
      ),
      tag: cx(
        "text-xs px-2 py-1 rounded-lg",
        terminal ? "border border-green-500/30 text-green-200/80" : "border opacity-70"
      ),
      link: cx(
        "underline",
        terminal ? "decoration-green-400/60" : ""
      ),
    };
  }, [mode]);

  {/* LEGAL / DISCLAIMER */}
<div className={ui.card}>
  <div className={cx("font-bold text-lg", mode === "terminal"
 && "tracking-widest")}>
    {mode === "terminal" ? "LEGAL / DISCLAIMER" : "Legal / Disclaimer"}

  </div>

  <p className={cx(ui.subtle, "mt-2 text-sm")}>
    {mode === "terminal"
      ? "NO RULEBOOK CONTENT IS INCLUDED. THIS IS A GENERIC NOTE/ORGANISER TOOL."
      : "No rulebook content is included. This is a generic campaign organiser / note tool."}
  </p>

  <details className="mt-3">
    <summary className={cx(ui.button, "inline-block cursor-pointer select-none")}>
      {mode === "terminal"
 ? "SHOW DETAILS" : "Show details"}
    </summary>

    <div className={cx(ui.subtle, "mt-3 space-y-2 text-sm")}>
      <p>
        This app does <strong>not</strong> include copyrighted text, tables, rules, setting
        content, or images from any commercial RPG products.
      </p>

      <p>
        Any game-specific data (including “modules”) is created and installed by the user.
        You are responsible for ensuring you have the rights to any material you import or enter.
      </p>

      <p>
        <strong>Local data:</strong> Campaign data is stored on your device (in your browser’s
        local storage / IndexedDB). If you clear browser data, you may lose campaigns.
        Use Backup/Export regularly.
      </p>

      <p>
        This project is unofficial and not affiliated with, endorsed by, or approved by any
        publishers. All trademarks and product names are the property of their respective owners.
      </p>

      <p className={cx(ui.subtle, mode === "terminal"
 ? "text-green-200/60" : "")}>
        Tip: For sharing, use Option A (downloadable) so users run it locally.
      </p>
    </div>
  </details>
</div>


  async function createCampaign() {
    const n = name.trim();
    if (!n) return;
    const now = Date.now();
    await db.campaigns.add({ ...makeCampaign(n), updatedAt: now });
    setName("");
  }

  async function deleteCampaign(id: string) {
    const ok = confirm("Delete this campaign and all its data?");
    if (!ok) return;
    await db.entities.where("campaignId").equals(id).delete();
    await db.campaigns.delete(id);
  }

  function toggleTheme() {
    const next: ThemeMode = mode === "simple" ? "terminal" : "simple";
    setMode(next);
    setThemeMode(next);
  }

  return (
    <main className={ui.page}>
      <div className={ui.card}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className={ui.h1}>
              {mode === "terminal" ? "CAMPAIGN CONSOLE :: LOCAL" : "Campaign Console"}
            </h1>
            <p className={ui.subtle}>
              {mode === "terminal"
                ? "OFFLINE MODE // DATA STORED ON THIS DEVICE"
                : "Local-only RPG campaign manager (no web hosting)."}
            </p>

            <div className="mt-3 flex gap-2 flex-wrap">
              <span className={ui.tag}>Local DB: IndexedDB</span>
              <span className={ui.tag}>Backups: JSON export</span>
              <Link className={ui.link} href="/backup">
                Backup
              </Link>
            </div>
          </div>

          <button className={ui.button} onClick={toggleTheme} title="Toggle theme">
            {mode === "terminal" ? "SIMPLE UI" : "TERMINAL UI"}
          </button>
        </div>

        <div className={ui.panel}>
          <h2 className={ui.h2}>{mode === "terminal" ? "NEW CAMPAIGN" : "Create campaign"}</h2>

          <div className="grid md:grid-cols-4 gap-2">
            <input
              className={cx(ui.input, "md:col-span-3")}
              placeholder={mode === "terminal" ? "ENTER CAMPAIGN NAME..." : "Campaign name (e.g. Pirates of Drinax)"}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") createCampaign();
              }}
            />
            <button className={ui.button} onClick={createCampaign}>
              {mode === "terminal" ? "CREATE" : "Add"}
            </button>
          </div>
        </div>

        <div className="mt-8">
          <h2 className={ui.h2}>{mode === "terminal" ? "CAMPAIGNS" : "Your campaigns"}</h2>

          <ul className="space-y-2">
            {(campaigns ?? []).map((c: Campaign) => (
              <li key={c.id} className={ui.listItem}>
                <div>
                  <div className="font-semibold text-lg">{c.name}</div>
                  <div className={cx(ui.subtle, "text-sm")}>Updated: {formatDate(c.updatedAt)}</div>
                </div>

                <div className="flex gap-2">
                  <Link className={ui.button} href={`/c/${c.id}`}>
                    {mode === "terminal" ? "OPEN" : "Open"}
                  </Link>
                  <button className={ui.dangerButton} onClick={() => deleteCampaign(c.id)}>
                    {mode === "terminal" ? "PURGE" : "Delete"}
                  </button>
                </div>
              </li>
            ))}

            {(campaigns ?? []).length === 0 && (
              <li className={ui.subtle}>{mode === "terminal" ? "NO CAMPAIGNS FOUND." : "No campaigns yet."}</li>
            )}
         
         <p className={cx(ui.subtle, "text-xs mt-6")}>
  Unofficial fan-made campaign organiser. No copyrighted rulebook content included.
</p>

          </ul>
        </div>
      </div>
    </main>
  );
}
