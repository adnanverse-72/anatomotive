import type { Metadata } from "next";
import { Suspense } from "react";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { UnitProvider } from "@/components/units";
import { GarageProvider } from "@/components/garage";
import { CompareProvider } from "@/components/cars/compare-tray";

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
          <CompareProvider>
            <Suspense fallback={<div className="h-14 border-b border-platinum bg-white" />}>
              <SiteHeader />
            </Suspense>
            <main id="main" className="flex-1">{children}</main>
            <SiteFooter />
            </CompareProvider>
          </GarageProvider>
        </UnitProvider>
      </body>
    </html>
  );
}
