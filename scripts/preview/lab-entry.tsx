// Standalone vehicle lab for the static preview: mounts the same LabViewer the car pages use.
import { createRoot } from "react-dom/client";
import LabViewer from "../../src/components/lab/lab-viewer";
import type { LabMeta } from "../../src/lib/lab/meta";

(window as unknown as { mountLab: (el: HTMLElement, meta: LabMeta, tab: "vehicle" | "engine") => void }).mountLab = (el, meta, tab) => {
  createRoot(el).render(<LabViewer lab={meta} initialTab={tab} />);
};
