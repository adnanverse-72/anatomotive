import Link from "next/link";

export function PageHead({ eyebrow, title, lede, children }: { eyebrow: string; title: React.ReactNode; lede?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="border-b border-platinum bg-white">
      <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-14 md:px-8 md:pt-20">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="display mt-4 text-[clamp(2.8rem,7vw,6rem)]">{title}</h1>
        {lede && <div className="mt-5 max-w-2xl text-[15px] leading-relaxed text-steel">{lede}</div>}
        {children}
      </div>
    </section>
  );
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  const nums = Array.from(new Set([1, page - 2, page - 1, page, page + 1, page + 2, pages])).filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center gap-1 text-[13px] num">
      {page > 1 && <Link className="rounded-full px-3 py-1.5 hover:bg-white" href={href(page - 1)}>← Prev</Link>}
      {nums.map((p, i) => (
        <span key={p} className="flex items-center">
          {i > 0 && nums[i - 1] !== p - 1 && <span className="px-1 text-titanium">…</span>}
          <Link aria-current={p === page ? "page" : undefined} className={`rounded-full px-3 py-1.5 ${p === page ? "bg-graphite text-white" : "hover:bg-white"}`} href={href(p)}>{p}</Link>
        </span>
      ))}
      {page < pages && <Link className="rounded-full px-3 py-1.5 hover:bg-white" href={href(page + 1)}>Next →</Link>}
    </nav>
  );
}

export function Unknown({ children = "Not yet sourced" }: { children?: React.ReactNode }) {
  return <span className="text-[12px] italic text-titanium">{children}</span>;
}

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "blue" | "warn" | "dark" }) {
  const cls = {
    neutral: "border-platinum bg-porcelain text-steel",
    blue: "border-[#cfe0ff] bg-ice text-signal-deep",
    warn: "border-[#f3d9b5] bg-[#fff7ed] text-amber",
    dark: "border-graphite bg-graphite text-white",
  }[tone];
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] num tracking-wide ${cls}`}>{children}</span>;
}

export function years(a?: number, b?: number) {
  if (!a && !b) return undefined;
  return `${a ?? "?"}–${b ?? ""}`;
}
