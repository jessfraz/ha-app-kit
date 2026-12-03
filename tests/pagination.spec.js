import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("visible pages follow fresh cursors and discard a response after cancellation", async ({
  page,
}) => {
  const origin = "http://127.0.0.1:6011";
  const source = await readFile(
    new URL("../packages/ui/src/index.js", import.meta.url),
    "utf8",
  );
  await page.route(origin + "/kit.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: source }),
  );
  await page.route(origin + "/", (route) =>
    route.fulfill({ contentType: "text/html", body: "<main></main>" }),
  );
  await page.goto(origin + "/");
  const observation = await page.evaluate(async (url) => {
    /** @type {typeof import("../packages/ui/src/index.js")} */
    const { readVisiblePages } = await import(url);
    const first = { items: ["one"], next_page: "next" };
    const owner = new AbortController();
    const visible = await readVisiblePages(
      first,
      3,
      owner.signal,
      async (cursor) => ({
        items: [cursor],
        next_page: null,
      }),
    );

    const release = new AbortController();
    const delayed = new Promise((resolve) =>
      release.signal.addEventListener("abort", resolve, { once: true }),
    );
    /** @type {string[]} */
    const cursors = [];
    const refreshing = readVisiblePages(
      first,
      3,
      owner.signal,
      async (cursor) => {
        cursors.push(cursor);
        await delayed;
        return { items: ["obsolete"], next_page: "obsolete-cursor" };
      },
    );
    owner.abort();
    release.abort();
    const outcome = await refreshing.then(
      () => "published",
      (error) => {
        if (!(error instanceof DOMException)) throw error;
        return error.name;
      },
    );
    return { visible, first, cursors, outcome };
  }, origin + "/kit.js");
  expect(observation).toEqual({
    visible: { items: ["one", "next"], nextPage: null, pageCount: 2 },
    first: { items: ["one"], next_page: "next" },
    cursors: ["next"],
    outcome: "AbortError",
  });
});
