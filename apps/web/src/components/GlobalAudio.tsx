import { useEffect } from "react";
import { audioManager } from "../lib/audio";

const INTERACTIVE_SELECTOR = [
  "button",
  "a[href]",
  "input",
  "select",
  "textarea",
  "summary",
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="option"]',
  "[data-audio-interactive]",
  '[tabindex="0"]',
].join(",");

function findInteractive(
  target: EventTarget | null,
): Element | null {
  if (!(target instanceof Element)) {
    return null;
  }

  if (
    target.closest(
      '[disabled], [aria-disabled="true"]',
    )
  ) {
    return null;
  }

  const interactive = target.closest(
    INTERACTIVE_SELECTOR,
  );

  if (interactive) return interactive;

  // Also support custom cards, board modules,
  // and other clickable elements.
  let element: Element | null = target;

  while (element && element !== document.body) {
    const parent: Element | null =
      element.parentElement;

    const cursor = getComputedStyle(element).cursor;

    const parentCursor = parent
      ? getComputedStyle(parent).cursor
      : "auto";

    if (
      cursor === "pointer" &&
      parentCursor !== "pointer"
    ) {
      return element;
    }

    element = parent;
  }

  return null;
}

export function GlobalAudio() {
  useEffect(() => {
    let lastHovered: Element | null = null;

    const handleHover = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;

      const interactive = findInteractive(event.target);

      if (interactive === lastHovered) return;

      lastHovered = interactive;

      if (interactive) {
        audioManager.playSfx("menuHover");
      }
    };

    const handlePointerOut = (event: PointerEvent) => {
      if (!event.relatedTarget) {
        lastHovered = null;
      }
    };

    const handleClick = (event: MouseEvent) => {
      audioManager.unlock();

      const target = event.target;

      if (!(target instanceof Element)) return;

      if (
        target.closest(
          '[disabled], [aria-disabled="true"]',
        )
      ) {
        return;
      }

      const interactive = findInteractive(target);

      const explicitSound = target
        .closest("[data-audio-sound]")
        ?.getAttribute("data-audio-sound");

      if (explicitSound === "none") return;

      if (explicitSound === "back") {
        audioManager.playSfx("menuBack");
        return;
      }

      const label = (
        interactive?.getAttribute("aria-label") ??
        interactive?.textContent ??
        ""
      ).trim();

      const isBack =
        /^(back\b|go back\b|return\b|cancel\b|close\b)/i.test(
          label,
        );

      audioManager.playSfx(
        isBack ? "menuBack" : "menuConfirm",
      );
    };

    const handleUnlock = () => {
      audioManager.unlock();
    };

    document.addEventListener(
      "pointerover",
      handleHover,
    );

    document.addEventListener(
      "pointerout",
      handlePointerOut,
    );

    document.addEventListener(
      "click",
      handleClick,
      true,
    );

    window.addEventListener(
      "pointerdown",
      handleUnlock,
    );

    window.addEventListener(
      "keydown",
      handleUnlock,
    );

    return () => {
      document.removeEventListener(
        "pointerover",
        handleHover,
      );

      document.removeEventListener(
        "pointerout",
        handlePointerOut,
      );

      document.removeEventListener(
        "click",
        handleClick,
        true,
      );

      window.removeEventListener(
        "pointerdown",
        handleUnlock,
      );

      window.removeEventListener(
        "keydown",
        handleUnlock,
      );
    };
  }, []);

  return null;
}