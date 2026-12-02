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
  identity.append(doc.createTextNode(`${name} `), version);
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

/**
 * @param {HTMLElement} element
 * @param {string} message
 * @param {'status' | 'error'} [kind]
 */
export function setNotice(element, message, kind = "status") {
  element.classList.add("notice");
  element.classList.toggle("error", kind === "error");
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
        if (
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey
        ) {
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

/** Apply the busy state while keeping app-owned availability rules explicit.
 * @param {HTMLButtonElement} button @param {boolean} busy @param {boolean} [unavailable]
 */
export function setButtonBusy(button, busy, unavailable = false) {
  button.disabled = busy || unavailable;
  button.setAttribute("aria-busy", String(busy));
}
