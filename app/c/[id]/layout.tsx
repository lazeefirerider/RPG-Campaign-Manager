"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type Campaign } from "@/lib/db";
import { getThemeMode, type ThemeMode } from "@/lib/theme";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export default function CampaignLayout({ children }: { children: React.ReactNode }) {
  const params = useParams<{ id: string }>();
  const pathname = usePathname();
  const id = params.id;

  const [mode, setMode] = useState<ThemeMode>("simple");
  useEffect(() => setMode(getThemeMode()), []);

  const campaign = useLiveQuery(() => db.campaigns.get(id), [id]) as Campaign | undefined;

  const terminal = mode === "terminal";

  const shell = cx("min-h-screen", terminal && "bg-black text-green-200");
  const frame = cx("max-w-6xl mx-auto p-6");
  const panel = cx(
    "rounded-2xl",
    terminal ? "border border-green-500/30 shadow-[0_0_24px_rgba(34,197,94,0.12)]" : "border"
  );

  const sidebar = cx(
    "p-4",
    terminal ? "bg-green-950/20 border-r border-green-500/20" : "bg-white/40 border-r"
  );

  const main = cx("p-6");

  const navItem = (href: string, label: string) => {
    const active = pathname === href;
    return (
      <Link
        href={href}
        className={cx(
          "block rounded-xl px-3 py-2 mb-2",
          terminal
            ? cx(
                "border border-transparent hover:border-green-500/30 hover:bg-green-500/5",
                active && "border-green-500/40 bg-green-500/10"
              )
            : cx("hover:bg-black/5", active && "bg-black/10")
        )}
      >
        <span className={cx("font-semibold", terminal && "tracking-wider")}>
          {terminal ? `> ${label.toUpperCase()}` : label}
        </span>
      </Link>
    );
  };

  return (
    <div className={shell}>
      <div className={frame}>
        <div className={cx(panel, "overflow-hidden")}>
          <div className="grid md:grid-cols-[260px_1fr]">
            <aside className={sidebar}>
              <div className="mb-4">
                <div className={cx("text-sm", terminal ? "text-green-200/70" : "opacity-70")}>
                  {terminal ? "ACTIVE CAMPAIGN" : "Campaign"}
                </div>
                <div className={cx("text-lg font-bold", terminal && "tracking-widest")}>
                  {campaign?.name ?? "Loading…"}
                </div>
              </div>

              {navItem(`/c/${id}`, "Overview")}
              {navItem(`/c/${id}/sessions`, "Sessions")}
              {navItem(`/c/${id}/counters`, "Counters")}
              {navItem(`/c/${id}/npcs`, "NPCs")}
              {navItem(`/c/${id}/locations`, "Locations")}
              {navItem(`/c/${id}/factions`, "Factions")}
              {navItem(`/c/${id}/assets`, "Assets")}
              {navItem(`/c/${id}/modules`, "Modules")}


              <div className="mt-6 pt-4 border-t border-black/10">
                <Link
                  href="/"
                  className={cx(
                    "block rounded-xl px-3 py-2",
                    terminal
                      ? "border border-green-500/30 hover:bg-green-500/5"
                      : "border hover:bg-black/5"
                  )}
                >
                  {terminal ? "< BACK TO CAMPAIGNS" : "Back to campaigns"}
                </Link>
              </div>
            </aside>

            <main className={main}>{children}</main>
          </div>
        </div>
      </div>
    </div>
  );
}
