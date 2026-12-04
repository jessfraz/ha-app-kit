import {
  createFilterToolbar,
  createMetricGroup,
  createSearchPicker,
  createStatusFilterGroup,
} from "../src/index.js";

/** @type {import('@storybook/html-vite').Meta} */
const meta = { title: "Components/Collections", tags: ["autodocs"] };
export default meta;

/** @type {import('@storybook/html-vite').StoryObj} */
export const Equipment = {
  render() {
    const page = document.createElement("main");
    page.innerHTML = `<h1>Equipment</h1>
      <div class="counts kit-summary-panel"></div>
      <div class="statistics"></div>
      <form class="kit-filter-toolbar"><details><summary>Filters</summary><div class="kit-filter-fields"><label>Location <select><option>All locations</option><option>Workshop</option></select></label></div></details><button type="button" class="quiet" hidden>Clear filters</button></form>
      <section class="picker"><label>Link equipment<input type="search"></label><div id="equipment-options" data-picker-results></div><p data-picker-status></p></section>
      <p class="selection" role="status"></p>`;
    const counts = page.querySelector(".counts");
    const statistics = page.querySelector(".statistics");
    const details = page.querySelector("details");
    const select = page.querySelector("select");
    const clear = page.querySelector("button");
    const picker = page.querySelector(".picker");
    const selection = page.querySelector(".selection");
    if (
      !(counts instanceof HTMLElement) ||
      !(statistics instanceof HTMLElement) ||
      !details ||
      !clear ||
      !select ||
      !(picker instanceof HTMLElement) ||
      !selection
    )
      throw new Error("Invalid collection example.");
    /** @type {import("../src/index.js").StatusFilter[]} */
    const filters = [
      { id: "active", label: "Active", count: 2, tone: "info" },
      { id: "overdue", label: "Overdue", count: 0, tone: "danger" },
    ];
    const group = createStatusFilterGroup(counts, {
      label: "Task status",
      presentation: "metrics",
      onSelect(id) {
        group.update(filters, id);
      },
    });
    group.update(filters, "active");
    const metrics = createMetricGroup(statistics);
    metrics.update([{ id: "events", label: "Completions recorded", value: 9 }]);
    const toolbar = createFilterToolbar(details, {
      clear,
      onClear() {
        select.selectedIndex = 0;
        toolbar.update(0);
      },
    });
    select.addEventListener("change", () =>
      toolbar.update(select.selectedIndex ? 1 : 0),
    );
    const equipment = [
      { id: "north", label: "Doorbell", description: "Studio" },
      { id: "south", label: "Doorbell", description: "Workshop" },
    ];
    createSearchPicker(picker, {
      label: "Matching equipment",
      search: (query) =>
        equipment.filter((item) =>
          [item.label, item.description].some((s) =>
            s.toLowerCase().includes(query.toLowerCase()),
          ),
        ),
      onSelect(item) {
        selection.textContent =
          "Linked " + item.label + " · " + item.description;
      },
    });
    return page;
  },
};

/** @type {import('@storybook/html-vite').StoryObj} */
export const MailSummary = {
  render() {
    const main = document.createElement("main");
    const title = document.createElement("h1");
    title.textContent = "Mailbox";
    const summary = document.createElement("section");
    summary.setAttribute("aria-label", "Mailbox summary");
    summary.className = "kit-inline-metrics";
    createMetricGroup(summary).update([
      { id: "mail", label: "Mail items", value: 12 },
      { id: "unread", label: "Unread", value: 3 },
      { id: "ready", label: "Scans ready", value: 2 },
      { id: "processing", label: "Scanning", value: 0 },
    ]);
    main.append(title, summary);
    return main;
  },
};
