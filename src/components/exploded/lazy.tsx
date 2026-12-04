"use client";
import dynamic from "next/dynamic";
import type { Engineering } from "@/lib/engineering";

const View = dynamic(() => import("./exploded-view"), {
  ssr: false,
  loading: () => <div className="grid h-[62svh] min-h-[420px] place-items-center border border-platinum bg-[#f4f2ee] text-[12px] text-steel lg:h-[680px]">Loading the 3D model…</div>,
});

export function ExplodedViewLazy(props: { slug: string; name: string; eng: Engineering }) {
  return <View {...props} />;
}
