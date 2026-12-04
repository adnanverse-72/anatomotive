export default function Loading() {
  return (
    <div className="mx-auto max-w-[1440px] px-5 pt-20 md:px-8" aria-busy="true" aria-live="polite">
      <div className="h-3 w-40 animate-pulse rounded bg-platinum" />
      <div className="mt-6 h-16 w-2/3 animate-pulse rounded bg-platinum/70" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
