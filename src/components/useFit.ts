import { useLayoutEffect, type RefObject } from "react";

/** How small the panel gets before it scrolls instead. */
const SMALLEST = 0.82;

/**
 * Keeps the panel under the field from pushing the button at the bottom off the screen. A god can fell half an army at
 * once, and some skills take a lot of explaining. Anything too long is shown smaller, and scrolls if that isn't enough.
 */
export function useFit(panel: RefObject<HTMLElement | null>) {
  // Runs after every render, because nearly everything on screen can change how much room there is.
  useLayoutEffect(() => {
    const box = panel.current;
    if (!box) return;
    const page = document.documentElement;
    const over = () => page.scrollHeight - page.clientHeight;
    const fit = () => {
      const { scrollTop } = box, same = box.dataset.told === box.textContent;
      box.dataset.told = box.textContent ?? "";
      box.removeAttribute("style");
      if (over() <= 0) return;
      // A very short screen can be too tall with an empty panel, and shrinking the words won't help with that part.
      box.style.cssText = "height: 0; overflow: hidden";
      const least = Math.max(0, over());
      box.removeAttribute("style");
      for (let zoom = 0.96; zoom > SMALLEST && over() > least; zoom -= 0.04) box.style.setProperty("zoom", zoom.toFixed(2));
      if (over() <= least) return;
      const zoom = parseFloat(box.style.getPropertyValue("zoom")) || 1;
      box.style.height = `${box.offsetHeight - (over() - least + 1) / zoom}px`;
      box.style.overflowY = "auto";
      box.style.alignItems = "safe center";
      if (same) box.scrollTop = scrollTop;
    };
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  });
}
