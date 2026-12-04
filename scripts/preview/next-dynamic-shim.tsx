// Replaces next/dynamic in the standalone preview bundle (client-only lazy component).
import { lazy, Suspense, type ComponentType } from "react";
export default function dynamic<P extends object>(load: () => Promise<{ default: ComponentType<P> } | ComponentType<P>>, opts?: { loading?: () => React.ReactNode }) {
  const L = lazy(async () => { const m = await load(); return "default" in (m as object) ? (m as { default: ComponentType<P> }) : { default: m as ComponentType<P> }; });
  return function Dyn(props: P) { return <Suspense fallback={opts?.loading ? opts.loading() : null}><L {...props} /></Suspense>; };
}
