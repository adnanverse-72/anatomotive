// Standalone anatomy studio for the static preview: mounts the same Studio component the site uses.
import { createRoot, type Root } from "react-dom/client";
import Studio from "../../src/components/anatomy/studio";

let root: Root | null = null;
(window as unknown as { mountStudio: (el: HTMLElement, data: never) => void }).mountStudio = (el, data: { model: never; notes: never }) => {
  root?.unmount();
  root = createRoot(el);
  root.render(<Studio model={data.model} notes={data.notes} />);
};
