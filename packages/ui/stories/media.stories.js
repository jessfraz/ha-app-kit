import {
  createImageLoader,
  dismissOnBackdrop,
  setButtonBusy,
} from "../src/index.js";
import artwork from "../../ha/icons/png/package-variant-closed/app-icon.png?no-inline";
import "./media.css";

/** @type {import('@storybook/html-vite').Meta} */
export default { title: "Components/Media", tags: ["autodocs"] };

/** @type {import('@storybook/html-vite').StoryObj} */
export const Preview = {
  render: () => {
    const loader = createImageLoader();
    const main = document.createElement("main");
    const title = document.createElement("h1");
    title.textContent = "Parcel preview";
    const dialog = document.createElement("dialog");
    dialog.className = "dialog-panel";
    dialog.setAttribute("aria-labelledby", "parcel-image-title");
    const header = document.createElement("div");
    header.className = "dialog-heading";
    const name = document.createElement("h2");
    name.id = "parcel-image-title";
    name.textContent = "Parcel image";
    header.append(name);
    const body = document.createElement("div");
    body.className = "dialog-body";
    const frame = document.createElement("div");
    frame.className = "story-preview-frame";
    const open = document.createElement("button");
    open.textContent = "Open preview";
    const close = document.createElement("button");
    close.textContent = "Close";
    close.className = "quiet";
    close.addEventListener("click", () => dialog.close());
    dismissOnBackdrop(dialog, () => dialog.close());
    open.addEventListener("click", () => {
      dialog.showModal();
      loader.mount(frame, {
        eager: true,
        alt: "Parcel",
        source: async (signal) => {
          const response = await fetch(artwork, { signal });
          if (!response.ok) throw new Error("Artwork unavailable");
          return response.blob();
        },
      });
    });
    const refresh = document.createElement("button");
    refresh.textContent = "Reload artwork";
    refresh.className = "quiet";
    refresh.addEventListener("click", async () => {
      setButtonBusy(refresh, true);
      try {
        await fetch(artwork, { cache: "reload" });
      } finally {
        setButtonBusy(refresh, false);
      }
    });
    dialog.addEventListener("close", () => {
      if (!dialog.open) loader.reset();
    });
    header.append(close);
    body.append(frame);
    dialog.append(header, body);
    const actions = document.createElement("div");
    actions.className = "story-media-actions";
    actions.append(open, refresh);
    main.append(title, actions, dialog);
    return main;
  },
};

/** @type {import('@storybook/html-vite').StoryObj} */
export const Gallery = {
  render: () => {
    const gallery = createImageLoader();
    const main = document.createElement("main");
    const heading = document.createElement("h1");
    heading.textContent = "Parcel gallery";
    const cards = document.createElement("section");
    cards.style.cssText =
      "display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),14rem));gap:var(--space-4);margin-top:var(--space-4)";
    const first = gallery.frame({ source: artwork, alt: "First parcel" });
    const second = gallery.frame({
      source: null,
      alt: "",
      emptyText: "No parcel photo",
    });
    const move = document.createElement("button");
    move.textContent = "Move first parcel to end";
    move.addEventListener("click", () => cards.append(first));
    for (const frame of [first, second])
      frame.style.cssText =
        "aspect-ratio:1;display:grid;place-items:center;border:1px solid var(--line);border-radius:var(--control-radius);background:var(--paper);padding:var(--space-4)";
    move.className = "quiet";
    cards.append(first, second);
    main.append(heading, move, cards);
    return main;
  },
};
