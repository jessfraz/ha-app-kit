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
