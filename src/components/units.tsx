"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { formatSpec, type UnitSystem } from "@/lib/units";
import type { SpecKey } from "@/lib/types";

const Ctx = createContext<{ sys: UnitSystem; setSys: (s: UnitSystem) => void }>({ sys: "metric", setSys: () => {} });

export function UnitProvider({ children }: { children: React.ReactNode }) {
  const [sys, setSysState] = useState<UnitSystem>("metric");
  useEffect(() => {
    const s = localStorage.getItem("anatomotive:units");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser-only state after hydration
    if (s === "imperial" || s === "metric") setSysState(s);
  }, []);
  const setSys = (s: UnitSystem) => {
    setSysState(s);
    localStorage.setItem("anatomotive:units", s);
  };
  return <Ctx.Provider value={{ sys, setSys }}>{children}</Ctx.Provider>;
}

export const useUnits = () => useContext(Ctx);

export function UnitToggle() {
  const { sys, setSys } = useUnits();
  return (
    <div role="radiogroup" aria-label="Unit system" className="flex items-center rounded-full border border-platinum bg-white p-0.5 text-[11px] num">
      {(["metric", "imperial"] as const).map((s) => (
        <button
          key={s}
          role="radio"
          aria-checked={sys === s}
          onClick={() => setSys(s)}
          className={`rounded-full px-2.5 py-1 uppercase tracking-wider transition-colors ${sys === s ? "bg-graphite text-white" : "text-steel hover:text-graphite"}`}
        >
          {s === "metric" ? "Metric" : "Imperial"}
        </button>
      ))}
    </div>
  );
}

export function Spec({ k, v, className }: { k: SpecKey; v: number; className?: string }) {
  const { sys } = useUnits();
  const f = formatSpec(k, v, sys);
  return (
    <span className={className}>
      <span className="num">{f.value}</span>
      {f.unit && <span className="ml-1 text-steel text-[0.8em]">{f.unit}</span>}
    </span>
  );
}
