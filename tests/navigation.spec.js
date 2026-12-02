import { test } from "@playwright/test";
import {
  verifyAppNavigation,
  verifyReviewNavigation,
  verifyUnrelatedParentNavigation,
} from "./navigation.fixture.js";

for (const embedded of [false, true]) {
  test(`restores settings and detail routes in ${embedded ? "a Home Assistant panel" : "a standalone app"}`, async ({
    page,
  }) => {
    await verifyAppNavigation(
      page,
      embedded ? "/app/fictional_maintenance" : null,
    );
  });
}

test("restores the legacy Packages Home Assistant panel", async ({ page }) => {
  await verifyAppNavigation(page, "/packages", "/packages");
});

test("restores settings and details through a dedicated app sidebar link", async ({
  page,
}) => {
  await verifyAppNavigation(page, "/0123abcd_fictional_maintenance");
});

test("keeps app history local when the parent route does not match", async ({
  page,
}) => {
  await verifyUnrelatedParentNavigation(page);
});

test("opens a linked review in the current Home Assistant document", async ({
  page,
}) => {
  await verifyReviewNavigation(page);
});
