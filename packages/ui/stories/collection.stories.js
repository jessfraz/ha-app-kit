import {
  adaptDisclosure,
  createFilterToolbar,
  createViewMenu,
  createSearchToggle,
  mountNavigation,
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
      <div class="statistics kit-inline-metrics"></div>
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

/** @type {import('@storybook/html-vite').StoryObj} */
export const SearchFilters = {
  render() {
    const main = document.createElement("main");
    const title = document.createElement("h1");
    title.textContent = "Search mail";
    const form = document.createElement("form");
    form.className = "kit-filter-toolbar";
    form.setAttribute("role", "search");
    form.innerHTML = `
      <div class="kit-filter-search">
        <label>Sender or summary<input type="search" value="Example sender"></label>
        <button type="submit" class="quiet">Search</button>
      </div>
      <button type="button" class="quiet">Clear filters</button>
      <details><summary>Filters</summary><label><input type="checkbox"> Unread only</label></details>`;
    const search = form.querySelector('input[type="search"]');
    const unread = form.querySelector('input[type="checkbox"]');
    const clear = form.querySelector('button[type="button"]');
    const details = form.querySelector("details");
    if (
      !(search instanceof HTMLInputElement) ||
      !(unread instanceof HTMLInputElement) ||
      !(clear instanceof HTMLButtonElement) ||
      !details
    )
      throw new Error("Invalid search filter example.");
    let query = search.value;
    const toolbar = createFilterToolbar(details, {
      clear,
      onClear() {
        form.reset();
        search.value = "";
        query = "";
        update();
        search.focus();
      },
      onRemove(id) {
        if (id === "query") {
          if (search.value.trim() === query) search.value = "";
          query = "";
        } else if (id === "unread") unread.checked = false;
        update();
      },
    });
    const update = () => {
      const filters = [];
      if (query) filters.push({ id: "query", label: `Search: ${query}` });
      if (unread.checked) filters.push({ id: "unread", label: "Unread only" });
      toolbar.update(filters);
    };
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      query = search.value.trim();
      update();
    });
    unread.addEventListener("change", update);
    update();
    main.append(title, form);
    return main;
  },
};

/** @type {import('@storybook/html-vite').StoryObj} */
export const BillLedger = {
  render() {
    const main = document.createElement("main");
    main.innerHTML = `
      <h1>Bills</h1>
      <section class="kit-overview" aria-labelledby="outstanding-bill">
        <div class="kit-lead">
          <p class="eyebrow">Fieldwater Electric</p>
          <h2 id="outstanding-bill" class="kit-reading">$84.20</h2>
          <p>Due April 21</p>
        </div>
        <details class="kit-disclosure">
          <summary>Statement details</summary>
          <dl class="kit-detail-list">
            <dt>Electricity service</dt><dd>$66.00</dd>
            <dt>Delivery and fees</dt><dd>$18.20</dd>
          </dl>
        </details>
      </section>
      <section aria-label="Previous statements">
        <h2 class="kit-group-heading">Previous statements</h2>
        <ul class="kit-ledger">
          <li class="kit-ledger-row">
            <span>March statement</span>
            <span class="kit-ledger-value">$79.65</span>
          </li>
          <li class="kit-ledger-row">
            <span>February statement</span>
            <span class="kit-ledger-value">$91.20</span>
          </li>
        </ul>
      </section>`;
    const details = main.querySelector("details");
    if (details) adaptDisclosure(details);
    return main;
  },
};

/** @param {number} primary */
function collectionBar(primary) {
  const page = document.createElement("main");
  page.innerHTML = `<div class="app-header kit-view-bar">
      <nav class="kit-view-controls"></nav><div class="header-actions"></div>
    </div>
    <section id="find" role="search"><label>Filter equipment<input type="search"></label></section>
    <h1>Equipment</h1><p role="status"></p>`;
  const nav = page.querySelector("nav");
  const heading = page.querySelector("h1");
  const status = page.querySelector("[role=status]");
  const actions = page.querySelector(".header-actions");
  const panel = page.querySelector("#find");
  const field = page.querySelector("input");
  if (
    !heading ||
    !nav ||
    !status ||
    !actions ||
    !(panel instanceof HTMLElement) ||
    !field
  )
    throw new Error("Invalid example.");
  if (!primary) heading.className = "kit-visually-hidden";
  const refresh = document.createElement("button");
  refresh.textContent = "Refresh";
  refresh.addEventListener("click", () => (status.textContent = "Up to date"));
  const navigation = mountNavigation(nav, {
    label: "Workshop views",
    items: ["Equipment", "Tasks", "History", "Settings"].map((label) => ({
      id: label,
      label,
      href: "#" + label,
    })),
    active: "Equipment",
    onNavigate(id, event) {
      event.preventDefault();
      navigation.setActive(id);
      heading.textContent = id;
    },
  });
  createViewMenu(nav, { primary, actions: [refresh] });
  const search = createSearchToggle(panel, field, "Search equipment");
  actions.append(search.button);
  field.addEventListener("input", () =>
    search.setActive(Boolean(field.value.trim())),
  );
  return page;
}

/** @type {import('@storybook/html-vite').StoryObj} */
export const TitleMenu = { render: () => collectionBar(0) };

/** @type {import('@storybook/html-vite').StoryObj} */
export const PrimaryViews = { render: () => collectionBar(2) };
