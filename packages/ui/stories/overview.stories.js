import { adaptDisclosure, createSplitView } from "../src/index.js";
import "./overview.css";

/** @type {import("@storybook/html-vite").Meta} */
const meta = { title: "Components/Overview", tags: ["autodocs"] };
export default meta;

const weeks = [
  [12, 18, 13, 15, 9, 14, 16],
  [16, 20, 12, 14, 19, 16, 11],
];
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** @type {import("@storybook/html-vite").StoryObj} */
export const Electricity = {
  render() {
    const main = document.createElement("main");
    main.innerHTML = `
      <h1>Electricity</h1>
      <section class="kit-overview" aria-label="Weekly usage">
        <div class="kit-lead">
          <p class="eyebrow"></p>
          <h2 class="kit-reading"></h2>
          <p class="muted"></p>
        </div>
        <details class="kit-disclosure">
          <summary>Daily usage</summary>
          <label>Week
            <select>
              <option>April 13 to 19</option>
              <option>April 6 to 12</option>
            </select>
          </label>
          <ol class="story-usage" aria-label="Kilowatt-hours by day"></ol>
        </details>
      </section>`;
    const details = main.querySelector("details");
    const week = main.querySelector("select");
    const chart = main.querySelector("ol");
    const period = main.querySelector(".eyebrow");
    const total = main.querySelector("h2");
    const average = main.querySelector(".muted");
    if (!details || !week || !chart || !period || !total || !average)
      throw new Error("Missing usage panel.");

    const renderWeek = () => {
      const values = weeks[week.selectedIndex];
      const sum = values.reduce((a, b) => a + b);
      period.textContent = week.value;
      total.textContent = sum + " kWh";
      average.textContent = (sum / values.length).toFixed(1) + " kWh per day";
      chart.replaceChildren(
        ...values.map((value, index) => {
          const day = document.createElement("li");
          const bar = document.createElement("span");
          bar.style.height = (value / 20) * 100 + "%";
          day.append(String(value), bar, days[index]);
          return day;
        }),
      );
    };
    week.addEventListener("change", renderWeek);
    renderWeek();
    adaptDisclosure(details);
    return main;
  },
};

/** @type {import("@storybook/html-vite").StoryObj} */
export const Equipment = {
  render() {
    const main = document.createElement("main");
    main.innerHTML = `
      <h1>Equipment</h1>
      <div>
        <section aria-label="Equipment list">
          <label>Search equipment<input type="search" placeholder="Name"></label>
          <ul class="kit-ledger story-devices"></ul>
          <p class="muted" hidden>No equipment found.</p>
        </section>
        <section aria-labelledby="device-title" hidden>
          <button class="quiet" type="button">Back to equipment</button>
          <h2 id="device-title"></h2>
          <p class="muted"></p>
          <label>Service note<textarea rows="3"></textarea></label>
        </section>
      </div>`;
    const [list, detail] = main.querySelectorAll("section");
    const search = list.querySelector("input");
    const rows = list.querySelector("ul");
    const empty = list.querySelector("p");
    const back = detail.querySelector("button");
    const title = detail.querySelector("h2");
    const location = detail.querySelector("p");
    const note = detail.querySelector("textarea");
    if (!search || !rows || !empty || !back || !title || !location || !note)
      throw new Error("Missing equipment controls.");
    const panes = createSplitView(list, detail);
    const devices = [
      { name: "Air purifier", room: "Workshop", note: "Replace the filter." },
      { name: "Desk lamp", room: "Studio", note: "" },
      { name: "Label printer", room: "Workshop", note: "Order paper." },
    ];
    const buttons = devices.map((device) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "quiet";
      button.textContent = device.name;
      button.addEventListener("click", () => {
        for (const row of buttons) row.removeAttribute("aria-current");
        button.setAttribute("aria-current", "true");
        title.textContent = device.name;
        location.textContent = device.room;
        note.value = device.note;
        note.oninput = () => {
          device.note = note.value;
        };
        panes.showDetail(button);
      });
      item.append(button);
      rows.append(item);
      return button;
    });
    back.addEventListener("click", () => {
      for (const row of buttons) row.removeAttribute("aria-current");
      panes.showList();
    });
    search.addEventListener("input", () => {
      const query = search.value.toLowerCase();
      for (const item of rows.querySelectorAll("li")) {
        item.hidden = !item.textContent.toLowerCase().includes(query);
      }
      empty.hidden = Boolean(rows.querySelector("li:not([hidden])"));
    });
    return main;
  },
};
