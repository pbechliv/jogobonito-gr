const header = document.querySelector<HTMLElement>("#site-header")!;
new IntersectionObserver(([entry]) => {
  header.toggleAttribute("data-scrolled", !entry.isIntersecting);
}).observe(document.querySelector("#header-start")!);

for (const trigger of header.querySelectorAll<HTMLButtonElement>(
  "[aria-haspopup=dialog]",
)) {
  const dialog = document.getElementById(
    trigger.getAttribute("aria-controls")!,
  ) as HTMLDialogElement;
  trigger.addEventListener("click", () => dialog.showModal());
  // A populated search input would otherwise consume Escape before the dialog.
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !event.isComposing) {
      event.preventDefault();
      dialog.close();
    }
  });
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  });
}

for (const trigger of header.querySelectorAll<HTMLButtonElement>(
  "[popovertarget]",
)) {
  const popup = document.getElementById(
    trigger.getAttribute("popovertarget")!,
  )!;
  const isOpen = () => popup.matches(":popover-open");
  const place = () => {
    if (!isOpen()) return;
    const rect = trigger.getBoundingClientRect();
    if (!rect.width) return popup.hidePopover();
    popup.style.top = rect.bottom + 6 + "px";
    popup.style.left = Math.max(8, rect.right - popup.offsetWidth) + "px";
    popup.style.maxHeight = `min(24rem, calc(100dvh - ${rect.bottom + 14}px))`;
  };
  new ResizeObserver(place).observe(header);
  window.addEventListener("resize", place);
  popup.addEventListener("beforetoggle", (event) => {
    if (event.newState === "open") requestAnimationFrame(place);
  });
  const items = Array.from(popup.querySelectorAll<HTMLElement>("button,a"));
  function handleKeys(event: KeyboardEvent) {
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape" && isOpen()) {
      event.preventDefault();
      popup.hidePopover();
      trigger.focus();
      return;
    }
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    popup.showPopover();
    place();
    const last = items.length - 1;
    const next = {
      Home: 0,
      End: last,
      ArrowUp: i <= 0 ? last : i - 1,
      ArrowDown: (i + 1) % items.length,
    }[event.key]!;

    items[next].focus();
  }
  trigger.addEventListener("keydown", handleKeys);
  popup.addEventListener("keydown", handleKeys);
  popup.addEventListener("focusout", (event) => {
    const next = event.relatedTarget;
    if (next instanceof Node && !popup.contains(next) && next !== trigger)
      popup.hidePopover();
  });
  const hover = trigger.closest<HTMLElement>("[data-hover-menu]");
  if (hover) {
    let timer: number;
    let hoveredAt = 0;
    hover.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      clearTimeout(timer);
      if (!isOpen()) {
        popup.showPopover();
        hoveredAt = Date.now();
      }
      place();
    });
    hover.addEventListener("pointerleave", () => {
      timer = window.setTimeout(() => {
        if (!popup.matches(":focus-within")) popup.hidePopover();
      }, 150);
    });
    // Ignore an accidental click immediately after hover opened the popover,
    // while still allowing deliberate clicks later to toggle it closed.
    trigger.addEventListener("click", (event) => {
      if (event.detail && isOpen() && Date.now() - hoveredAt < 300) {
        event.preventDefault();
      }
    });
  } else {
    const syncTheme = (current?: string | null) => {
      let choice = current;
      if (!choice) {
        try {
          choice = localStorage.getItem("theme");
        } catch {}
      }
      choice ||= "system";
      for (const button of popup.querySelectorAll<HTMLButtonElement>(
        "[data-theme]",
      )) {
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.theme === choice),
        );
      }
    };
    syncTheme();
    window.addEventListener("jogo-theme", (event) =>
      syncTheme((event as CustomEvent<string>).detail),
    );
    window.addEventListener("storage", (event) => {
      if (event.key === "theme") syncTheme(event.newValue);
    });
    popup.addEventListener("click", (event) => {
      const choice =
        event.target instanceof Element &&
        event.target.closest<HTMLElement>("[data-theme]");
      if (!choice) return;
      window.dispatchEvent(
        new CustomEvent("jogo-theme", { detail: choice.dataset.theme }),
      );
      popup.hidePopover();
      trigger.focus();
    });
  }
}

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing) return;
  const searchTrigger = header.querySelector<HTMLButtonElement>(
    '[aria-controls="archive-search"]',
  );
  if (!searchTrigger) return;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchTrigger.click();
    return;
  }
  if (
    event.key === "/" &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !(
      event.target instanceof HTMLElement &&
      (event.target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName))
    )
  ) {
    event.preventDefault();
    searchTrigger.click();
  }
});
