import { test } from "@playwright/test";
import { verifyAppNavigation } from "./navigation.fixture.js";

for (const embedded of [false, true]) {
  test(`restores settings and detail routes in ${embedded ? "a Home Assistant panel" : "a standalone app"}`, async ({
    page,
  }) => {
    await verifyAppNavigation(page, embedded);
  });
}
