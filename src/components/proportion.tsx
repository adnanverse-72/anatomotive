"use client";
// Dimensional schematic: rectangles drawn strictly to the documented length / height / width /
// wheelbase. It intentionally does NOT depict the car's shape (we hold no licensed geometry).
import { useUnits } from "./units";

export function ProportionSchematic({ length, width, height, wheelbase }: { length?: number; width?: number; height?: number; wheelbase?: number }) {
  const { sys } = useUnits();
  if (!length) return null;
  const fmt = (mm: number) => (sys === "metric" ? `${Math.round(mm).toLocaleString()} mm` : `${(mm / 25.4).toFixed(1)} in`);
  const W = 640, scale = (W - 80) / length;
  const L = length * scale, H = (height ?? 0) * scale, B = (width ?? 0) * scale, WB = (wheelbase ?? 0) * scale;
  const baseY = 40 + Math.max(H, 40);
  const r = Math.min(Math.max(H * 0.22, 10), 28);
  const ox = 40, axleF = ox + (L - WB) / 2, axleR = axleF + WB;
  return (
    <figure className="surface-grid rounded-sm border border-platinum p-4">
      <svg viewBox={`0 0 ${W} ${baseY + (B ? B + 70 : 40)}`} className="w-full" role="img" aria-label="Dimensional schematic drawn to documented dimensions">
        <g fill="none" stroke="#222326" strokeWidth="1">
          {H > 0 && <rect x={ox} y={baseY - H} width={L} height={H} strokeDasharray="3 3" />}
          {!H && <line x1={ox} x2={ox + L} y1={baseY} y2={baseY} />}
          {WB > 0 && (
            <>
              <circle cx={axleF} cy={baseY - r} r={r} />
              <circle cx={axleR} cy={baseY - r} r={r} />
              <line x1={axleF} x2={axleR} y1={baseY + 14} y2={baseY + 14} stroke="#8c5f35" />
              <text x={(axleF + axleR) / 2} y={baseY + 28} textAnchor="middle" fill="#8c5f35" stroke="none" fontSize="10" fontFamily="var(--font-mono)">wheelbase {fmt(wheelbase!)}</text>
            </>
          )}
          <line x1={ox} x2={ox + L} y1={22} y2={22} stroke="#a1a1aa" />
          <text x={ox + L / 2} y={16} textAnchor="middle" fill="#6c6861" stroke="none" fontSize="10" fontFamily="var(--font-mono)">length {fmt(length)}</text>
          {H > 0 && <text x={ox + L + 6} y={baseY - H / 2} fill="#6c6861" stroke="none" fontSize="10" fontFamily="var(--font-mono)" transform={`rotate(90 ${ox + L + 6} ${baseY - H / 2})`} textAnchor="middle">height {fmt(height!)}</text>}
          {B > 0 && (
            <>
              <rect x={ox} y={baseY + 44} width={L} height={B} strokeDasharray="3 3" />
              <text x={ox + 8} y={baseY + 44 + B / 2 + 3} fill="#6c6861" stroke="none" fontSize="10" fontFamily="var(--font-mono)">plan view · width {fmt(width!)}</text>
            </>
          )}
        </g>
      </svg>
      <figcaption className="mt-2 text-[11px] text-steel">
        Dimensional schematic, drawn to scale from the sourced figures only. Rectangles and circles stand in for the body and wheels, so this is not the car&apos;s actual shape.
      </figcaption>
    </figure>
  );
}
