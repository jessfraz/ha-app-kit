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

test("a single dashboard metric uses the available phone width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(
    "/iframe.html?id=components-collections--equipment&viewMode=story",
  );
  const group = page.locator(".statistics");
  const tile = group.locator(".kit-metric");
  await expect(tile).toBeVisible();
  const bounds = await group.boundingBox();
  const card = await tile.boundingBox();
  expect(card?.width).toBe(bounds?.width);
});
