"use client";
// 2D slider-crank: works without WebGL. θ < 0 = self-animating (respects reduced motion).
import { useEffect, useState } from "react";
import { pistonDistance } from "@/lib/anatomy/kinematics";

export function CrankSlider2D({ r, l, theta }: { r: number; l: number; theta: number }) {
  const [t, setT] = useState(0);
  const [run, setRun] = useState(true);
  useEffect(() => {
    if (theta >= 0 || !run || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0; const tick = () => { setT((x) => (x + 2) % 720); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [theta, run]);
  const th = theta >= 0 ? theta : t;
  const S = 900, cx = 100, cy = 230;
  const a = (th * Math.PI) / 180;
  const px = cx + r * S * Math.sin(a), py = cy - r * S * Math.cos(a);
  const s = pistonDistance(r, l, a) * S;
  const pistonY = cy - s;
  const stroke = ["Power", "Exhaust", "Intake", "Compression"][Math.floor((((th % 720) + 720) % 720) / 180)];
  return (
    <figure>
      <svg viewBox="0 0 200 260" className="w-full max-w-[220px]" role="img" aria-label={`Slider-crank at ${th.toFixed(0)} degrees, ${stroke} stroke`}>
        <rect x={cx - 26} y={cy - (r + l) * S - 30} width={52} height={(2 * r) * S + 50} fill="none" stroke="#a1a1aa" strokeDasharray="3 3" />
        <circle cx={cx} cy={cy} r={r * S} fill="none" stroke="#e5e7eb" />
        <line x1={cx} y1={cy} x2={px} y2={py} stroke="#222326" strokeWidth={4} strokeLinecap="round" />
        <line x1={px} y1={py} x2={cx} y2={pistonY} stroke="#6c6861" strokeWidth={3} />
        <rect x={cx - 24} y={pistonY - 14} width={48} height={22} rx={3} fill={stroke === "Power" ? "#8c5f35" : "#cdc8bd"} />
        <circle cx={cx} cy={cy} r={4} fill="#222326" />
      </svg>
      <figcaption className="flex items-center gap-2 text-[11px] text-steel">
        <span className="num">θ {th.toFixed(0)}° · {stroke}</span>
        {theta < 0 && <button className="underline" onClick={() => setRun(!run)}>{run ? "pause" : "play"}</button>}
      </figcaption>
    </figure>
  );
}
