import { test, expect } from "@playwright/test";

test("slow artwork holds its place, decodes before paint, and closes on a backdrop press", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=components-media--preview&viewMode=story");
  let release = () => {};
  const hold = new Promise((resolve) => {
    release = () => resolve(undefined);
  });
  await page.route(/icon[^/]*\.png/, async (route) => {
    await hold;
    await route.continue();
  });
  const open = page.getByRole("button", { name: "Open preview" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Parcel image" });
  const frame = dialog.locator("[data-image-state]");
  await expect(frame.locator(".kit-image-spinner")).toBeVisible();
  await expect(dialog.locator("img")).toHaveCount(0);
  const dimensions = await frame.boundingBox();
  release();
  await expect(dialog.getByRole("img", { name: "Parcel" })).toBeVisible();
  expect(await frame.boundingBox()).toEqual(dimensions);
  const box = await dialog.boundingBox();
  if (!box) throw new Error("Dialog is missing");
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await page.mouse.click(1, 1);
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test("an unavailable preview can be reopened and read after it recovers", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=components-media--preview&viewMode=story");
  const pattern = /icon[^/]*\.png/;
  await page.route(pattern, (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  const open = page.getByRole("button", { name: "Open preview" });
  await open.click();
  await expect(page.getByText("Image unavailable")).toBeVisible();
  await expect(page.getByRole("dialog").locator("img")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.unroute(pattern);
  await open.click();
  await expect(page.getByRole("img", { name: "Parcel" })).toBeVisible();
});

test("reordering a gallery retains the decoded image and its place in the page", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=components-media--gallery&viewMode=story");
  const image = page.getByRole("img", { name: "First parcel" });
  await expect(image).toBeVisible();
  const original = await image.elementHandle();
  try {
    await page
      .getByRole("button", { name: "Move first parcel to end" })
      .click();
    await expect(page.locator("section > :last-child img")).toHaveAttribute(
      "alt",
      "First parcel",
    );
    expect(await original?.evaluate((node) => node.isConnected)).toBe(true);
    await expect(page.getByText("No parcel photo")).toBeVisible();
  } finally {
    await original?.dispose();
  }
});

test("the complete parcel preview fits a short landscape viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/iframe.html?id=components-media--preview&viewMode=story");
  await page.getByRole("button", { name: "Open preview" }).click();
  const dialog = page.getByRole("dialog", { name: "Parcel image" });
  await expect(dialog.getByRole("img", { name: "Parcel" })).toBeVisible();
  const body = dialog.locator(".dialog-body");
  expect(
    await body.evaluate((el) => el.scrollHeight - el.clientHeight),
  ).toBeLessThanOrEqual(1);
});
