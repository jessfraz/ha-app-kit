# HA App Kit

Shared libraries for Home Assistant apps: the common web UI and native companion
repair helpers. The UI supplies the app shell, navigation, controls, status
messages, and themes. App data, provider clients, and database migrations stay
in their owning apps.

## Develop

```sh
nix develop
pnpm install --frozen-lockfile
pnpm exec playwright install chromium webkit
pnpm storybook
```

Storybook runs the same components shipped in the apps. Run `pnpm check` for
type checks, browser tests, and the production Storybook build.

## Use

`packages/ui` is both a JavaScript package and a small Rust crate. Rust apps
embed its assets at build time, so installed apps need neither Node nor a CDN.
Consumers pin a toolkit release and keep their own release schedule.

Serve `ha_app_ui::SCRIPT` as `app-kit.js` and `ha_app_ui::STYLESHEET` as
`app-kit.css` through the app's existing web listener and ingress checks. Use
`mountAppShell`, `mountNavigation`, and `setNotice` for the common landmarks.
Branding, view routes, actions, and application data stay local.

`createAppNavigation` coordinates standalone history and Home Assistant app
panel routing, including dedicated sidebar links. Supply `parse`, `format`, and
`fallback` for the app's own public routes, and a `render` callback that
restores the view without writing data. Use `url(route)` for anchor destinations
and `isPlainNavigationClick` before handling a click in the current tab. Use
`backTo` to dismiss a routed dialog while preserving Back and Forward. Apps can
supply legacy URL readers for existing links. Route values should contain view
names and opaque record IDs. Keep searches, credentials, and drafts out of URLs
and history state.

For a cross-app review, use `homeAssistantReviewHost()` to resolve the target
with `panelUrl(slug, path)`. Give the anchor that URL and call `navigate` on a
plain click. The host can also fetch same-origin Home Assistant API resources
through the signed-in frontend. Standalone apps can provide a fallback link.

The shell returns its version and status nodes; it does not assign global IDs.
For an embedded app, pass the existing navigation or page heading as `viewBar`.
Its parent should be the signed-in view in `main`: the header moves there, so
its actions follow that view's visibility. Set `refresh` to the existing text
button in `actions` to use an icon with the same accessible name. The standalone
page keeps its normal header.

`setStatus(text, kind)` distinguishes healthy, stale, and failed observations.
Notices use a persistent polite live region. Blocking errors belong in a
separate app-owned alert. Icon URLs are relative or HTTP(S); app-owned inline
SVG belongs in `brand`.

Use `createImageLoader().frame({source, alt})` in lists that replace individual
cards. The returned element follows the card's DOM lifetime. Give it a stable
aspect ratio. A source may be an HTTP(S) URL or an app-owned loader accepting an
AbortSignal and returning a Blob. Use `loader.mount(frame, options)` for
existing frames, then call its disposer or `loader.reset()` when leaving the
view. Reset clears all frames owned by that loader, including visible frames.
Give overlapping views separate loaders. Use `eager` for the main detail image
and `present` for app-specific crops.

`dismissOnBackdrop(dialog, close)` forwards a complete primary backdrop press to
the app's existing close action. `setButtonBusy(button, busy, unavailable)`
marks a pending action while respecting the app's other availability checks.

Long native dialogs can use `dialog-panel`, with a form containing
`dialog-heading`, `dialog-body`, and `dialog-footer`. Only the body scrolls; an
`actions` group in the footer wraps its buttons on narrow screens. The app still
owns content spacing, submission, dismissal, focus, and pending work.

UI changes follow
[Apple’s Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/),
with aligned content gutters, a 4px spacing scale, 44px control targets, and
rounded rectangular controls. Use `--page-gutter`, `--space-1` through
`--space-8`, `--control-radius`, and `--surface-radius` in app styles. Native
checkboxes, radio buttons, and status indicators retain their familiar shapes.
Validate phone, tablet, and desktop layouts in both orientations, light and dark
themes, and keyboard navigation.

Let the content choose the layout. `kit-gallery` and `kit-preview` leave room
for images and captions. Set the preview's aspect ratio per medium.
`kit-reading` highlights a single verified value; `kit-group-heading` introduces
a set of related records without another boxed panel.

### Adaptive panels

Size the layout to the space inside the app, not the device name, hinge angle,
or outer window. The Kit switches near 36em of panel width, with 12px on each
side to keep scrollbars from triggering repeated layout changes. A Duo cover, an
expanded screen, a narrow ingress iframe and larger text share one rule. Both
panes stay mounted; resizing never selects a record or changes the route.

- For a reading with a breakdown, put a `.kit-lead` and a sibling
  `<details class="kit-disclosure">` inside `.kit-overview`. Include a
  `<summary>` and call `adaptDisclosure(details)` once. Compact starts with the
  markup's open state; wide starts expanded beside the reading. Users can
  override each layout independently. `createFilterToolbar` already adapts its
  disclosure, with no new call required.
- For a list and a selected record, put two labelled sections, list first, in
  their own parent. Start with the detail hidden. Mount
  `const panes = createSplitView(list, detail)` once. After rendering a record,
  call `panes.showDetail(rowButton)`; on Back call `panes.showList()` to restore
  focus. A narrow layout keeps the focused pane, or the selected detail when
  neither pane has focus. A wide layout shows both when a record is selected.
  Keep navigation, unsaved edits and side effects in the app.

See **Overview → Electricity**, **Overview → Equipment** and **Collections →
Bill Ledger** in Storybook. Use a native modal dialog for blocking tasks.

### Navigation and collections

Call `createViewMenu(nav)` after mounting the navigation for a collection with
many destinations. It uses the current link's text (or `data-title`) as its
title. Pass `{ primary: 3, actions: [refresh] }` to keep three links in the bar
and put the other links and actions behind More. Keep a visible heading for
secondary pages. The menu moves real controls, so links, shortcuts and
capability checks still belong to the app. For a short set of peer views use the
plain underlined navigation instead.

`setButtonIcon(button, name, label)` changes a text action to a named icon.
`createSearchToggle(panel, field, label)` returns a disclosure button plus
`setOpen` and `setActive`. Put the button in the toolbar; use `setActive` to
flag applied criteria. Escape closes the panel and preserves the query. Keep
search visible on pages where searching is the main task.

Use `kit-lead` with `kit-lead-title` for a real record that merits attention in
the current view. Use `kit-ledger` and `kit-ledger-row` to group comparable
records with dividers and tabular numbers. Give a trailing amount
`kit-ledger-value` to align it beside its label on phones and desktops. Rows can
retain their existing links, headings, and layout. Display headings use
`--font-display`, controls and dense record labels use `--font-ui`, and
identifiers use `--font-mono`. The Bill Ledger story shows both patterns
together.

Other shared Rust, Python, Nix, and workflow code belongs here when existing
apps demonstrate a common contract. There is no shared application database or
universal domain model.

[`packages/ha`](packages/ha/README.md) supplies the version-repair flow and a
build-time bundler for each companion's private helper package. It uses native
HA backups and update entities, with matching release readbacks before restart.

Use `createStatusFilterGroup(container, { label, onSelect })` for filters with
counts. Pass ordered items and the selected ID to `update`. A null count means
the service has not reported one yet. The same semantic `data-tone` colors work
on `.kit-status-row` and `.kit-status-badge`. Render a passive label with
`createStatusBadge(label, tone)` using `neutral` (the default), `info`,
`warning`, `success`, `danger`, or `partial`. A semantic element such as
`<time>` can use the badge class and `data-tone` directly. Use `button.danger`
on the final destructive action.

Call `ha_app_ui::build_app_assets("web")` from the app's Cargo build script. It
expands `?v=__HA_APP_ASSET_ID__` in local asset URLs and
`?v=__HA_KIT_ASSET_ID__` in Kit URLs. Embed the results with
`ha_app_ui::web_asset!("app.js")`. The app fingerprint covers its embedded files
and their Kit dependency, including imports between JavaScript modules. Serve
these files through the existing authenticated listener. Use
`cache_control_for(env!("HA_APP_ASSET_ID"), query)` for app assets and
`asset_cache_control(query)` for the Kit script and stylesheet. HTML, app data,
and private media keep their own cache policies.
