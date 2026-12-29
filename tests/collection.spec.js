import { expect, test } from "@playwright/test";

test("counted filters keep selection, and clearing secondary filters returns focus", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=components-collections--equipment&viewMode=story",
  );
  const overdue = page.getByRole("button", { name: "0 Overdue" });
  await overdue.click();
  await expect(overdue).toHaveAttribute("aria-pressed", "true");
  await expect(overdue).toBeFocused();
  if (!(await page.getByLabel("Location").isVisible()))
    await page.getByText("Filters", { exact: true }).click();
  await page.getByLabel("Location").selectOption({ label: "Workshop" });
  await expect(page.locator("summary")).toHaveText("Filters (1)");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(
    page.getByRole("button", { name: "Clear filters" }),
  ).toBeHidden();
  await expect(page.locator("summary")).toBeFocused();
  await expect(page.getByLabel("Location")).toHaveValue("All locations");
});

test("active search filters preserve room for the query and align the actions", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=components-collections--search-filters&viewMode=story",
  );
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Search mail",
  );
  const field = main.getByRole("search").getByRole("searchbox");
  const search = page.getByRole("button", { name: "Search", exact: true });
  const clear = page.getByRole("button", {
    name: "Clear filters",
    exact: true,
  });
  await expect(clear).toBeVisible();
  for (const width of [320, 390, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    const [input, submit, reset] = await Promise.all([
      field.boundingBox(),
      search.boundingBox(),
      clear.boundingBox(),
    ]);
    if (!input || !submit || !reset)
      throw new Error("Search controls must be visible");
    expect(
      Math.abs(submit.y + submit.height - reset.y - reset.height),
      `action alignment at ${width}px`,
    ).toBeLessThanOrEqual(1);
    expect(
      input.width,
      `space to read a sender at ${width}px`,
    ).toBeGreaterThanOrEqual(180);
    expect(reset.x + reset.width).toBeLessThanOrEqual(width);
  }
  await clear.focus();
  await page.keyboard.press("Enter");
  await expect(field).toHaveValue("");
  await expect(field).toBeFocused();
});

test("equipment picker disambiguates equal names and supports selection and Escape with the keyboard", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=components-collections--equipment&viewMode=story",
  );
  const input = page.getByRole("combobox", { name: "Link equipment" });
  await input.fill("doorbell");
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(2);
  await input.press("ArrowDown");
  await input.press("ArrowDown");
  await expect(
    page.getByRole("option", { name: "Doorbell Workshop" }),
  ).toHaveAttribute("aria-selected", "true");
  await input.press("Enter");
  await expect(page.getByText("Linked Doorbell · Workshop")).toBeVisible();
  await expect(input).toBeFocused();
  await input.fill("missing");
  await expect(page.getByText("No matches.")).toBeVisible();
  await input.press("Escape");
  await expect(page.getByText("No matches.")).toHaveCount(0);
  await expect(input).toHaveAttribute("aria-expanded", "false");
});

test("queue filters take keyboard focus and passive totals stay inline", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=components-collections--equipment&viewMode=story",
  );
  const overdue = page.getByRole("button", { name: "0 Overdue" });
  const label = page.getByText("Completions recorded", { exact: true });
  const value = page.getByText("9", { exact: true });
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(label).toBeVisible();
    const number = await value.boundingBox();
    const caption = await label.boundingBox();
    if (!number || !caption) throw new Error("Missing completion count");
    expect(number.x + number.width).toBeLessThanOrEqual(caption.x);
    expect(caption.y).toBeLessThan(number.y + number.height);
    await overdue.focus();
    await overdue.press("Space");
    await expect(overdue).toHaveAttribute("aria-pressed", "true");
    await overdue.press("Tab");
    await expect(page.getByText("Filters", { exact: true })).toBeFocused();
  }
});

test("narrow navigation keeps enlarged tabs on one reachable row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/iframe.html?id=app-shell--long-name&viewMode=story");
  const nav = page.getByRole("navigation", { name: "Mail views" });
  await nav.evaluate((el) => (el.style.fontSize = "24px"));
  await page.addStyleTag({ content: ".view-switch a { font-size: inherit; }" });
  const first = nav.getByRole("link", { name: "Mail", exact: true });
  const last = nav.getByRole("link", { name: "Settings" });
  await first.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(last).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(last).toHaveAttribute("aria-current", "page");
  const start = await first.boundingBox(),
    end = await last.boundingBox(),
    strip = await nav.boundingBox();
  expect(start?.y).toBe(end?.y);
  if (!end || !strip) throw new Error("Navigation should be visible");
  expect(end.x + end.width).toBeLessThanOrEqual(strip.x + strip.width + 1);
});

test("four mailbox counts fit within two phone rows", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    "/iframe.html?id=components-collections--mail-summary&viewMode=story",
  );
  const metrics = page
    .getByRole("region", { name: "Mailbox summary" })
    .locator(".kit-metric");
  await expect(metrics).toHaveCount(4);
  const rows = await metrics.evaluateAll(
    (items) =>
      new Set(items.map((item) => item.getBoundingClientRect().top)).size,
  );
  expect(rows).toBeLessThanOrEqual(2);
});

test("the selected metric border stays visible against its panel", async ({
  page,
}) => {
  await page.goto(
    "/iframe.html?id=components-collections--equipment&viewMode=story",
  );
  const panel = page.getByRole("group", { name: "Task status" });
  /** @type {("light" | "dark")[]} */
  const schemes = ["light", "dark"];
  for (const colorScheme of schemes) {
    await page.emulateMedia({ colorScheme });
    for (const name of ["2 Active", "0 Overdue"]) {
      const button = panel.getByRole("button", { name });
      await button.click();
      const contrast = await button.evaluate((el) => {
        const group = el.parentElement;
        if (!group) throw new Error("Missing filter group");
        /** @param {string} color */
        function luminance(color) {
          const rgb = color.match(/[\d.]+/g);
          if (!rgb || rgb.length !== 3)
            throw new Error("Expected an opaque RGB color");
          const channels = rgb.map(Number).map((channel) => {
            const srgb = channel / 255;
            return srgb <= 0.04045
              ? srgb / 12.92
              : ((srgb + 0.055) / 1.055) ** 2.4;
          });
          return (
            0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
          );
        }
        const border = luminance(getComputedStyle(el).borderTopColor);
        const surface = luminance(getComputedStyle(group).backgroundColor);
        return (
          (Math.max(border, surface) + 0.05) /
          (Math.min(border, surface) + 0.05)
        );
      });
      expect(contrast).toBeGreaterThanOrEqual(3);
    }
  }
});

test("resizing the tab strip reveals the route and preserves manual scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(
    "/iframe.html?id=app-shell--long-name&viewMode=story&demo_view=settings",
  );
  const nav = page.getByRole("navigation", { name: "Mail views" });
  const current = nav.getByRole("link", { name: "Settings" });
  const refresh = page.getByRole("button", { name: "Refresh" });
  await expect(current).toHaveAttribute("aria-current", "page");
  await page.addStyleTag({
    content:
      ".view-switch a { min-width: 132px; } html { overflow-anchor: none; } body { min-height: 200vh; }",
  });
  await refresh.focus();
  await page.evaluate(() => scrollTo(0, 80));
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 568 });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    expect(
      await current.evaluate((el) => {
        const link = el.getBoundingClientRect();
        const strip = el.closest("nav")?.getBoundingClientRect();
        return Boolean(
          strip && link.left >= strip.left - 1 && link.right <= strip.right + 1,
        );
      }),
    ).toBe(true);
    await expect(refresh).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(80);
    // Inspecting other tabs must not pull the route back into view.
    await nav.evaluate((el) => el.scrollTo({ left: 0, behavior: "instant" }));
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    expect(await nav.evaluate((el) => el.scrollLeft)).toBe(0);
  }
});

test("each active filter remains readable and removable with the disclosure closed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(
    "/iframe.html?id=components-collections--search-filters&viewMode=story",
  );
  const query = "Example".repeat(18);
  const field = page.getByRole("searchbox");
  await field.fill(query);
  await field.press("Enter");
  const summary = page.locator("summary");
  await summary.click();
  await page.getByLabel("Unread only").check();
  await summary.click();

  const filters = page.getByRole("group", { name: "Active filters" });
  const sender = filters.getByRole("button", {
    name: `Remove Search: ${query}`,
  });
  const unread = filters.getByRole("button", { name: "Remove Unread only" });
  await expect(sender).toBeInViewport({ ratio: 1 });
  expect(
    await sender.evaluate((button) => button.scrollWidth <= button.clientWidth),
  ).toBe(true);
  await sender.focus();
  await page.keyboard.press("Enter");
  await expect(field).toHaveValue("");
  await expect(summary).toHaveText("Filters (1)");
  await expect(unread).toBeFocused();
  await page.keyboard.press("Space");
  await expect(filters).toBeHidden();
  await expect(summary).toHaveText("Filters");
  await expect(summary).toBeFocused();
});

for (const [story, label, changed] of [
  ["title-menu", "Equipment, change view", "History, change view"],
  ["primary-views", "More views", "More views, History"],
]) {
  test(`${story} keeps real links, keyboard focus and search drafts`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(
      `/iframe.html?id=components-collections--${story}&viewMode=story`,
    );
    const nav = page.getByRole("navigation");
    const menu = nav.locator("summary");
    await expect(menu).toHaveAccessibleName(label);
    await menu.focus();
    await page.keyboard.press("Enter");
    const history = nav.getByRole("link", { name: "History" });
    await expect(history).toHaveAttribute("href", /#History$/);
    await expect(history).toBeInViewport({ ratio: 1 });
    await history.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading")).toHaveText("History");
    await expect(history).toBeHidden();
    await expect(menu).toBeFocused();
    await expect(menu).toHaveAccessibleName(changed);
    await page.keyboard.press("Space");
    await history.focus();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await expect(history).toBeHidden();
    await menu.click();
    await nav.getByRole("button", { name: "Refresh" }).click();
    await expect(page.getByRole("status")).toHaveText("Up to date");
    await expect(history).toBeHidden();
    const search = page.getByRole("button", { name: /Search equipment/ });
    await search.click();
    const field = page.getByRole("searchbox");
    await expect(field).toBeFocused();
    await field.fill("Lamp");
    await field.press("Escape");
    await expect(search).toBeFocused();
    await expect(search).toHaveAccessibleName(/filters active/);
    await expect(search).toHaveAttribute("aria-expanded", "false");
    await search.click();
    await expect(field).toHaveValue("Lamp");
  });
}
