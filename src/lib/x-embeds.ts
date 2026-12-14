type TwitterWidgets = {
  createTweet: (
    id: string,
    container: HTMLElement,
    options?: { theme?: "light" | "dark"; dnt?: boolean; lang?: string },
  ) => Promise<HTMLElement | undefined>;
};

type Twttr = {
  widgets?: TwitterWidgets;
  ready?: (callback: (twttr: Twttr) => void) => void;
};

const WIDGETS_URL = "https://platform.twitter.com/widgets.js";

function loadTwitterWidgets(): Promise<TwitterWidgets> {
  const win = window as Window & { twttr?: Twttr };
  if (win.twttr?.widgets) return Promise.resolve(win.twttr.widgets);
  return new Promise((resolve, reject) => {
    const finish = () => {
      if (win.twttr?.widgets) resolve(win.twttr.widgets);
      else if (win.twttr?.ready)
        win.twttr.ready((t) =>
          t.widgets
            ? resolve(t.widgets)
            : reject(new Error("Missing X widgets")),
        );
      else reject(new Error("Missing X widgets"));
    };
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${WIDGETS_URL}"]`,
    );
    if (existing) {
      existing.addEventListener("load", finish, { once: true });
      existing.addEventListener("error", reject, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = WIDGETS_URL;
    script.async = true;
    script.addEventListener("load", finish, { once: true });
    script.addEventListener("error", reject, { once: true });
    document.head.append(script);
  });
}

export function mountXEmbeds(): void {
  const figures = [...document.querySelectorAll<HTMLElement>("[data-x-embed]")];
  if (!figures.length) return;

  const currentTheme = (): "light" | "dark" =>
    document.documentElement.classList.contains("dark") ? "dark" : "light";

  let generation = 0;
  let renderedTheme: "light" | "dark" | null = null;

  async function render(widgets: TwitterWidgets, theme: "light" | "dark") {
    const token = ++generation;
    renderedTheme = theme;
    await Promise.all(
      figures.map(async (figure) => {
        const id = figure.dataset.xEmbed;
        if (!id) return;
        const fallback = figure.querySelector<HTMLAnchorElement>(":scope > a");
        const previous = figure.querySelector<HTMLElement>("[data-x-frame]");
        const previousHeight = previous?.offsetHeight ?? 0;
        if (previousHeight > 0) figure.style.minHeight = `${previousHeight}px`;
        previous?.remove();

        const frame = document.createElement("div");
        frame.dataset.xFrame = "";
        figure.prepend(frame);

        let rendered: HTMLElement | undefined;
        try {
          rendered = await widgets.createTweet(id, frame, {
            theme,
            dnt: true,
            lang: "el",
          });
        } catch {
          rendered = undefined;
        }

        if (token !== generation) {
          frame.remove();
          return;
        }
        figure.style.minHeight = "";
        if (rendered) {
          if (fallback) fallback.hidden = true;
        } else {
          frame.remove();
          if (fallback) fallback.hidden = false;
        }
      }),
    );
  }

  loadTwitterWidgets()
    .then((widgets) => {
      void render(widgets, currentTheme());
      new MutationObserver(() => {
        const theme = currentTheme();
        if (theme !== renderedTheme) void render(widgets, theme);
      }).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class"],
      });
    })
    .catch(() => {
      // Keep the static fallback link visible when X widgets are blocked or offline.
    });
}
