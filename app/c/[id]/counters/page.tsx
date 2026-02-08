"use client";

import { useParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { db, makeCounter, type Counter } from "@/lib/db";
import { getThemeMode } from "@/lib/theme";

function cx(...p: Array<string | false | null | undefined>) {
  return p.filter(Boolean).join(" ");
}

export default function CountersPage() {
  const params = useParams<{ id: string }>();
  const campaignId = params.id;

  const [terminal, setTerminal] = useState(false);
  useEffect(() => setTerminal(getThemeMode() === "terminal"), []);

  const [name, setName] = useState("");

  const counters = useLiveQuery(
    () => db.counters.where({ campaignId }).toArray(),
    [campaignId],
    []
  );

  const ui = useMemo(() => ({
    subtle: terminal ? "text-green-200/70" : "opacity-70",
    input: cx(
      "w-full rounded-xl p-3 bg-transparent",
      terminal ? "border border-green-500/40 placeholder:text-green-200/40" : "border"
    ),
    button: cx(
      "rounded-xl px-3 py-2 font-semibold",
      terminal ? "border border-green-500/50 hover:bg-green-500/10" : "border"
    ),
    danger: cx(
      "rounded-xl px-3 py-2",
      terminal ? "border border-red-500/50 text-red-200 hover:bg-red-500/10" : "border"
    ),
    card: cx(
      "rounded-2xl p-4",
      terminal ? "border border-green-500/30 bg-green-950/20" : "border"
    ),
  }), [terminal]);

  async function addCounter() {
    const n = name.trim();
    if (!n) return;
    await db.counters.add(makeCounter(campaignId, n));
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
    setName("");
  }

  async function update(c: Counter, patch: Partial<Counter>) {
    await db.counters.update(c.id, { ...patch, updatedAt: Date.now() });
    await db.campaigns.update(campaignId, { updatedAt: Date.now() });
  }

  async function remove(id: string) {
    const ok = confirm("Delete this counter?");
    if (!ok) return;
    await db.counters.delete(id);
  }

  return (
    <div className="space-y-4">
      <h1 className={cx("text-3xl font-bold", terminal && "tracking-widest")}>
        {terminal ? "COUNTERS & CLOCKS" : "Counters"}
      </h1>
      <p className={ui.subtle}>
        {terminal
          ? "NUMERIC TRACKERS // SYSTEM AGNOSTIC"
          : "Numeric trackers for anything: heat, favour, fuel, supplies, clocks."}
      </p>

      <div className={ui.card}>
        <div className="grid md:grid-cols-4 gap-2">
          <input
            className={cx(ui.input, "md:col-span-3")}
            placeholder={terminal ? "NEW COUNTER NAME..." : "New counter name"}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addCounter()}
          />
          <button className={ui.button} onClick={addCounter}>
            {terminal ? "ADD" : "Add"}
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        {counters.map((c) => (
          <div key={c.id} className={ui.card}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-lg">{c.name}</div>
                {c.max != null && (
                  <div className={ui.subtle}>Max: {c.max}</div>
                )}
              </div>
              <button className={ui.danger} onClick={() => remove(c.id)}>
                ✕
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <button
                className={ui.button}
                onClick={() => update(c, { value: c.value - 1 })}
              >
                −
              </button>

              <div className="text-2xl font-bold min-w-[48px] text-center">
                {c.value}
              </div>

              <button
                className={ui.button}
                onClick={() => update(c, { value: c.value + 1 })}
              >
                +
              </button>

              <input
                type="number"
                className={cx(ui.input, "w-24")}
                placeholder="Max"
                value={c.max ?? ""}
                onChange={(e) =>
                  update(c, {
                    max: e.target.value === "" ? undefined : Number(e.target.value),
                  })
                }
              />
            </div>

            <textarea
              className={cx(ui.input, "mt-3 min-h-[80px]")}
              placeholder={terminal ? "NOTES..." : "Notes…"}
              value={c.notes}
              onChange={(e) => update(c, { notes: e.target.value })}
            />
          </div>
        ))}

        {counters.length === 0 && (
          <div className={ui.subtle}>No counters yet.</div>
        )}
      </div>
    </div>
  );
}
