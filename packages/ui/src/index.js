/**
 * @typedef {object} AppShellOptions
 * @property {string} name
 * @property {HTMLElement} header
 * @property {HTMLElement} footer
 * @property {string} sourceUrl
 * @property {string} [homeUrl]
 * @property {string} [icon]
 * @property {string} [darkIcon]
 * @property {readonly (HTMLElement | SVGElement)[]} [brand]
 * @property {readonly HTMLElement[]} [actions]
 * @property {HTMLElement | null} [viewBar] Existing navigation or page title to share a row with the actions inside Home Assistant.
 * @property {HTMLElement | null} [refresh] Text button that can use a compact refresh icon in the view bar.
 * @property {string} [version]
 * @property {string} [status]
 */

/**
 * Mount the common shell into app-owned landmarks. Actions retain their
 * listeners when moved; the app continues to own their behavior and lifecycle.
 *
 * @param {AppShellOptions} options
 */
export function mountAppShell(options) {
  const { header, footer, name } = options;
  if (typeof name !== "string" || !name.trim()) {
    throw new TypeError("The app name is required.");
  }
  if (
    header === footer ||
    header.contains(footer) ||
    footer.contains(header) ||
    header.ownerDocument !== footer.ownerDocument
  ) {
    throw new TypeError("The shell needs separate landmarks in one document.");
  }

  const doc = header.ownerDocument;
  if (
    (options.brand?.length && (options.icon || options.darkIcon)) ||
    (options.darkIcon && !options.icon)
  ) {
    throw new TypeError(
      "Use brand elements or a primary icon with an optional dark icon.",
    );
  }
  // Validate all destinations before replacing app-owned DOM.
  if (
    options.viewBar &&
    (options.viewBar.ownerDocument !== doc ||
      options.viewBar.contains(header) ||
      options.viewBar.contains(footer) ||
      header.contains(options.viewBar) ||
      footer.contains(options.viewBar))
  ) {
    throw new TypeError(
      "The view bar needs a separate element in the shell document.",
    );
  }
  const homeUrl = safeUrl(options.homeUrl ?? "./", doc);
  const sourceUrl = safeUrl(options.sourceUrl, doc);
  const icon = options.icon ? safeUrl(options.icon, doc) : undefined;
  const darkIcon = options.darkIcon
    ? safeUrl(options.darkIcon, doc)
    : undefined;
  const wordmark = doc.createElement("a");
  wordmark.className = "wordmark";
  wordmark.href = homeUrl;
  wordmark.setAttribute("aria-label", `${name} home`);
  for (const { source, className } of [
    { source: icon, className: "brand-light" },
    { source: darkIcon, className: "brand-dark" },
  ]) {
    if (!source) continue;
    const image = doc.createElement("img");
    image.src = source;
    image.className = className;
    image.width = 30;
    image.height = 30;
    image.alt = "";
    wordmark.append(image);
  }
  wordmark.append(...(options.brand ?? []));
  if (options.icon && !options.darkIcon) wordmark.classList.add("single-brand");
  wordmark.append(doc.createTextNode(name));

  const actions = doc.createElement("div");
  actions.className = "header-actions";
  actions.append(...(options.actions ?? []));
  header.classList.add("app-header");
  header.replaceChildren(wordmark, actions);

  const identity = doc.createElement("p");
  const version = doc.createElement("span");
  version.className = "app-version";
  const bar = options.viewBar;
  const host = doc.defaultView;
  if (
    bar?.parentElement &&
    host &&
    host !== host.parent &&
    /^\/api\/hassio_ingress\/[^/]+\//.test(host.location.pathname)
  ) {
    // HA already supplies the title. Keep the native controls, their listeners
    // and their signed-in visibility together, including during a resize.
    header.classList.add("kit-view-bar");
    bar.classList.add("kit-view-controls");
    bar.before(header);
    header.insertBefore(bar, actions);
    if (options.refresh && actions.contains(options.refresh)) {
      const button = options.refresh;
      const label =
        button.getAttribute("aria-label") || button.textContent?.trim();
      if (label && !button.childElementCount) {
        button.classList.add("kit-refresh");
        setButtonIcon(button, "refresh", label);
      }
    }
    const home = doc.createElement("a");
    home.href = homeUrl;
    home.textContent = name;
    home.setAttribute("aria-label", `${name} home`);
    identity.append(home, " ", version);
  } else {
    identity.append(doc.createTextNode(`${name} `), version);
  }
  const status = doc.createElement("p");
  status.className = "service-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const source = doc.createElement("a");
  source.href = sourceUrl;
  source.target = "_blank";
  source.rel = "noopener noreferrer";
  source.textContent = "Source code ↗";
  source.setAttribute("aria-label", `${name} source code (opens in a new tab)`);
  footer.classList.add("app-footer");
  footer.replaceChildren(identity, status, source);

  /** @param {string} value */
  function setVersion(value) {
    if (version.textContent !== value) version.textContent = value;
  }
  /** @param {string} value @param {'neutral' | 'ok' | 'stale' | 'error'} [kind] */
  function setStatus(value, kind = "neutral") {
    if (status.textContent !== value) status.textContent = value;
    status.dataset.kind = kind;
  }
  setVersion(options.version ?? "");
  setStatus(options.status ?? "");
  return { header, footer, version, status, setVersion, setStatus };
}

const icons = {
  refresh: "M20 11a8 8 0 1 0-2 6 M20 5v6h-6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  add: "M12 4v16M4 12h16",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  rows: "M4 5h3v3H4zM4 11h3v3H4zM4 17h3v3H4zM11 6.5h9M11 12.5h9M11 18.5h9",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  down: "M6 9l6 6 6-6",
};

/** @param {Document} doc @param {keyof typeof icons} name */
function glyph(doc, name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = doc.createElementNS(ns, "svg");
  const path = doc.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "21");
  svg.setAttribute("height", "21");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", icons[name]);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute("stroke-width", name === "more" ? "3.5" : "1.9");
  svg.append(path);
  return svg;
}

/**
 * Keep the app's button, listeners and focus when changing its presentation.
 * @param {HTMLElement} button
 * @param {keyof typeof icons} name
 * @param {string} label
 */
export function setButtonIcon(button, name, label) {
  if (!label.trim() || !Object.hasOwn(icons, name))
    throw new TypeError("An action requires a known icon and a label.");
  button.classList.add("kit-icon-button");
  button.replaceChildren(glyph(button.ownerDocument, name));
  button.setAttribute("aria-label", label);
  button.title = label;
}

/**
 * Group secondary destinations without cloning links, hiding capability checks
 * or taking over routing. With no primary links, the current view is the title.
 * @param {HTMLElement} nav
 * @param {{primary?: number, actions?: HTMLElement[]}} [options]
 */
export function createViewMenu(nav, { primary = 0, actions = [] } = {}) {
  const doc = nav.ownerDocument;
  const links = [...nav.querySelectorAll(":scope > a")];
  const menu = doc.createElement("details");
  const trigger = doc.createElement("summary");
  const panel = doc.createElement("div");
  const title = doc.createElement("span");
  menu.className = primary ? "kit-more" : "kit-view-title";
  panel.className = "kit-destinations";
  trigger.append(title, glyph(doc, primary ? "more" : "down"));
  nav.classList.add("kit-view-menu");
  panel.append(...links.slice(primary), ...actions);
  menu.append(trigger, panel);
  nav.append(menu);

  function update() {
    const current = links.find(
      (link) =>
        link.getAttribute("aria-current") === "page" &&
        !link.hasAttribute("hidden"),
    );
    const label =
      current?.getAttribute("data-title") ||
      current?.textContent?.trim() ||
      "Views";
    if (primary) {
      const selected = current && panel.contains(current);
      trigger.setAttribute(
        "aria-label",
        selected ? "More views, " + label : "More views",
      );
      trigger.classList.toggle("kit-selected", Boolean(selected));
    } else {
      title.textContent = label;
      trigger.setAttribute("aria-label", label + ", change view");
    }
  }
  const observer = new MutationObserver(update);
  for (const link of links)
    observer.observe(link, {
      attributeFilter: ["hidden", "aria-current", "data-title"],
      childList: true,
      subtree: true,
      characterData: true,
    });
  update();

  function close() {
    if (!menu.open) return;
    if (panel.contains(doc.activeElement))
      trigger.focus({ preventScroll: true });
    menu.open = false;
  }
  menu.addEventListener("keydown", (event) => {
    if (menu.open && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  });
  panel.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a, button"))
      close();
  });
  // Listen outside only while expanded. Preserve native tab order and focus
  // when moving from a view to the first control after the menu.
  let outside = new AbortController();
  menu.addEventListener("toggle", () => {
    outside.abort();
    if (!menu.open) return;
    outside = new AbortController();
    for (const type of ["pointerdown", "focusin"])
      doc.addEventListener(
        type,
        (event) => {
          if (!event.composedPath().includes(menu)) close();
        },
        { capture: true, signal: outside.signal },
      );
  });
  return { close, trigger };
}

/**
 * Disclosure for an app-owned search form. Closing never discards a draft,
 * runs a query or resets filters. Apps mark applied criteria with setActive.
 * @param {HTMLElement} panel
 * @param {HTMLInputElement} field
 * @param {string} label
 */
export function createSearchToggle(panel, field, label) {
  const button = panel.ownerDocument.createElement("button");
  button.type = "button";
  setButtonIcon(button, "search", label);
  if (panel.id) button.setAttribute("aria-controls", panel.id);
  /** @param {boolean} open */
  function setOpen(open) {
    const restoreFocus = panel.contains(panel.ownerDocument.activeElement);
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (open) field.focus();
    else if (restoreFocus) button.focus();
  }
  button.addEventListener("click", () => setOpen(Boolean(panel.hidden)));
  panel.addEventListener("keydown", (event) => {
    if (
      !event.defaultPrevented &&
      event.key === "Escape" &&
      !event.isComposing
    ) {
      event.preventDefault();
      setOpen(false);
    }
  });
  setOpen(false);

  /** @param {boolean} active */
  function setActive(active) {
    button.classList.toggle("kit-filtered", active);
    button.setAttribute(
      "aria-label",
      active ? label + ", filters active" : label,
    );
  }
  return { button, setOpen, setActive };
}

/**
 * @param {HTMLElement} element
 * @param {string} message
 * @param {'status' | 'warning' | 'error'} [kind]
 */
export function setNotice(element, message, kind = "status") {
  element.classList.add("notice");
  element.classList.toggle("error", kind === "error");
  element.classList.toggle("warning", kind === "warning");
  // Keep a stable, mounted live region. Blocking failures use a separate
  // app-owned alert rather than changing this region's role mid-announcement.
  element.setAttribute("role", "status");
  element.setAttribute("aria-live", "polite");
  element.setAttribute("aria-atomic", "true");
  element.hidden = false;
  element.textContent = message;
}

/**
 * @typedef {object} NavigationItem
 * @property {string} id
 * @property {string} label
 * @property {string} href
 */

/** @param {HTMLElement} navigation */
function scrollToCurrentView(navigation) {
  if (navigation.scrollWidth <= navigation.clientWidth) return;
  const active = navigation.querySelector(
    '[aria-current="page"], [aria-pressed="true"]',
  );
  if (!active) return;
  const strip = navigation.getBoundingClientRect();
  const link = active.getBoundingClientRect();
  const offset =
    link.left < strip.left
      ? link.left - strip.left
      : Math.max(0, link.right - strip.right);
  if (offset) navigation.scrollBy({ left: offset, behavior: "instant" });
}

/** A tab strip owns its observer for exactly as long as it is in the document. */
class ViewSwitchObserver extends HTMLElement {
  #resize = new ResizeObserver(() => {
    if (this.parentElement) scrollToCurrentView(this.parentElement);
  });

  connectedCallback() {
    if (this.parentElement) this.#resize.observe(this.parentElement);
  }

  disconnectedCallback() {
    this.#resize.disconnect();
  }
}

if (!customElements.get("ha-kit-view-switch-observer")) {
  customElements.define("ha-kit-view-switch-observer", ViewSwitchObserver);
}

/**
 * Reveal the routed tab now and when its strip resizes. Scrolling only the
 * strip preserves document scroll and focus. Manual swiping remains native.
 * @param {HTMLElement} navigation
 */
export function revealCurrentView(navigation) {
  if (!navigation.querySelector(":scope > ha-kit-view-switch-observer")) {
    const observer = navigation.ownerDocument.createElement(
      "ha-kit-view-switch-observer",
    );
    observer.hidden = true;
    navigation.append(observer);
  }
  scrollToCurrentView(navigation);
}

/**
 * Native navigation links retain modified-click/open-in-new-tab behavior.
 * An app can intercept ordinary clicks while keeping its own route ownership.
 *
 * @param {HTMLElement} navigation
 * @param {{label: string, items: readonly NavigationItem[], active: string,
 * onNavigate?: (id: string, event: MouseEvent) => void}} options
 */
export function mountNavigation(navigation, options) {
  /** @type {Map<string, HTMLAnchorElement>} */
  const links = new Map();
  const children = options.items.map(({ id, label, href }) => {
    if (!id || links.has(id))
      throw new TypeError("Navigation IDs must be unique.");
    const link = navigation.ownerDocument.createElement("a");
    link.href = safeUrl(href, navigation.ownerDocument);
    link.textContent = label;
    if (options.onNavigate) {
      link.addEventListener("click", (event) => {
        if (isPlainNavigationClick(event)) {
          options.onNavigate?.(id, event);
        }
      });
    }
    links.set(id, link);
    return link;
  });
  if (!links.has(options.active))
    throw new TypeError("The active view must exist.");
  navigation.classList.add("view-switch");
  navigation.setAttribute("aria-label", options.label);
  navigation.replaceChildren(...children);
  /** @param {string} id */
  function setActive(id) {
    if (!links.has(id)) throw new TypeError("The active view must exist.");
    for (const [key, link] of links) {
      if (key === id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    revealCurrentView(navigation);
  }
  setActive(options.active);
  return { setActive };
}

/** @param {string} value @param {Document} doc */
function safeUrl(value, doc) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError("App links require a nonempty URL.");
  }
  const url = new URL(value, doc.baseURI);
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new TypeError(
      "App links must use HTTP or HTTPS without credentials.",
    );
  }
  return url.href;
}

/**
 * @typedef {object} ImageOptions
 * @property {string | null | ((signal: AbortSignal) => Promise<Blob>)} source
 * @property {string} alt
 * @property {boolean} [eager]
 * @property {string} [fallbackUrl]
 * @property {string} [emptyText]
 * @property {string} [errorText]
 * @property {(state: "empty" | "error") => HTMLElement} [placeholder]
 * @property {(image: HTMLImageElement) => HTMLElement} [present]
 * @property {() => void} [onError]
 */

/** A removable gallery card owns its image for exactly as long as it is mounted. */
class ImageFrame extends HTMLElement {
  connectImage = () => {};
  disconnectImage = () => {};
  connectedCallback() {
    this.connectImage();
  }
  disconnectedCallback() {
    this.disconnectImage();
  }
}
if (!customElements.get("ha-kit-image-frame")) {
  customElements.define("ha-kit-image-frame", ImageFrame);
}

/** Load only near-visible images. All fetching and cache policy belongs to the app. */
export function createImageLoader() {
  /** @type {Map<Element, () => void>} */
  const waiting = new Map();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) waiting.get(entry.target)?.();
      }
    },
    { rootMargin: "192px" },
  );
  /** @type {Map<HTMLElement, () => void>} */
  const mounted = new Map();

  /** @param {HTMLElement} frame @param {ImageOptions} options */
  function mount(frame, options) {
    mounted.get(frame)?.();
    const doc = frame.ownerDocument;
    const controller = new AbortController();
    const signal = controller.signal;
    const image = doc.createElement("img");
    image.alt = options.alt;
    image.decoding = "async";
    // The observer already gated the fetch. Detached images must be able to decode.
    image.loading = "eager";
    image.referrerPolicy = "no-referrer";
    if (options.eager) image.fetchPriority = "high";
    /** @type {string | undefined} */
    let objectUrl;
    /** @type {number | undefined} */
    let timer;
    function releaseUrl() {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = undefined;
    }
    function dispose() {
      if (signal.aborted) return;
      controller.abort();
      clearTimeout(timer);
      observer.unobserve(frame);
      waiting.delete(frame);
      mounted.delete(frame);
      frame.replaceChildren();
      frame.removeAttribute("aria-busy");
      delete frame.dataset.imageState;
      image.removeAttribute("src");
      releaseUrl();
    }
    /** @param {"empty" | "error"} state @param {string} text */
    function placeholder(state, text) {
      const label = options.placeholder?.(state) ?? doc.createElement("span");
      if (!options.placeholder) {
        label.className = "kit-image-label";
        label.textContent = text;
      }
      frame.dataset.imageState = state;
      frame.replaceChildren(label);
    }
    async function load() {
      observer.unobserve(frame);
      waiting.delete(frame);
      timer = window.setTimeout(() => {
        const spinner = doc.createElement("span");
        spinner.className = "kit-image-spinner";
        spinner.setAttribute("aria-hidden", "true");
        frame.replaceChildren(spinner);
      }, 180);
      frame.setAttribute("aria-busy", "true");
      try {
        const source = options.source;
        if (typeof source === "function") {
          const blob = await source(signal);
          if (signal.aborted) return;
          objectUrl = URL.createObjectURL(blob);
          image.src = objectUrl;
        } else if (source) image.src = safeUrl(source, doc);
        try {
          await image.decode();
        } catch (error) {
          if (signal.aborted || !options.fallbackUrl) throw error;
          const fallback = safeUrl(options.fallbackUrl, doc);
          if (image.src === fallback) throw error;
          releaseUrl();
          image.src = fallback;
          await image.decode();
        }
        if (signal.aborted) return;
        frame.replaceChildren(options.present?.(image) ?? image);
        frame.dataset.imageState = "ready";
      } catch {
        if (!signal.aborted) {
          releaseUrl();
          placeholder("error", options.errorText ?? "Image unavailable");
          options.onError?.();
        }
      } finally {
        clearTimeout(timer);
        if (!signal.aborted) frame.removeAttribute("aria-busy");
      }
    }
    mounted.set(frame, dispose);
    frame.replaceChildren();
    if (!options.source) {
      placeholder("empty", options.emptyText ?? "No image");
    } else {
      frame.dataset.imageState = "waiting";
      if (options.eager) void load();
      else {
        waiting.set(frame, () => void load());
        observer.observe(frame);
      }
    }
    return dispose;
  }
  return {
    mount,
    /** Create a DOM-owned frame for lists that replace individual cards. @param {ImageOptions} options */
    frame(options) {
      const element = document.createElement("ha-kit-image-frame");
      /** @type {(() => void) | undefined} */
      let dispose;
      return Object.assign(element, {
        connectImage() {
          if (!mounted.has(element)) dispose = mount(element, options);
        },
        disconnectImage() {
          // Moving a card within a gallery keeps its decoded image and in-flight request.
          queueMicrotask(() => {
            if (!element.isConnected) {
              dispose?.();
              dispose = undefined;
            }
          });
        },
      });
    },
    reset() {
      for (const dispose of mounted.values()) dispose();
    },
  };
}

/**
 * Call the app's own dismissal action only for a complete primary backdrop
 * press. Closing on click consumes the gesture above underlying controls.
 * @param {HTMLDialogElement} dialog @param {() => void} close
 */
export function dismissOnBackdrop(dialog, close) {
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  /** @type {number | null} */
  let pointer = null;
  /** @param {MouseEvent} event */
  function outside(event) {
    if (event.target !== dialog) return false;
    const bounds = dialog.getBoundingClientRect();
    return (
      event.clientX < bounds.left ||
      event.clientX >= bounds.right ||
      event.clientY < bounds.top ||
      event.clientY >= bounds.bottom
    );
  }
  dialog.addEventListener(
    "pointerdown",
    (event) => {
      pointer =
        event.isPrimary && event.button === 0 && outside(event)
          ? event.pointerId
          : null;
    },
    options,
  );
  dialog.addEventListener(
    "pointerup",
    (event) => {
      if (pointer !== event.pointerId || !outside(event)) pointer = null;
    },
    options,
  );
  dialog.addEventListener(
    "click",
    (event) => {
      const dismiss = pointer !== null && event.button === 0 && outside(event);
      pointer = null;
      if (dismiss) close();
    },
    options,
  );
  dialog.addEventListener(
    "pointercancel",
    () => {
      pointer = null;
    },
    options,
  );
  dialog.addEventListener(
    "close",
    () => {
      pointer = null;
    },
    options,
  );
  return () => listeners.abort();
}

/**
 * Load one private PDF for the lifetime of its owning view. Share the same
 * object URL between inline viewing and downloading. The caller owns the
 * authorized request and decides when the original should be fetched.
 * @param {AbortSignal} signal
 * @param {(signal: AbortSignal) => Promise<Blob>} read
 */
export function createPdfDocument(signal, read) {
  /** @type {string | undefined} */
  let url;
  /** @type {Promise<string> | undefined} */
  let pending;
  signal.addEventListener(
    "abort",
    () => {
      if (url) URL.revokeObjectURL(url);
      url = undefined;
      pending = undefined;
    },
    { once: true },
  );

  async function load() {
    signal.throwIfAborted();
    const blob = await read(signal);
    if (
      blob.type !== "application/pdf" ||
      (await blob.slice(0, 5).text()) !== "%PDF-"
    )
      throw new Error("The original document is not a readable PDF.");
    signal.throwIfAborted();
    url = URL.createObjectURL(blob);
    return url;
  }

  return {
    url() {
      signal.throwIfAborted();
      return (pending ??= load().catch((error) => {
        pending = undefined;
        throw error;
      }));
    },
    /** @param {Document} doc @param {string} title */
    frame(doc, title) {
      signal.throwIfAborted();
      if (!url || !doc.defaultView?.navigator.pdfViewerEnabled) return null;
      const frame = doc.createElement("iframe");
      frame.title = title;
      frame.referrerPolicy = "no-referrer";
      frame.src = url;
      return frame;
    },
  };
}

/**
 * Keep the visible reason and the accessible description in sync. A null
 * reason enables the action. The caller owns the prerequisite and the hint ID.
 * @param {HTMLButtonElement} button
 * @param {HTMLElement} hint
 * @param {string | null} reason
 */
export function setActionAvailability(button, hint, reason) {
  if (!hint.id) throw new TypeError("The action hint needs an ID.");
  const unavailable = reason !== null;
  button.disabled = unavailable;
  hint.hidden = !unavailable;
  if (hint.textContent !== (reason ?? "")) hint.textContent = reason ?? "";

  const descriptions = new Set(
    (button.getAttribute("aria-describedby") ?? "")
      .split(/\s+/)
      .filter(Boolean),
  );
  if (unavailable) descriptions.add(hint.id);
  else descriptions.delete(hint.id);
  if (descriptions.size)
    button.setAttribute("aria-describedby", [...descriptions].join(" "));
  else button.removeAttribute("aria-describedby");
}

/** Apply the busy state while keeping app-owned availability rules explicit.
 * @param {HTMLButtonElement} button @param {boolean} busy @param {boolean} [unavailable]
 */
export function setButtonBusy(button, busy, unavailable = false) {
  button.disabled = busy || unavailable;
  button.setAttribute("aria-busy", String(busy));
}

/**
 * Rebuild the pages a user has opened from the first page's current cursor.
 * The caller owns the filter scope, request cancellation and presentation.
 * @template T
 * @param {{items: T[], next_page: string | null}} first
 * @param {number} maxPages
 * @param {AbortSignal} signal
 * @param {(cursor: string) => Promise<{items: T[], next_page: string | null}>} readNext
 */
export async function readVisiblePages(first, maxPages, signal, readNext) {
  signal.throwIfAborted();
  const items = [...first.items];
  let nextPage = first.next_page;
  let pageCount = 1;
  while (pageCount < maxPages && nextPage) {
    const page = await readNext(nextPage);
    signal.throwIfAborted();
    items.push(...page.items);
    nextPage = page.next_page;
    pageCount++;
  }
  return { items, nextPage, pageCount };
}

/** @param {MouseEvent} event */
export function isPlainNavigationClick(event) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  );
}

// Supervisor also registers dedicated sidebar panels at /<repository>_<slug>.
const appPanelPrefix =
  /^\/(?:(?:app|hassio\/ingress)\/|(?:core|local|[a-f0-9]{8})_)[-_.A-Za-z0-9]+(?=\/|$)/;

/** @param {string} value */
function isRoutePath(value) {
  if (!value.startsWith("/") || /[\\?#\x00-\x20\x7f]/.test(value)) return false;
  if (value === "/") return true;
  try {
    return value
      .slice(1)
      .split("/")
      .every((segment) => {
        const decoded = decodeURIComponent(segment);
        return (
          decoded &&
          decoded !== "." &&
          decoded !== ".." &&
          !/[\\/\x00-\x1f\x7f]/.test(decoded)
        );
      });
  } catch {
    return false;
  }
}

/**
 * @template Route
 * @typedef {object} AppNavigationOptions
 * @property {string} scope Stable app name for its private history entry.
 * @property {URL} [base] App root, including the trailing slash.
 * @property {(path: string) => Route | null} parse Exact lookup of a public route.
 * @property {(route: Route) => string} format Canonical app path.
 * @property {(path: string) => Route} fallback Safe destination for an unknown path.
 * @property {(route: Route, opener?: HTMLElement) => unknown} render Render a route without submitting changes.
 * @property {(url: URL, base: URL) => string} [readLocal] Translate legacy standalone URLs.
 * @property {(path: string, base: URL) => URL} [writeLocal] Preserve an existing standalone URL format.
 * @property {(path: string, url: URL) => string} [readParent] Translate legacy Home Assistant panel URLs.
 * @property {string} [legacyPanel] Specific alternate built-in Home Assistant panel prefix.
 * @property {() => void} [onHostChange] Refresh links when the panel is discovered.
 */

/**
 * Own URL and history mechanics for one app. Route grammar, authorization and
 * dialog focus stay with the app. Pass only fixed view names and opaque record
 * IDs through the codec. Keep form contents and transient operations in memory.
 * @template Route
 * @param {AppNavigationOptions<Route>} options
 */
export function createAppNavigation(options) {
  const { scope, parse, format, fallback, render, onHostChange } = options;
  const base = options.base ?? new URL(document.baseURI);
  const stateKey = `${scope}From`;
  const readLocal = options.readLocal ?? ((url) => url.hash.slice(1) || "/");
  const writeLocal =
    options.writeLocal ??
    ((path) => new URL(path === "/" ? "./" : `#${path}`, base));
  const readParent = options.readParent ?? ((path) => path);
  const legacyPanel = options.legacyPanel;
  if (legacyPanel && !/^\/[a-zA-Z0-9_-]+$/.test(legacyPanel)) {
    throw new TypeError(
      "The legacy Home Assistant panel must be a single path segment.",
    );
  }
  const embedded =
    /^\/api\/hassio_ingress\/[^/]+\//.test(base.pathname) &&
    window.parent !== window;
  /** @type {Window | null} */
  let parent = null;
  let prefix = "";
  let started = false;
  let listening = false;
  /** @type {string | null} */
  let renderedPath = null;

  if (embedded) {
    try {
      if (window.parent.location.origin === location.origin)
        parent = window.parent;
    } catch {
      /* Cross-origin embeddings only own local history. */
    }
  }

  /** @param {Route} route */
  function pathFor(route) {
    const path = format(route);
    if (!isRoutePath(path)) throw new TypeError("Invalid app route path.");
    return path;
  }

  /** @param {URL} url */
  const address = (url) => url.pathname + url.search + url.hash;
  const host = () => (prefix && parent ? parent : window);

  /** @param {string} pathname */
  function hostPrefix(pathname) {
    if (
      legacyPanel &&
      (pathname === legacyPanel || pathname.startsWith(`${legacyPanel}/`))
    )
      return legacyPanel;
    return pathname.match(appPanelPrefix)?.[0] ?? "";
  }

  /** @param {Route} route */
  function url(route) {
    const path = pathFor(route);
    return prefix
      ? new URL(prefix + path, location.origin)
      : writeLocal(path, base);
  }

  /** @param {string} path */
  function routeFor(path) {
    if (path === "") path = "/";
    const normalized = path !== "/" ? path.replace(/\/$/, "") : path;
    return isRoutePath(normalized) ? parse(normalized) : null;
  }

  function localPath() {
    return readLocal(new URL(location.href), base);
  }

  /** @param {URL} current */
  function parentPath(current) {
    if (
      !prefix ||
      (current.pathname !== prefix &&
        !current.pathname.startsWith(prefix + "/"))
    )
      return null;
    return readParent(current.pathname.slice(prefix.length) || "/", current);
  }

  /** @param {Route} route @param {boolean} replace @param {unknown} [state] */
  function reflect(route, replace, state = null) {
    const next = writeLocal(pathFor(route), base);
    if (
      next.origin !== location.origin ||
      !next.pathname.startsWith(base.pathname)
    ) {
      throw new TypeError("App route escaped its base.");
    }
    if (address(next) !== address(new URL(location.href))) {
      history[replace ? "replaceState" : "pushState"](state, "", address(next));
    }
  }

  /** @param {Route} route @param {HTMLElement} [opener] */
  function display(route, opener) {
    renderedPath = pathFor(route);
    return render(route, opener);
  }

  /** @param {Route} route @param {{replace?: boolean, opener?: HTMLElement}} [behavior] */
  function go(route, { replace = false, opener } = {}) {
    const owner = host();
    const destination = url(route);
    const current = new URL(owner.location.href);
    const previousPath = owner === window ? localPath() : parentPath(current);
    const previousRoute = previousPath === null ? null : routeFor(previousPath);
    if (owner !== window) reflect(route, true);
    if (address(destination) !== address(current)) {
      const prior = replace
        ? owner.history.state?.[stateKey]
        : previousRoute === null
          ? null
          : pathFor(previousRoute);
      const state = {
        [stateKey]:
          typeof prior === "string" && routeFor(prior) !== null ? prior : null,
      };
      if (owner !== window) {
        owner.postMessage(
          {
            type: "home-assistant/navigate",
            path: address(destination),
            options: { replace, data: state },
          },
          location.origin,
        );
      } else reflect(route, replace, state);
    }
    return display(route, opener);
  }

  /** @param {Route} route */
  function backTo(route) {
    const owner = host();
    if (owner.history.state?.[stateKey] === pathFor(route))
      owner.history.back();
    else return go(route, { replace: true });
  }

  /** @param {string} path @param {boolean} [force] */
  function restorePath(path, force = false) {
    const route = routeFor(path);
    if (route === null) return go(fallback(path), { replace: true });
    if (host() !== window) reflect(route, true);
    // HA confirms a navigation with a properties message. Browsers can also
    // emit both popstate and hashchange for the same history traversal.
    if (force || pathFor(route) !== renderedPath) return display(route);
  }

  function restoreCurrent(force = false) {
    const owner = host();
    const path =
      owner === window ? localPath() : parentPath(new URL(owner.location.href));
    if (path !== null) return restorePath(path, force);
  }

  function historyChanged() {
    return restoreCurrent();
  }

  /** @param {MessageEvent} event */
  function onMessage(event) {
    if (
      !parent ||
      event.source !== parent ||
      event.origin !== location.origin ||
      event.data?.type !== "home-assistant/properties"
    )
      return;
    const { prefix: candidate, path } = event.data.route ?? {};
    if (typeof candidate !== "string" || typeof path !== "string") return;
    const normalized = candidate.replace(/\/$/, "");
    const current = new URL(parent.location.href);
    if (!normalized || hostPrefix(current.pathname) !== normalized) return;
    if (normalized !== prefix) {
      prefix = normalized;
      refreshHostLinks();
    }
    const actual = parentPath(current);
    // A delayed properties message cannot roll back a more recent navigation.
    if (
      actual !== null &&
      (current.pathname.slice(prefix.length) || "/") === (path || "/")
    )
      void restorePath(actual);
  }

  /** @type {WeakMap<HTMLAnchorElement, () => Route>} */
  const boundLinks = new WeakMap();
  /** @param {HTMLAnchorElement} link @param {() => Route} route */
  function bindLink(link, route) {
    if (!boundLinks.has(link)) {
      link.dataset.kitRouteLink = "";
      link.addEventListener("click", (event) => {
        const target = boundLinks.get(link);
        if (!target || !isPlainNavigationClick(event)) return;
        event.preventDefault();
        void go(target(), { opener: link });
      });
    }
    boundLinks.set(link, route);
    link.href = url(route()).href;
    return link;
  }

  /** Update native link destinations after view state changes.
   * @param {ParentNode} [root] Container holding the visible bound links.
   */
  function refreshLinks(root = document) {
    for (const link of root.querySelectorAll("a[data-kit-route-link]")) {
      if (!(link instanceof HTMLAnchorElement)) continue;
      const route = boundLinks.get(link);
      if (route) link.href = url(route()).href;
    }
  }

  function refreshHostLinks() {
    refreshLinks();
    onHostChange?.();
  }

  function attach() {
    if (listening) return;
    listening = true;
    if (parent) {
      prefix = hostPrefix(parent.location.pathname);
      if (prefix) refreshHostLinks();
      window.addEventListener("message", onMessage);
      parent.addEventListener("popstate", historyChanged);
      parent.addEventListener("hashchange", historyChanged);
      parent.postMessage(
        { type: "home-assistant/subscribe-properties" },
        location.origin,
      );
    }
    window.addEventListener("popstate", historyChanged);
    window.addEventListener("hashchange", historyChanged);
    return restoreCurrent(true);
  }

  function detach() {
    if (!listening) return;
    listening = false;
    window.removeEventListener("popstate", historyChanged);
    window.removeEventListener("hashchange", historyChanged);
    window.removeEventListener("message", onMessage);
    parent?.removeEventListener("popstate", historyChanged);
    parent?.removeEventListener("hashchange", historyChanged);
    parent?.postMessage(
      { type: "home-assistant/unsubscribe-properties" },
      location.origin,
    );
  }

  /** @param {PageTransitionEvent} event */
  function pageHidden(event) {
    if (event.persisted) detach();
    else stop();
  }

  function start() {
    if (started) return;
    started = true;
    window.addEventListener("pagehide", pageHidden);
    window.addEventListener("pageshow", attach);
    return attach();
  }

  function stop() {
    if (!started) return;
    started = false;
    detach();
    window.removeEventListener("pagehide", pageHidden);
    window.removeEventListener("pageshow", attach);
  }

  return {
    start,
    stop,
    restore: () => restoreCurrent(true),
    url,
    go,
    backTo,
    bindLink,
    refreshLinks,
    get prefix() {
      return prefix;
    },
  };
}

/**
 * @typedef {{component_name: string, url_path: string, config?: {addon?: string}}} RegisteredPanel
 * @typedef {{panels: Record<string, RegisteredPanel>, fetchWithAuth: (path: string, init?: RequestInit) => Promise<Response>}} ReviewFrontend
 * @param {unknown} value
 * @returns {value is ReviewFrontend}
 */
function isReviewFrontend(value) {
  return (
    !!value &&
    typeof value === "object" &&
    "fetchWithAuth" in value &&
    typeof value.fetchWithAuth === "function" &&
    "panels" in value &&
    !!value.panels &&
    typeof value.panels === "object"
  );
}

/** Connect a review to the Home Assistant frontend that owns its panel.
 * Standalone apps and cross-origin embeddings have no host.
 */
export function homeAssistantReviewHost() {
  const embedded = window.parent !== window;
  const owner = embedded ? window.parent : window;
  if (embedded && !/^\/api\/hassio_ingress\/[^/]+\//.test(location.pathname))
    return null;
  let root;
  try {
    if (owner.location.origin !== location.origin) return null;
    root = owner.document.querySelector("home-assistant");
  } catch {
    return null;
  }
  const hass = root && "hass" in root ? root.hass : null;
  if (!isReviewFrontend(hass)) return null;

  return {
    /** @param {string} slug @param {string} path */
    panelUrl(slug, path) {
      if (!/^[a-z0-9_]+$/.test(slug) || !isRoutePath(path)) return null;
      const names = Object.entries(hass.panels).filter(
        ([key, panel]) =>
          /^(?:local|core|[a-f0-9]{8})_/.test(key) &&
          key.slice(key.indexOf("_") + 1) === slug &&
          panel?.component_name === "app" &&
          panel.url_path === key &&
          panel.config?.addon === key,
      );
      return names.length === 1
        ? "/" + names[0][0] + (path === "/" ? "" : path)
        : null;
    },
    /** @param {string} path @param {RequestInit} [init] */
    fetchWithAuth(path, init) {
      const pathname = path.split("?")[0];
      if (
        !path.startsWith("/api/") ||
        !isRoutePath(pathname) ||
        path.includes("#")
      )
        throw new TypeError("Expected a local Home Assistant API path.");
      return hass.fetchWithAuth(path, { ...init, redirect: "error" });
    },
    /** @param {string} url @param {{replace?: boolean}} [options] */
    navigate(url, { replace = false } = {}) {
      const path = url.startsWith(location.origin + "/")
        ? url.slice(location.origin.length)
        : url;
      if (!isRoutePath(path) || !Object.hasOwn(hass.panels, path.split("/")[1]))
        return false;
      if (embedded) {
        owner.postMessage(
          { type: "home-assistant/navigate", path, options: { replace } },
          location.origin,
        );
      } else {
        owner.history[replace ? "replaceState" : "pushState"](null, "", path);
        owner.dispatchEvent(
          new CustomEvent("location-changed", { detail: { replace } }),
        );
      }
      return true;
    },
  };
}

/**
 * @typedef {"neutral"|"success"|"warning"|"danger"|"info"|"partial"} StatusTone
 * @typedef {{id: string, label: string, count: number|null, tone: StatusTone, description?: string}} StatusFilter
 */
/**
 * Render a passive status label using the shared semantic palette.
 * @param {string} label
 * @param {StatusTone} [tone]
 * @returns {HTMLSpanElement}
 */
export function createStatusBadge(label, tone = "neutral") {
  const badge = document.createElement("span");
  badge.className = "kit-status-badge";
  badge.dataset.tone = tone;
  badge.textContent = label;
  return badge;
}

/**
 * Keep each filter's native button and keyboard focus while counts change.
 * The app owns selection, routing, and the meaning of each count.
 * @param {HTMLElement} container
 * @param {{ label: string, onSelect: (id: string) => void, presentation?: "compact"|"metrics" }} options
 */
export function createStatusFilterGroup(
  container,
  { label, onSelect, presentation = "compact" },
) {
  const doc = container.ownerDocument;
  /** @type {Map<string, ReturnType<typeof create>>} */
  const controls = new Map();
  container.setAttribute("role", "group");
  container.setAttribute("aria-label", label);
  container.classList.add("kit-status-filters");
  const metrics = presentation === "metrics";
  container.classList.toggle("kit-counted-metrics", metrics);

  /** @param {string} id */
  function create(id) {
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "kit-status-filter";
    button.dataset.statusId = id;
    const label = doc.createElement("span");
    label.className = "kit-status-label";
    const count = doc.createElement("span");
    count.className = "kit-status-count";
    const description = doc.createElement("span");
    description.className = "kit-status-description";
    if (metrics) button.append(count, " ", label, " ", description);
    else button.append(label, " ", count, " ", description);
    button.addEventListener("click", () => onSelect(id));
    return { button, label, count, description };
  }

  /** @param {readonly StatusFilter[]} items @param {string|null} selected */
  function update(items, selected) {
    const ids = new Set(items.map((item) => item.id));
    if (ids.size !== items.length)
      throw new TypeError("Filter IDs must be unique.");
    const focused = doc.activeElement;
    const ownedFocus =
      focused instanceof HTMLButtonElement &&
      focused.parentElement === container;
    for (const [id, control] of controls) {
      if (!ids.has(id)) {
        control.button.remove();
        controls.delete(id);
      }
    }
    let index = 0;
    for (const item of items) {
      let control = controls.get(item.id);
      if (!control) {
        control = create(item.id);
        controls.set(item.id, control);
      }
      const { button, label, count, description } = control;
      if (label.textContent !== item.label) label.textContent = item.label;
      const number =
        item.count === null
          ? ""
          : metrics
            ? String(item.count)
            : `(${item.count})`;
      if (count.textContent !== number) count.textContent = number;
      count.hidden = item.count === null;
      const extra = item.description ?? "";
      if (description.textContent !== extra) description.textContent = extra;
      description.hidden = !extra;
      button.dataset.tone =
        item.count === null || item.count === 0 ? "neutral" : item.tone;
      button.setAttribute("aria-pressed", String(item.id === selected));
      const next = container.children.item(index++);
      if (button !== next) container.insertBefore(button, next);
    }
    if (ownedFocus && doc.activeElement !== focused) {
      const fallback =
        (selected === null ? undefined : controls.get(selected))?.button ??
        container.firstElementChild;
      const next = focused.isConnected ? focused : fallback;
      if (next instanceof HTMLButtonElement)
        next.focus({ preventScroll: true });
    }
  }
  return { update };
}

/** @typedef {{id:string, label:string, value:string|number, note?:string, tone?:StatusTone}} Metric */
/** Render passive values, retaining their nodes during polling and allowing zero or a formatted unknown.
 * @param {HTMLElement} container */
export function createMetricGroup(container) {
  const doc = container.ownerDocument;
  container.classList.add("kit-metrics");
  function create() {
    const cell = doc.createElement("div");
    cell.className = "kit-metric";
    const label = doc.createElement("span");
    label.className = "kit-metric-label";
    const value = doc.createElement("strong");
    value.className = "kit-metric-value";
    const note = doc.createElement("span");
    note.className = "kit-metric-note";
    cell.append(label, value, note);
    return { cell, label, value, note };
  }
  /** @type {Map<string, ReturnType<typeof create>>} */
  const cells = new Map();
  /** @param {readonly Metric[]} items */
  function update(items) {
    const ids = new Set(items.map((item) => item.id));
    if (ids.size !== items.length)
      throw new TypeError("Metric IDs must be unique.");
    for (const [id, entry] of cells) {
      if (!ids.has(id)) {
        entry.cell.remove();
        cells.delete(id);
      }
    }
    for (const [index, item] of items.entries()) {
      const entry = cells.get(item.id) ?? create();
      cells.set(item.id, entry);
      if (entry.label.textContent !== item.label)
        entry.label.textContent = item.label;
      const value = String(item.value);
      if (entry.value.textContent !== value) entry.value.textContent = value;
      const note = item.note ?? "";
      if (entry.note.textContent !== note) entry.note.textContent = note;
      if (entry.note.hidden !== !note) entry.note.hidden = !note;
      if (entry.cell.dataset.tone !== item.tone) {
        if (item.tone) entry.cell.dataset.tone = item.tone;
        else delete entry.cell.dataset.tone;
      }
      const next = container.children.item(index);
      if (next !== entry.cell) container.insertBefore(entry.cell, next);
    }
  }
  return { update };
}

/** @typedef {{id:string, label:string}} ActiveFilter */

/** @param {HTMLDetailsElement} details @param {HTMLElement} summary
 * @param {(id:string)=>void} onRemove */
function createActiveFilters(details, summary, onRemove) {
  const doc = details.ownerDocument;
  const group = doc.createElement("div");
  group.className = "kit-active-filters";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "Active filters");
  group.hidden = true;
  details.after(group);

  /** @type {Map<string, HTMLButtonElement>} */
  const buttons = new Map();
  /** @param {readonly ActiveFilter[]} filters */
  return function update(filters) {
    const ids = new Set(filters.map((filter) => filter.id));
    if (ids.size !== filters.length)
      throw new TypeError("Active filter IDs must be unique.");
    const focused = doc.activeElement;
    const focusIndex = [...group.children].findIndex((el) => el === focused);
    for (const [id, button] of buttons) {
      if (!ids.has(id)) {
        button.remove();
        buttons.delete(id);
      }
    }
    for (const [index, { id, label }] of filters.entries()) {
      let button = buttons.get(id);
      if (!button) {
        button = doc.createElement("button");
        button.type = "button";
        button.addEventListener("click", () => onRemove(id));
        buttons.set(id, button);
      }
      if (button.textContent !== label) {
        button.textContent = label;
        button.setAttribute("aria-label", `Remove ${label}`);
      }
      const next = group.children.item(index);
      if (next !== button) group.insertBefore(button, next);
    }
    group.hidden = filters.length === 0;
    if (focusIndex >= 0 && focused !== doc.activeElement) {
      const next = group.children.item(
        Math.min(focusIndex, filters.length - 1),
      );
      const target = focused?.isConnected ? focused : next;
      (target instanceof HTMLButtonElement ? target : summary).focus({
        preventScroll: true,
      });
    }
  };
}

/** Keep the observation scoped to the mounted panel, even in a hidden tab. */
class PanelObserver extends HTMLElement {
  /** @type {((wide: boolean) => void) | undefined} */
  onLayout;
  /** @type {boolean | undefined} */
  #wide;
  #frame = 0;
  #unit = this.ownerDocument.createElement("span");
  #width = 0;
  #appliedWidth = 0;
  #em = 0;
  #resize = new ResizeObserver((entries) => {
    cancelAnimationFrame(this.#frame);
    for (const entry of entries) {
      if (entry.target === this.#unit) this.#em = entry.contentRect.width;
      else this.#width = entry.contentRect.width;
    }
    if (!this.#width || !this.#em) return;
    // Two readable columns, including the gap. Leave room for a vertical
    // scrollbar appearing or disappearing as the disclosure opens.
    const margin = this.#wide === undefined ? 0 : this.#wide ? -12 : 12;
    const wide = this.#width >= 36 * this.#em + margin;
    if (wide === this.#wide && this.#width === this.#appliedWidth) return;
    // A layout change can resize the panel vertically. Write on the next
    // frame so that it cannot cause a loop during the same delivery.
    this.#frame = requestAnimationFrame(() => {
      const changing = this.#wide !== undefined;
      this.#appliedWidth = this.#width;
      // Rotation can move the editor even without a layout change. Only
      // switch modes when necessary so each pane keeps its own open state.
      if (wide !== this.#wide) {
        this.#wide = wide;
        this.onLayout?.(wide);
      }
      // A control can retain focus but move below the fold as rows stack.
      // Don't scroll on mount or when focus belongs to another panel.
      if (changing) {
        this.parentElement
          ?.querySelector(":focus")
          ?.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    });
  });

  connectedCallback() {
    const owner = this.parentElement;
    // A disclosure may itself occupy just one column in the wide layout.
    const panel =
      owner instanceof HTMLDetailsElement ? owner.parentElement : owner;
    if (!panel) return;
    // A fixed-size pane won't resize when the user increases text size.
    // Measure one em outside the disclosure, even when it is closed.
    this.#unit.className = "kit-panel-unit";
    panel.append(this.#unit);
    this.#resize.observe(this.#unit);
    this.#resize.observe(panel);
  }

  disconnectedCallback() {
    this.#resize.disconnect();
    this.#unit.remove();
    cancelAnimationFrame(this.#frame);
  }
}

if (!customElements.get("ha-kit-panel-observer")) {
  customElements.define("ha-kit-panel-observer", PanelObserver);
}

/** @param {HTMLElement} owner @param {(wide: boolean) => void} onLayout */
function observePanel(owner, onLayout) {
  const observer = owner.ownerDocument.createElement("ha-kit-panel-observer");
  owner.append(Object.assign(observer, { hidden: true, onLayout }));
}

/**
 * Remember each layout's disclosure choice without hiding a focused control.
 * @param {HTMLDetailsElement} details
 */
export function adaptDisclosure(details) {
  if (details.querySelector(":scope > ha-kit-panel-observer")) return;
  const open = { compact: details.open, wide: true };
  /** @type {"compact" | "wide"} */
  let layout = "compact";
  let openedForFocus = false;
  details.addEventListener("toggle", () => {
    if (!details.open) openedForFocus = false;
  });
  observePanel(details, (wide) => {
    if (!openedForFocus) open[layout] = details.open;
    layout = wide ? "wide" : "compact";
    details.toggleAttribute("data-kit-wide", wide);
    const editing =
      details.matches(":focus-within") &&
      !details.querySelector(":scope > summary:focus-within");
    openedForFocus = editing && !open[layout];
    details.open = open[layout] || openedForFocus;
  });
}

/**
 * Use the same list and detail for a compact push and a side-by-side view.
 * The app owns the route, record selection, draft and close action.
 * @param {HTMLElement} list
 * @param {HTMLElement} detail
 */
export function createSplitView(list, detail) {
  const panel = list.parentElement;
  if (!panel || detail === list || detail.parentElement !== panel)
    throw new TypeError("List and detail must be siblings.");
  panel.classList.add("kit-split-view");
  if (!list.hasAttribute("tabindex")) list.tabIndex = -1;
  if (!detail.hasAttribute("tabindex")) detail.tabIndex = -1;
  let wide = false;
  let selected = false;
  /** @type {HTMLElement | undefined} */
  let opener;

  const render = (keepList = false) => {
    panel.toggleAttribute("data-kit-split", wide && selected);
    list.hidden = selected && !wide && !keepList;
    detail.hidden = !selected || (!wide && keepList);
  };

  render();
  observePanel(panel, (expanded) => {
    wide = expanded;
    render(list.matches(":focus-within"));
  });

  return {
    /** @param {HTMLElement} [trigger] */
    showDetail(trigger) {
      opener = trigger;
      selected = true;
      render();
      detail.focus();
    },
    showList() {
      selected = false;
      render();
      if (opener && list.contains(opener)) opener.focus();
      if (!list.matches(":focus-within")) list.focus();
      opener = undefined;
    },
  };
}

/** @param {HTMLDetailsElement} details
 * @param {{clear:HTMLButtonElement,onClear:()=>void,onRemove?:(id:string)=>void}} options */
export function createFilterToolbar(details, { clear, onClear, onRemove }) {
  const element = details.querySelector("summary");
  if (!element) throw new TypeError("The filter disclosure needs a summary.");
  const summary = element;
  const label = summary.textContent.trim() || "Filters";
  const updateChips =
    onRemove && createActiveFilters(details, summary, onRemove);
  adaptDisclosure(details);
  clear.addEventListener("click", onClear);
  /** @param {number|readonly ActiveFilter[]} active */
  function update(active) {
    const activeCount = typeof active === "number" ? active : active.length;
    updateChips?.(typeof active === "number" ? [] : active);
    const text = activeCount ? `${label} (${activeCount})` : label;
    if (summary.textContent !== text) summary.textContent = text;
    if (!activeCount && clear === clear.ownerDocument.activeElement)
      summary.focus({ preventScroll: true });
    clear.hidden = activeCount === 0;
  }
  return { update };
}

/** @typedef {{id:string,label:string,description?:string}} PickerOption */
/** Keep focus in the labelled input as the user searches and navigates results.
 * @template {PickerOption} Option
 * @param {HTMLElement} container
 * @param {{label:string,search:(query:string,signal:AbortSignal)=>Promise<readonly Option[]>|readonly Option[],onSelect:(option:Option)=>void}} options */
export function createSearchPicker(container, { label, search, onSelect }) {
  const field = container.querySelector('input[type="search"]');
  const results = container.querySelector("[data-picker-results]");
  const status = container.querySelector("[data-picker-status]");
  if (
    !(field instanceof HTMLInputElement) ||
    !(results instanceof HTMLElement) ||
    !results.id
  )
    throw new TypeError(
      "A search picker needs a search input and an identified results list.",
    );
  const input = field;
  const list = results;
  const doc = container.ownerDocument;
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", list.id);
  list.classList.add("kit-picker-results");
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", label);
  list.hidden = true;
  status?.setAttribute("role", "status");
  /** @type {AbortController|undefined} */
  let pending;
  /** @type {readonly Option[]} */
  let matches = [];
  let active = -1;
  function close() {
    pending?.abort();
    pending = undefined;
    matches = [];
    active = -1;
    list.hidden = true;
    list.replaceChildren();
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    if (status) status.textContent = "";
  }
  function reset() {
    input.value = "";
    close();
  }
  /** @param {number} index */
  function select(index) {
    const option = matches[index];
    if (!option) return;
    reset();
    onSelect(option);
  }
  /** @param {number} index */
  function highlight(index) {
    list.children.item(active)?.setAttribute("aria-selected", "false");
    const next = list.children.item(index);
    if (!next) return;
    active = index;
    next.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", next.id);
    next.scrollIntoView({ block: "nearest" });
  }
  async function refresh() {
    close();
    const controller = new AbortController();
    pending = controller;
    try {
      const options = await search(input.value.trim(), controller.signal);
      if (controller.signal.aborted) return;
      matches = options;
      for (const [index, option] of matches.entries()) {
        const row = doc.createElement("div");
        row.id = list.id + "-option-" + index;
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", "false");
        row.append(option.label);
        if (option.description) {
          const description = doc.createElement("small");
          description.textContent = option.description;
          row.append(description);
        }
        row.addEventListener("click", () => select(index));
        list.append(row);
      }
      list.hidden = !matches.length;
      input.setAttribute("aria-expanded", String(Boolean(matches.length)));
      if (!matches.length && status) status.textContent = "No matches.";
    } catch {
      if (!controller.signal.aborted && status)
        status.textContent = "Search unavailable. Try again.";
    }
  }
  // Keep mouse selection inside the combobox until click commits the choice.
  list.addEventListener("mousedown", (event) => event.preventDefault());
  input.addEventListener("input", refresh);
  input.addEventListener("focus", refresh);
  input.addEventListener("blur", close);
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (event.key === "Escape" && pending) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (active >= 0) select(active);
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!pending) {
        void refresh();
        return;
      }
      if (matches.length)
        highlight(
          event.key === "ArrowDown"
            ? Math.min(active + 1, matches.length - 1)
            : active < 0
              ? matches.length - 1
              : Math.max(0, active - 1),
        );
    }
  });
  return { reset, refresh };
}
