// Standalone exploded view for the static preview: mounts the same component the car pages use.
import { createRoot, type Root } from "react-dom/client";
import ExplodedView from "../../src/components/exploded/exploded-view";
import { engineeringOf } from "../../src/lib/engineering";

let root: Root | null = null;
(window as unknown as { mountExploded: (el: HTMLElement, slug: string, name: string, url: string) => boolean }).mountExploded = (el, slug, name, url) => {
  const eng = engineeringOf(slug);
  if (!eng) return false;
  root?.unmount();
  root = createRoot(el);
  root.render(<ExplodedView slug={slug} name={name} eng={eng} url={url} />);
  return true;
};
