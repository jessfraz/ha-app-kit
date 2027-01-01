import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/** @type {Array<"light" | "dark">} */
const themes = ["light", "dark"];

test("a folded filter stays inside the visible scrollport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 951, height: 585 });
  await page.goto(
    "/iframe.html?id=components-collections--equipment&viewMode=story",
  );
  // Earlier fields now wrap above the active editor in the short cover view.
  await page.addStyleTag({
    content:
      "@media (max-height: 360px) { .kit-filter-fields { padding-top: 330px; } }",
  });
  const location = page.getByLabel("Location");
  await expect(location).toBeVisible();
  await location.selectOption("Workshop");
  await location.focus();
  await page.setViewportSize({ width: 594, height: 328 });
  await expect(page.locator(".kit-filter-toolbar details")).not.toHaveAttribute(
    "data-kit-wide",
    "",
  );
  await expect(location).toBeInViewport({ ratio: 1 });
  await expect(location).toBeFocused();
  await expect(location).toHaveValue("Workshop");
  // Both cover orientations are compact. Reflow still moves the editor.
  await page.setViewportSize({ width: 382, height: 580 });
  await expect(location).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 594, height: 328 });
  await expect(location).toBeInViewport({ ratio: 1 });
  await expect(location).toBeFocused();
  await expect(location).toHaveValue("Workshop");
});

for (const theme of themes) {
  test(`list and detail keep the active pane, draft and cursor in ${theme}`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(
      "/iframe.html?id=components-overview--equipment&viewMode=story&globals=a11y.manual:!true",
    );
    const search = page.getByRole("searchbox", { name: "Search equipment" });
    const item = page.getByRole("button", { name: "Label printer" });
    const detail = page.getByRole("region", { name: "Label printer" });
    const note = page.getByLabel("Service note");
    const back = page.getByRole("button", { name: "Back to equipment" });
    const compact = () => page.setViewportSize({ width: 382, height: 580 });
    const expand = () => page.setViewportSize({ width: 669, height: 867 });
    await search.fill("label");
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await item.press("Enter");
    await expect(detail).toBeFocused();
    await expect(note).toHaveValue("Order paper.");
    await note.fill("Check paper");
    await note.press("ArrowLeft");
    await expand();
    await expect(search).toBeVisible();
    await expect(note).toBeFocused();
    await expect(item).toHaveAttribute("aria-current", "true");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    const listBox = await search.boundingBox();
    const noteBox = await note.boundingBox();
    if (!listBox || !noteBox) throw new Error("Missing panes");
    expect(listBox.x + listBox.width).toBeLessThan(noteBox.x);
    await page.screenshot({ path: testInfo.outputPath(`split-${theme}.png`) });
    await compact();
    await expect(search).toBeHidden();
    await expect(note).toBeFocused();
    await page.keyboard.type("!");
    await expect(note).toHaveValue("Check pape!r");
    await expand();
    await expect(search).toHaveValue("label");
    await search.focus();
    await compact();
    await expect(detail).toBeHidden();
    await expect(search).toBeFocused();
    await expand();
    await expect(note).toHaveValue("Check pape!r");
    await expect(search).toBeFocused();
    await back.press("Enter");
    await expect(item).toBeFocused();
    await expect(detail).toBeHidden();
    await compact();
    await item.press("Enter");
    await expect(item).toBeHidden();
    await expect(detail).toBeFocused();
    await expect(note).toHaveValue("Check pape!r");
    await back.press("Enter");
    await expect(item).toBeFocused();
  });

  test(`the overview follows its container and keeps the selected week in ${theme}`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme: theme });
    /** @type {string[]} */
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(
      "/iframe.html?id=components-overview--electricity&viewMode=story&globals=a11y.manual:!true",
    );
    const reading = page.getByRole("heading", { name: "97 kWh" });
    const details = page.getByText("Daily usage", { exact: true });
    const week = page.getByRole("combobox", { name: "Week", exact: true });
    await expect(reading).toBeInViewport();
    await expect(details).toBeInViewport();
    const overview = page.getByRole("region", { name: "Weekly usage" });
    const width = await overview.evaluate((el) => el.clientWidth);
    if (width >= 576) {
      await expect(week).toBeVisible();
      const title = await reading.boundingBox();
      const chart = await details.boundingBox();
      if (!title || !chart) throw new Error("Missing overview");
      expect(title.x + title.width).toBeLessThan(chart.x);
    } else {
      await expect(week).toBeHidden();
      await details.press("Enter");
    }
    await week.selectOption("April 6 to 12");
    const updated = page.getByRole("heading", { name: "108 kWh" });
    await expect(updated).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await week.focus();
    await page.setViewportSize({ width: 385, height: 571 });
    await expect
      .poll(async () => {
        const title = await updated.boundingBox();
        const chart = await details.boundingBox();
        return title && chart && title.y + title.height <= chart.y;
      })
      .toBe(true);
    await expect(week).toBeFocused();
    await page.setViewportSize({ width: 951, height: 585 });
    await expect
      .poll(async () => {
        const title = await updated.boundingBox();
        const chart = await details.boundingBox();
        return title && chart && title.x + title.width <= chart.x;
      })
      .toBe(true);
    await expect(week).toHaveValue("April 6 to 12");
    await expect(updated).toBeVisible();
    await expect(week).toBeFocused();
    await page.screenshot({
      path: testInfo.outputPath(`overview-${theme}.png`),
    });
    await page.setViewportSize({ width: 594, height: 368 });
    await expect(week).toBeInViewport();
    await expect(week).toBeFocused();
    await page.setViewportSize({ width: 382, height: 580 });
    await page.addStyleTag({ content: ":root { font-size: 200%; }" });
    const baselines = await page
      .locator(".story-usage li span")
      .evaluateAll((bars) =>
        bars.map((bar) => bar.getBoundingClientRect().bottom),
      );
    expect(baselines).toHaveLength(7);
    expect(new Set(baselines).size).toBe(1);
    expect(errors).toEqual([]);
  });

  test(`ingress keeps navigation and the first record on screen in ${theme}`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme: theme });
    const base = "/api/hassio_ingress/example/";
    const origin = testInfo.project.use.baseURL;
    await page.route(origin + "/app/example", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
        <style>body{margin:0}header{height:40px}iframe{display:block;width:100%;height:calc(100dvh - 40px);border:0}</style>
        <header>Example</header><iframe title="Example" src="${base}"></iframe>`,
      }),
    );
    await page.route(origin + base + "**", (route) => {
      const path = new URL(route.request().url()).pathname.slice(base.length);
      if (path === "style.css" || path === "index.js")
        return route.fulfill({
          contentType: path.endsWith("js") ? "text/javascript" : "text/css",
          body: readFileSync(
            new URL("../packages/ui/src/" + path, import.meta.url),
          ),
        });
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <link rel="stylesheet" href="style.css">
        <header><button>Refresh</button></header>
        <main><nav></nav><h1>Inventory</h1><article class="kit-lead">Example lamp</article>
        <style>input {width:100%} label {max-width:20rem;grid-template-columns:minmax(0,1fr)}</style>
        <label>Day<input type="date" value="2026-01-01"></label>
        <label>Time<input type="datetime-local" value="2026-01-01T08:00"></label></main>
        <footer></footer>
        <script type="module">
          import {mountAppShell,mountNavigation} from "./index.js";
          const find=tag=>document.querySelector(tag);
          const refresh=find("button");
          refresh.onclick=()=>{find("article").textContent="Current lamp"};
          const bar=find("nav");
          mountAppShell({name:"Inventory",header:find("header"),footer:find("footer"),actions:[refresh],refresh,viewBar:bar,sourceUrl:"./"});
          const tabs=mountNavigation(bar,{
            items:["Inventory","Orders","Deliveries","History","Settings"].map(label=>({id:label,label,href:"#"+label})),
            label:"Views",active:"Inventory",
            onNavigate(id,event){event.preventDefault();tabs.setActive(id);find("h1").textContent=id}
          });
        </script>`,
      });
    });
    await page.goto("/app/example");
    const app = page.frameLocator("iframe");
    const nav = app.getByRole("navigation");
    const refresh = app.getByRole("button", { name: "Refresh", exact: true });
    await expect(nav.getByRole("link")).toHaveCount(5);
    for (const control of [...(await nav.getByRole("link").all()), refresh]) {
      await expect(control).toBeInViewport({ ratio: 1 });
      const rect = await control.boundingBox();
      expect(rect?.height).toBeGreaterThanOrEqual(44);
      expect(rect?.width).toBeGreaterThanOrEqual(44);
    }
    await expect(app.getByRole("article")).toBeInViewport({ ratio: 1 });
    expect(await nav.evaluate((n) => n.scrollWidth <= n.clientWidth)).toBe(
      true,
    );
    for (const field of await app.locator("label > input").all()) {
      expect(
        await field.evaluate((el) => {
          const parent = el.parentElement?.getBoundingClientRect();
          const box = el.getBoundingClientRect();
          return (
            parent &&
            box.left >= parent.left &&
            box.right <= parent.right &&
            box.height >= 44
          );
        }),
      ).toBe(true);
    }
    await page.screenshot({
      path: testInfo.outputPath(`ingress-${theme}.png`),
    });
    const last = nav.getByRole("link", { name: "Settings" });
    await last.focus();
    await page.keyboard.press("Enter");
    await expect(last).toHaveAttribute("aria-current", "page");
    await expect(app.getByRole("heading")).toHaveText("Settings");
    if (testInfo.project.name.includes("iphone-duo-")) {
      const inner = testInfo.project.name.includes("-inner-");
      await page.setViewportSize(
        inner ? { width: 382, height: 580 } : { width: 951, height: 585 },
      );
      await expect(last).toBeFocused();
      await expect(last).toBeInViewport({ ratio: 1 });
      await expect(last).toHaveAttribute("aria-current", "page");
    }
    await refresh.click();
    await expect(app.getByRole("article")).toHaveText("Current lamp");
    await expect(
      app
        .getByRole("contentinfo")
        .getByRole("link", { name: "Inventory home" }),
    ).toBeVisible();
  });

  test(`shell remains aligned and usable in ${theme}`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(
      "/iframe.html?id=app-shell--long-name&viewMode=story&globals=a11y.manual:!true",
    );
    const home = page.getByRole("link", {
      name: "Property and utility records home",
    });
    const refresh = page.getByRole("button", { name: "Refresh", exact: true });
    await expect(home).toBeVisible();
    await expect(refresh).toBeInViewport({ ratio: 1 });
    const homeBox = await home.boundingBox();
    const headingBox = await page
      .getByRole("heading", { level: 1 })
      .boundingBox();
    expect(homeBox).not.toBeNull();
    expect(headingBox).not.toBeNull();
    expect(
      Math.abs((homeBox?.x ?? 0) - (headingBox?.x ?? 0)),
    ).toBeLessThanOrEqual(1);
    for (const link of await page
      .getByRole("navigation")
      .getByRole("link")
      .all()) {
      await expect(link).toBeInViewport({ ratio: 1 });
      const box = await link.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath(`shell-${theme}.png`),
      fullPage: true,
    });
    await page.getByRole("link", { name: "Settings", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Settings",
    );
    await refresh.click();
    await expect(page.getByRole("contentinfo").getByRole("status")).toHaveText(
      "Refresh requested",
    );
  });

  test(`hover preserves control states and stays off touch screens in ${theme}`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(
      "/iframe.html?id=app-shell--connected&viewMode=story&globals=a11y.manual:!true",
    );
    const canHover = await page.evaluate(
      () => matchMedia("(hover: hover) and (pointer: fine)").matches,
    );
    expect(canHover).toBe(testInfo.project.name.startsWith("desktop-"));
    const refresh = page.getByRole("button", { name: "Refresh", exact: true });
    const current = page.getByRole("link", { name: "Mail", exact: true });
    const other = page.getByRole("link", { name: "All mail", exact: true });

    for (const control of [refresh, current, other]) {
      await page.mouse.move(0, 0);
      const idle = await surface(control);
      const bounds = await control.boundingBox();
      await control.hover();
      const hovered = await surface(control);
      if (canHover && control !== current) {
        expect(hovered.background).not.toEqual(idle.background);
      } else {
        expect(hovered).toEqual(idle);
      }
      expect(hovered.color).toEqual(idle.color);
      expect(hovered.shadow).toEqual(idle.shadow);
      expect(hovered.transform).toEqual("none");
      expect(await control.boundingBox()).toEqual(bounds);
    }

    if (!canHover) {
      await page.mouse.move(0, 0);
      const idle = await surface(refresh);
      await refresh.tap();
      await expect
        .poll(() => refresh.evaluate((button) => button.matches(":active")))
        .toBe(false);
      expect(await surface(refresh)).toEqual(idle);
    }

    await page.keyboard.press("Tab");
    await refresh.focus();
    await expect(refresh).toHaveCSS("outline-style", "solid");
    await expect(refresh).toHaveCSS("outline-width", "2px");
    await refresh.hover();
    await expect(refresh).toHaveCSS("outline-style", "solid");
    await expect(refresh).toHaveCSS("outline-width", "2px");
    await page.screenshot({
      path: testInfo.outputPath(`shell-hover-focus-${theme}.png`),
      fullPage: true,
    });

    await page.goto(
      "/iframe.html?id=components-controls--form&viewMode=story&globals=a11y.manual:!true",
    );
    const save = page.getByRole("button", { name: "Save", exact: true });
    const reconnect = page.getByRole("button", {
      name: "Reconnect",
      exact: true,
    });
    for (const control of [save, reconnect]) {
      await page.mouse.move(0, 0);
      const idle = await surface(control);
      await control.hover();
      expect(await surface(control)).toEqual(idle);
      await expect(control).toBeDisabled();
    }
    await page
      .getByRole("combobox", { name: "Mailbox", exact: true })
      .selectOption("example");
    await page.mouse.move(0, 0);
    const idle = await surface(save);
    await save.hover();
    const hovered = await surface(save);
    if (canHover) expect(hovered.image).not.toEqual(idle.image);
    else expect(hovered).toEqual(idle);
    expect(hovered.color).toEqual(idle.color);
    expect(hovered.shadow).toEqual(idle.shadow);
    expect(hovered.transform).toEqual("none");
    await page.screenshot({
      path: testInfo.outputPath(`form-hover-${theme}.png`),
      fullPage: true,
    });
  });
}

/** @param {import('@playwright/test').Locator} control */
async function surface(control) {
  return control.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      background: style.backgroundColor,
      image: style.backgroundImage,
      color: style.color,
      shadow: style.boxShadow,
      transform: style.transform,
    };
  });
}

test("form controls stay readable on touch screens and provide press feedback", async ({
  page,
}, testInfo) => {
  await page.goto(
    "/iframe.html?id=components-controls--form&viewMode=story&globals=a11y.manual:!true",
  );
  const select = page.getByRole("combobox", { name: "Mailbox", exact: true });
  const touch = await page.evaluate(
    () => matchMedia("(pointer: coarse)").matches,
  );
  if (touch) {
    expect(
      await select.evaluate((field) =>
        parseFloat(getComputedStyle(field).fontSize),
      ),
    ).toBeGreaterThanOrEqual(16);
  }
  await select.selectOption("example");
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.scrollIntoViewIfNeeded();
  const normalBackground = await save.evaluate(
    (button) => getComputedStyle(button).backgroundImage,
  );
  const box = await save.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move((box?.x ?? 0) + 10, (box?.y ?? 0) + 10);
  await page.mouse.down();
  expect(
    await save.evaluate((button) => getComputedStyle(button).backgroundImage),
  ).not.toEqual(normalBackground);
  await page.mouse.up();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("form.png"),
    fullPage: true,
  });
});

test("landscape dialog keeps its heading and actions reachable", async ({
  page,
}, testInfo) => {
  await page.goto(
    "/iframe.html?id=components-controls--long-form&viewMode=story&globals=a11y.manual:!true",
  );
  const open = page.getByRole("button", {
    name: "Edit connection",
    exact: true,
  });
  await open.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", {
    name: "Edit connection",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading")).toBeInViewport({ ratio: 1 });
  await expect(
    dialog.getByRole("button", { name: "Save connection", exact: true }),
  ).toBeInViewport({ ratio: 1 });
  const lastField = dialog.getByLabel("Example field 12", { exact: true });
  await lastField.scrollIntoViewIfNeeded();
  await lastField.fill("Fictional edited value");
  await expect(lastField).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByRole("heading")).toBeInViewport({ ratio: 1 });
  await expect(
    dialog.getByRole("button", { name: "Cancel", exact: true }),
  ).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath("dialog.png") });
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
});

test("larger text can reflow without hiding navigation or actions", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=app-shell--long-name&viewMode=story&globals=a11y.manual:!true",
  );
  await page.addStyleTag({
    content:
      ":root { font-size: 200%; } .wordmark, button, .view-switch a { font-size: 1rem; }",
  });
  for (const name of ["Mail", "All mail", "Settings"]) {
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
  await expect(
    page.getByRole("button", { name: "Refresh", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
