import {
  createImageLoader,
  dismissOnBackdrop,
  setButtonBusy,
} from "../src/index.js";
import artwork from "../../ha/icons/png/package-variant-closed/icon.png";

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
    dialog.setAttribute("aria-label", "Parcel image");
    const frame = document.createElement("div");
    frame.style.cssText =
      "width:min(16rem, 70vw);aspect-ratio:1;display:grid;place-items:center;background:var(--soft)";
    const open = document.createElement("button");
    open.textContent = "Open preview";
    const close = document.createElement("button");
    close.textContent = "Close";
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
    dialog.append(frame, close);
    main.append(title, open, refresh, dialog);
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
    const first = gallery.frame({ source: artwork, alt: "First parcel" });
    const second = gallery.frame({
      source: null,
      alt: "",
      emptyText: "No parcel photo",
    });
    const move = document.createElement("button");
    move.textContent = "Move first parcel to end";
    move.addEventListener("click", () => cards.append(first));
    cards.append(first, second);
    main.append(heading, move, cards);
    return main;
  },
};
