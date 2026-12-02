import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";

const origin = "http://127.0.0.1:6007";
const ingress = "/api/hassio_ingress/fictional/";
const kit = readFileSync(
  new URL("../packages/ui/src/index.js", import.meta.url),
  "utf8",
);

const frontend = (
  /** @type {string} */ base,
  /** @type {string | undefined} */ legacyPanel,
) => `<!doctype html><base href="${base}">
  <main>
  <nav><a id="home">Devices</a> <a id="settings">Settings</a></nav>
  <h1></h1><a id="detail-link">Open Example fan</a>
  <dialog aria-label="Example fan">
    <h2>Example fan</h2><label>Notes <input></label><button>Close</button>
  </dialog></main>
  <script type="module">
    import { createAppNavigation, isPlainNavigationClick } from '/app-kit.js';
    const element = (selector) => document.querySelector(selector);
    const link = element('#detail-link');
    const dialog = element('dialog');
    const home = '/';
    const settings = '/settings';
    const detail = '/settings/example-fan';
    let returnFocus;
    const router = createAppNavigation({
      scope: 'fictional', legacyPanel: ${JSON.stringify(legacyPanel)},
      parse: (path) => [home, settings, detail].includes(path) ? path : null,
      format: (path) => path,
      fallback: (path) => path.startsWith('/settings') ? settings : home,
      render: (path, opener) => {
        element('h1').textContent = path === home ? 'Devices' : 'Settings';
        link.hidden = path === home;
        if (path === detail && !dialog.open) {
          returnFocus = opener ?? link;
          dialog.querySelector('input').value = '';
          dialog.showModal();
        } else if (path !== detail && dialog.open) {
          dialog.close();
          returnFocus?.focus();
        }
      },
      onHostChange: () => restoreLinks(),
    });
    const destinations = new Map([[element('#home'), home], [element('#settings'), settings], [link, detail]]);
    function restoreLinks() { for (const [anchor,path] of destinations) anchor.href = router.url(path); }
    restoreLinks();
    for (const [anchor, path] of destinations) anchor.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey) {
        document.querySelector('main').dataset.native = String(isPlainNavigationClick(event));
        event.preventDefault();
        return;
      }
      if (!isPlainNavigationClick(event)) return;
      event.preventDefault();
      router.go(path, {opener:anchor});
    });
    dialog.querySelector('button').addEventListener('click', () => router.backTo(settings));
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); router.backTo(settings); });
    router.start();
  </script>`;

const host = (
  /** @type {string} */ parent,
  reportedPrefix = parent,
) => `<!doctype html><iframe title="Home Assistant app" src="${ingress}"></iframe>
<script>
  const frame = document.querySelector('iframe');
  const fromParent = () => frame.contentWindow.postMessage({
    type: 'home-assistant/properties', route: {prefix: '${reportedPrefix}', path: location.pathname.slice('${parent}'.length)}
  }, location.origin);
  addEventListener('message', (event) => {
    if (event.source !== frame.contentWindow || event.origin !== location.origin) return;
    const { type, path, options } = event.data;
    if (type === 'home-assistant/navigate') history[options?.replace ? 'replaceState' : 'pushState'](options?.data, '', path);
    if (type === 'home-assistant/navigate' || type === 'home-assistant/subscribe-properties') fromParent();
  });
  addEventListener('popstate', fromParent);
</script>`;

/**
 * @param {import('@playwright/test').Page} page
 * @param {string | null} parent
 * @param {string} [legacyPanel]
 * @param {string} [reportedPrefix]
 */
async function serveNavigation(page, parent, legacyPanel, reportedPrefix) {
  await page.route(`${origin}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const contentType =
      path === "/app-kit.js" ? "text/javascript" : "text/html";
    const body =
      path === "/app-kit.js"
        ? kit
        : parent && (path === parent || path.startsWith(parent + "/"))
          ? host(parent, reportedPrefix)
          : frontend(path.startsWith(ingress) ? ingress : "/", legacyPanel);
    await route.fulfill({ contentType, body });
  });
}

/** @param {import('@playwright/test').Page} page @param {string | null} parent @param {string} [legacyPanel] */
export async function verifyAppNavigation(page, parent, legacyPanel) {
  await serveNavigation(page, parent, legacyPanel);
  const url = (/** @type {string} */ path) =>
    parent
      ? `${origin}${parent}${path === "/" ? "" : path}`
      : `${origin}/${path === "/" ? "" : `#${path}`}`;
  const app = parent ? page.frameLocator("iframe") : page;
  const detail = app.getByRole("dialog", { name: "Example fan" });
  const open = app.getByRole("link", { name: "Open Example fan" });
  const settings = app.getByRole("link", { name: "Settings" });

  await page.goto(url("/"));
  await expect(app.getByRole("heading", { level: 1 })).toHaveText("Devices");
  await expect(settings).toHaveAttribute("href", url("/settings"));
  await settings.dispatchEvent("click", { button: 0, metaKey: true });
  await expect(app.getByRole("main")).toHaveAttribute("data-native", "false");
  await expect(page).toHaveURL(url("/"));
  await settings.click();
  await expect(page).toHaveURL(url("/settings"));
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(detail).toBeVisible();
  await expect(page).toHaveURL(url("/settings/example-fan"));
  await detail.getByRole("textbox").fill("unsaved private text");
  await expect(page).toHaveURL(url("/settings/example-fan"));
  await page.reload();
  await expect(detail).toBeVisible();
  await expect(detail.getByRole("textbox")).toHaveValue("");
  await page.goBack();
  await expect(detail).toBeHidden();
  await expect(page).toHaveURL(url("/settings"));
  await page.goForward();
  await expect(detail).toBeVisible();
  await detail.getByRole("button", { name: "Close" }).click();
  await expect(detail).toBeHidden();
  await expect(page).toHaveURL(url("/settings"));
  await expect(open).toBeFocused();
  await page.goto(url("/settings/no-such-record"));
  await expect(page).toHaveURL(url("/settings"));
  await expect(detail).toBeHidden();
  await page.goto(url("/settings/example-fan"));
  await expect(detail).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();
  await expect(page).toHaveURL(url("/settings"));
}

/** @param {import('@playwright/test').Page} page */
export async function verifyUnrelatedParentNavigation(page) {
  const parent = "/settings-preview";
  await serveNavigation(page, parent, undefined, "/app/fictional_maintenance");
  await page.goto(origin + parent);
  const app = page.frameLocator("iframe");
  const settings = app.getByRole("link", { name: "Settings" });
  await settings.click();
  await expect(app.getByRole("heading", { level: 1 })).toHaveText("Settings");
  await expect(settings).toHaveAttribute(
    "href",
    `${origin}${ingress}#/settings`,
  );
  await expect(page).toHaveURL(origin + parent);
}
