import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import "@fontsource-variable/inter-tight";
import "@fontsource/instrument-serif";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { UnitProvider } from "@/components/units";
import { GarageProvider } from "@/components/garage";

export const metadata: Metadata = {
  title: { default: "Anatomotive — the automobile, from bodywork to bearing", template: "%s · Anatomotive" },
  description:
    "An interactive encyclopedia of the automobile: a sourced global vehicle database and an anatomy laboratory for every car.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col bg-porcelain text-graphite">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        <UnitProvider>
          <GarageProvider>
            <Suspense fallback={<div className="h-14 border-b border-platinum bg-white" />}>
              <SiteHeader />
            </Suspense>
            <main id="main" className="flex-1">{children}</main>
            <footer className="border-t border-platinum bg-white">
              <div className="mx-auto grid max-w-[1440px] gap-6 px-5 py-10 text-[13px] text-steel md:grid-cols-3 md:px-8">
                <p>
                  <span className="text-graphite">Anatomotive</span> is an independent educational encyclopedia. Specifications are
                  shown only with their sources; unknown values stay marked as unknown.
                </p>
                <p>
                  Structured data: <a className="link-underline text-graphite" href="https://www.wikidata.org/">Wikidata</a> (CC0).
                  Article links: Wikipedia (CC BY-SA). No manufacturer photographs are reproduced.
                </p>
                <p className="md:text-right">
                  <Link href="/coverage" className="link-underline text-graphite">Coverage &amp; data quality</Link>
                  {" · "}
                  <Link href="/methodology" className="link-underline text-graphite">Methodology</Link>
                </p>
              </div>
            </footer>
          </GarageProvider>
        </UnitProvider>
      </body>
    </html>
  );
}
