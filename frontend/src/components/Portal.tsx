/**
 * Renders its children at the end of <body>, outside every card.
 *
 * Cards are glass panels with `backdrop-filter`, and the member row scrolls sideways (`overflow: auto`). Both trap
 * overlays: a `position: fixed` element inside a backdrop-filtered card is positioned and clipped by that card, and an
 * absolute menu is cut off by the scrolling row. Menus and dialogs that must show in full are rendered here instead.
 */
import { render, type ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

export function Portal({ children }: { children: ComponentChildren }) {
  const host = useRef<HTMLDivElement | null>(null);
  if (host.current === null && typeof document !== "undefined") {
    host.current = document.createElement("div");
    host.current.className = "portal-layer";
  }
  useLayoutEffect(() => {
    const el = host.current!;
    document.body.appendChild(el);
    return () => {
      render(null, el);
      el.remove();
    };
  }, []);
  useLayoutEffect(() => {
    render(<>{children}</>, host.current!);
  });
  return null;
}
