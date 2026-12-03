import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("a scan can retry, share one download, and release its document on close", async ({
  page,
}) => {
  const source = await readFile(
    new URL("../packages/ui/src/index.js", import.meta.url),
    "utf8",
  );
  const origin = "http://127.0.0.1:6011";
  await page.route(origin + "/kit.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: source }),
  );
  let reads = 0;
  await page.route(origin + "/original", (route) =>
    route.fulfill({
      contentType: "application/pdf",
      body: ++reads === 1 ? "invalid" : "%PDF-1.4\nFictional scan\n%%EOF",
    }),
  );
  await page.route(origin + "/", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `
    <button id="view">View original</button><button id="close">Close</button><p role="status"></p>
    <script type="module">
      import {createPdfDocument} from "/kit.js";
      const owner = new AbortController();
      const pdf = createPdfDocument(owner.signal, async signal => (await fetch('/original', {signal})).blob());
      document.querySelector('#view').onclick = async () => {
        try {
          const [url, other] = await Promise.all([pdf.url(), pdf.url()]);
          if (url !== other) throw new Error('The viewer and download did not share a URL');
          const link = document.createElement('a'); link.href = url; link.textContent = "Download PDF";
          link.download = 'scan.pdf'; document.body.append(link);
          const frame = pdf.frame(document, 'Original scan');
          if (frame) document.body.append(frame);
          document.querySelector('[role=status]').textContent = 'Ready';
        } catch (error) {document.querySelector('[role=status]').textContent = error.message;}
      };
      document.querySelector('#close').onclick = () => {
        owner.abort(); document.querySelector('iframe')?.remove(); document.querySelector('a')?.remove();
      };
    </script>`,
    }),
  );
  await page.goto(origin + "/");
  const open = page.getByRole("button", { name: "View original" });
  await open.click();
  await expect(page.getByRole("status")).toContainText("not a readable PDF");
  await open.click();
  const link = page.getByRole("link", { name: "Download PDF" });
  await expect(link).toBeVisible();
  expect(reads).toBe(2);
  const blobUrl = await link.getAttribute("href");
  if (!blobUrl) throw new Error("Missing original");
  expect(
    await page.evaluate(async (url) => (await fetch(url)).text(), blobUrl),
  ).toContain("%PDF-1.4");
  await expect(page.locator('iframe[title="Original scan"]')).toHaveCount(
    (await page.evaluate(() => navigator.pdfViewerEnabled)) ? 1 : 0,
  );
  await page.getByRole("button", { name: "Close" }).click();
  expect(
    await page.evaluate(
      (url) =>
        fetch(url).then(
          () => true,
          () => false,
        ),
      blobUrl,
    ),
  ).toBe(false);
});
