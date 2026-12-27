# Changelog

All notable changes to this project are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.11.1] - 2026-12-27

### Fixed

- `menu` and `select`: holding the mouse button on the trigger for more than 300 ms no longer closes the surface on release. It stays open, as after a quick click.

## [0.11.0] - 2026-12-27

### Added

- `board`: columns of cards, where a card moves from one column to another. A mouse drags the whole card, a finger or a pen its handle, and the keyboard and a gamepad lift it, move it and drop it. The app keeps the order: `onMove` says what was asked, once. A column that scrolls does not clip the card.
- `editable`: a text that becomes a field and back, to rename in place. It opens from the text, or from a menu or a button with `editing`. Enter and leaving the field commit, Escape cancels, a refused commit keeps the field open, and the focus goes back where it came from.
- `input`: `onCommit` answers Enter and `onCancel` answers Escape, and neither fires while a Japanese or Chinese word is being composed. In a multi-line field Shift+Enter starts a new line, and so does Enter on a phone.

### Changed

- `bar-chart`: left, right, Home, End and the d-pad go to the next group that has a bar, on the nearest series, so every bar is reached without a mouse. They used to skip the groups where the current series is missing.
- `tree-view`: a button, a link or a field inside a row keeps its own clicks and keys, as in `table`. A click on it no longer selects the row.
- `toolbar`, `tabs`, `listbox`, `tree-view`, `table` and `calendar`: the d-pad of a gamepad enters where Tab enters, `toolbar` while one of its items is the current page. With manual activation, a tabs list now comes back to the selected tab, not to the tab that was left. In multiple mode, `listbox` and `tree-view` now come back to the first selected option or row, not to the one that was left. In the app mode of the engine, the keyboard arrows follow the same entry rule. This needs `@standarx/nav` 0.5.0.
- `radio-group` and `toggle-group`: the d-pad of a gamepad keeps the entry of today in this version, on the nearest item.

### Fixed

- `update` and `diff`: a checkout with Windows line endings is no longer taken for a change. An edited file is merged instead of being written full of conflict markers, and keeps its line endings.
- `add --overwrite`: an edited file is copied to `.standarui/backup/` before it is replaced, and named in the output.
- `update`: a file that moves from one item to another is no longer deleted.
- `update`: updating some items no longer hides the API changes of the others from the next update.
- `update`: the typecheck covers the projects of a solution `tsconfig.json`, such as Vite's, and finds a `typescript` installed at the root of a monorepo. It used to pass, or be skipped, without checking anything.
- `diff` and `update`: the new name of an installed component is reported.
- `add` and `update`: in a package of a monorepo, the package manager is the one of the nearest lock file above it.
- The headers of a registry are no longer sent to another host after a redirect, and a header value never appears in an error.
- `tabs`: under the nav provider, Tab and Shift+Tab leave the tab list again instead of stepping through its tabs.
- `toolbar`: a toolbar keeps a tab stop when the item that holds it, or the current page, becomes disabled.
- `combobox`: the empty message waits for `busy` to end, instead of saying there is no result during the search.
- `combobox`: leaving the field chooses the option whose label is exactly the text, before one that differs by an accent.
- `combobox`: a list reopened by the `open` prop shows every option, not the previous search.
- `number-field`: switching to another window or tab no longer commits a half typed number.
- `number-field`: full-width and Arabic digits are read in every locale.
- `table`, `tree-view` and `listbox`: on a disabled row that has the focus, Enter, Space and the gamepad no longer act on another row.
- `tree-view` and `listbox`: the first Shift and arrow selects the row it starts from too.
- `tree-view`: a popover or a dialog opened from a row no longer loses its keys, its clicks and its focus to the tree.
- `reorder-list`: holding an item at the edge stops scrolling at the end of the list.
- `reorder-list`: dragging an item of a list nested in another one moves that item alone.
- `reorder-list`: a list disabled during a drag puts the item back.
- `swipe-actions`: `onOpenChange` is called once per change, not again when an open row settles.
- `bar-chart`: the tooltip closes, and `onActiveChange` reports it, when the bar being read leaves the data.
- `number-ticker`: turning `announce` on gives the current value to a screen reader, not the first one.
- `meter`, `progress` and `icon-fill`: a value that is not a number, such as `0 / 0`, counts as the minimum instead of writing `NaN`.
- `image-sphere` and `image-tunnel`: when the browser takes the graphics context away and does not give it back, or a server refuses an image, the images are shown as a list. They used to stay invisible.

## [0.10.1] - 2026-12-27

### Fixed

- `button`: a press is refused as long as the loading indicator shows, so an action cannot run twice. `aria-busy`, `aria-disabled` and `api.loading` last as long as the indicator.
- `toggle-group`: a strip that scrolls opens on the chosen segment and follows it when the value or the size of the group changes, moving only itself.
- `tabs`: a bar too wide for its place no longer scrolls the page when it opens or when its value changes.

## [0.10.0] - 2026-12-27

### Added

- `date-field` and `date-picker`: `/`, `.`, `-`, `,`, `:` or the space moves on from a half typed segment, so a date can be typed as it is written.
- `date-field` and `date-picker`: a date pasted onto a segment is read, as an ISO date or in the order of the locale.
- `drawer`: `<Drawer>` writes a whole sheet in one tag, with its trigger, title, actions and close button, and the grabber once `grabberLabel` names it.
- `select`: `multiple` takes several values. The value is an array, each chosen row carries a check, choosing it again removes it, and the list stays open.
- `number-field`, `combobox` and `reorder-list`: the icon a button draws when it is given none is now a `glyph` part, so a style sheet can replace it without touching an icon of the app.
- `field`: `requiredText` is what a screen reader hears in place of the asterisk when the control cannot say it is required, as with a checkbox group or a color picker. Without it, a development warning says so.
- `sidebar`: `drawerInitialFocus` is exported, so a drawer composed in parts can open on the current page.

### Changed

- `add`, `diff` and `update`: a registry read that fails on the network, or is answered 502, 503 or 504, is tried twice more before the command gives up.
- `toggle-group`: in a single-choice group, the d-pad of a gamepad now checks the segment it moves to, as the arrow keys and `radio-group` do.
- `tooltip`: after a tooltip closes, the next one opens on the short delay for a second instead of 300 ms.
- `input`: `data-shape` is written only when `shape` is given, so the style sheet chooses the default. A sheet that styled `[data-shape="capsule"]` as the default must now style the field without the attribute.
- `calendar` and `date-picker`: six weeks are always shown, so the surface keeps one height from month to month. `fixedWeeks={false}` gives back the weeks of the month only.

### Fixed

- `select` and `menu`: after a mouse click on the trigger, the focus goes to the list, so the arrow keys work.
- `select`: a list opened with a finger no longer shows a highlighted row, which stayed on the same option whatever was tapped. `data-highlighted` comes back with the first key, gamepad or mouse move.
- `combobox`, `select`, `menu`, `popover`, `tooltip`, `date-picker` and `color-picker`: on a phone, the surface is placed and sized above the on-screen keyboard instead of behind it. This also holds when Safari zooms the page on a field whose text is under 16px.
- `collapsible`: an exit written as a CSS transition on the height is played, instead of the panel leaving at once.
- `toggle-group`, `sidebar` and `listbox`: the pill no longer sits up to a pixel off a segment pressed under a sheet that scales it.
- `toggle-group` and `tabs`: in Firefox, a strip asked to scroll while its scrollbar thumb is dragged stays where the thumb is released, instead of sliding on.
- `drawer`, `swipe-actions`, `toast` and the other draggable surfaces: a press on a `draggable="true"` child is left to its own drag and drop.
- `color-picker`: after a click on a channel or on the area, the focus ring shows as soon as a key moves the thumb.
- `diff`: the API changes of the installed items are reported, as the documentation says. `diff` and `update` now include the effects and the site effects.
- `virtualizer`: with `getItemKey`, rows that a filter removed come back with their measured sizes, so the total size is what it was before the filter.
- `dialog` and the other surfaces that trap the focus: in WebKit, Tab from a control that stops the key and sits in front of a link now reaches the link instead of leaving the surface.
- `virtualizer`: the offset asked for the end of a list with a gap is its total size, without a trailing gap.
- `toggle-group`: with `spatialPlugin({ mode: "app" })`, the arrow keys of a single-choice group check the segment they move to again, instead of only moving the focus.
- `toggle-group`: with `deselectable`, an arrow key that moves onto the checked segment of a single-choice group keeps it checked, instead of clearing the value.
- `toggle-group`: the pill follows the selected segment when the text of the group's label changes size.
- `toggle-group` and `tabs`: in a strip that scrolls, a click between two segments or in the padding no longer takes the focus off the segment, so the arrows keep moving between them instead of scrolling the strip.
- `tabs`: in Firefox, a tab selected while the strip is still scrolling to another one is brought into view, instead of being left out of it.
- `select`: with `keepMounted={false}`, a select built from `options` shows the label of its value instead of the placeholder.
- `color-picker`: a trigger named by the `label` prop is now announced with its colour, after the label.
- `pagination`: the gamepad page buttons keep working after the root element is replaced, inside a dialog too.
- `menu`: a menu opened inside a dialog is no longer taken for a submenu. The left arrow, or left on a gamepad, no longer closes it.
- `dialog`, `popover` and `color-picker`: `restoreFocus={false}` now works on a surface that traps the focus. Closing it no longer gives the focus back to what opened it, even with a `finalFocus`.
- `dialog` and the other overlays: one Escape closes one layer. Two dialogs mounted open together no longer both close on the same key press.
- `date-field` and `date-picker`: a date can be typed while the value is `null`. Until now an empty `date-picker`, or a `date-field` given `value={null}`, dropped every digit. Emptying one unit of a controlled date also keeps the other units.
- `dialog` and `popover`: in WebKit, a surface opened by a click and closed with Escape gives the focus back to its trigger instead of losing it on the page.
- `dialog` and `popover`: a controlled surface without a trigger no longer calls `onDismiss` with `focus-outside` while it closes.
- `dialog`, `popover`, `menu`, `select`, `date-picker`, `color-picker` and `tooltip`: a trigger given an `id` of its own is still recognised. The surface is placed against it, pressing it while the surface is open is not a press outside, and it takes the focus back. Such a tooltip opens on hover again, and such a context menu opens again.
- `dialog`: a submenu of a menu kept mounted inside a modal dialog is no longer inert: its items can be pressed.
- `select`, `menu`, `popover`, `date-picker`, `color-picker` and `dialog`: the backdrop of a surface mounted open inside a modal dialog is no longer inert, and a touch on it closes that surface alone, not the one holding it.
- `date-picker`: clearing a date from the keyboard leaves the focus on the trigger instead of losing it on the page.
- `slider` and `splitter`: a value held with a gamepad is kept, and the end of the change reported, when the focus leaves it without A or B. The splitter used to go back to its starting size.
- `radio-group`: in the app mode of the spatial engine, an arrow key at the end of a group with nothing beyond it keeps the value, instead of checking the radio at the other end. This needs `@standarx/nav` 0.4.3 or later.
- `slider`, `date-field`, `date-picker` and `color-picker`: in the app mode of the spatial engine, the arrow keys now change a date segment, a color channel or the color area, and an arrow with nothing to do moves the focus on, so a slider no longer holds a remote.
- `slider` and `splitter`: after a click, the focus ring now shows as soon as a key moves the thumb or resizes the panel.
- `slider` and `splitter`: in the app mode of the spatial engine, the arrow keys move the thumb or resize the panel again instead of moving the focus away.
- `toggle-group`: inside a `Field`, a group with no label of its own now takes the field's label as its accessible name.
- `toggle-group`: after its value changes from outside, Tab enters a single-selection group on the checked segment instead of the one checked before.
- `color-picker`: `onValueChangeEnd` is no longer called while the pointer is still pressed on the area or a track. A value written during the press is reported when it is released.
- `color-picker` and `date-picker`: a sheet's cancel button given an `id` of your own puts the value back again. Until now a press on it could close the sheet as a press outside it and keep the new value.
- `color-picker`: a swatch focused by a gamepad d-pad now shows its ring, and Tab comes back to it instead of the first swatch.
- `drawer`: a slider or a color picker inside a draggable sheet keeps its gesture, and the sheet no longer moves with it.
- `drawer`, `swipe-actions`, `toast` and the other draggable surfaces: a mouse or a pen drag whose release was lost is cancelled, instead of following the hover until the next click.
- `sidebar` and the other components: the development warnings no longer appear in a production build. A page with no bundler still shows them.
- `sidebar`: when the density turns to desktop and the drawer leaves, the focus goes to the current link of the column, not to its first link.

## [0.9.0] - 2026-12-26

### Added

- `image-sphere`: images on a sphere that turns by hand, by key or by gamepad, drawn with WebGL, with their titles and links, and a plain list under reduced motion.
- `image-tunnel`: a tunnel lined with images that the scroll of the page goes through, drawn with WebGL, with their titles and links, and a plain list under reduced motion.

## [0.8.0] - 2026-12-26

### Added

- Documentation site: a search, opened by Ctrl+K or by its button, in English and in French.

### Changed

- `button`: a `type="submit"` button no longer sends its form while it is `loading`, while its `action` is pending, or when it is disabled with `focusableWhenDisabled`. Until now only `onPress` was refused, so a second press or Enter in a field sent the form again. The first press still sends it.
- `bar-chart`: the pointer reads the nearest bar from anywhere in the column of a group, over the full height of the plot, instead of only from the bar itself. A finger that slides sideways goes from one group to the next, and a vertical slide still scrolls the page.

### Fixed

- `bar-chart`: the tooltip closed by Escape no longer opens again under a mouse at rest.
- `sidebar`: when a folded block that holds the current entry opens again, the pill waits until the entry is uncovered instead of showing over the next block.
- `swipe-actions` and `drawer`: a tap with a finger or a pen on a button or a link that slips by a few pixels presses it again, as in `toast`. A longer slide still swipes the row or drags the sheet.

## [0.7.0] - 2026-12-25

### Added

- `list`: `accent` and `destructive` mark an action row, written as `data-accent` and `data-destructive` for your styles.
- `particles`: dots that drift slowly on a canvas behind a content, with a pause button, and a still image under reduced motion.
- `scroll-video`: a video that stays on the screen while its section scrolls, with its time following the scroll, and only its poster under reduced motion.
- `liquid-reveal`: a layer laid over a content shows through a liquid that follows the pointer, as drops that join, stretch and gather into a disc, and opens in full for the keyboard focus.

### Fixed

- `toast`: a tap with a finger or a pen on its action or close button that slips by a few pixels presses the button again.
- API reference: it lists every composed component of a file, so `ListItem` and two `sidebar` components now have their props table.
- `dialog`, `menu`, `popover`, `select`, `date-picker` and `color-picker`: the page no longer scrolls behind an open surface when the app sets `overflow` on `html`, and its sticky elements stay in place. An `overflow-x` or `overflow-y` written inline on `body` is given back on close.
- `standarui update --write` no longer ends in an error after writing when it is run by `bunx --bun`.
- `standarui update --write`: git ignores its backup folder.

## [0.6.0] - 2026-12-25

### Added

- `scroll-reveal`, the first site effect: an element fades and rises into place as it scrolls into view, with an attribute and a stylesheet and no JavaScript. Site effects are a new family for showcase pages: `standarui add` copies their sheets into the styles folder.
- `wipe-reveal`: an element is uncovered from one side to the other, down, up, left or right, as it scrolls into view.
- `scroll-morph`: an element starts smaller with rounded corners and grows to its own size and shape as it scrolls into view.
- `path-draw`: the shapes of an SVG that carry `pathLength="1"` draw themselves as it scrolls into view.
- `page-transition`: the change from one page of a site to the next is animated by the browser, with a stylesheet and no JavaScript.
- `stacked-cards`: each card of a list stays in place while the next one slides over it, and the covered card shrinks. It is the first site effect with code, a function given to `ref` next to its sheet.
- `split-text`: a title is split into words or characters that rise and fade in one after the other as it scrolls into view. It is the first site effect that is a React component.
- `marquee`: a strip whose content scrolls in a loop, with a pause button, a pause on hover and focus, and items that wrap instead of moving under reduced motion.
- `flip-card`: a card that turns over to show its back, with its button, and cross-fades instead of turning under reduced motion.
- `cylinder-carousel`: slides standing on a cylinder that turns one step at a time by its buttons, the arrow keys or a gamepad, never on its own, and a plain list under reduced motion.
- `circle-reveal`: a layer laid over a content shows through a circle that follows the pointer, and opens in full for the keyboard focus.

### Fixed

- `bar-chart`: its API reference no longer lists a `Row` type that came from a test file. `Row` is a type parameter.

## [0.5.0] - 2026-12-25

### Added

- `steps`: shows where a piece of work stands, as a list of steps with their state and a status announced when it changes.
- `tree-view`: a tree of rows with expandable branches, single or multiple selection, typeahead, d-pad support and a note shown in place of the children of a branch.
- `getTreeRows`, `getTreeKeyAction` and `getTreeIntentAction`: the visible rows of a tree and its expand and collapse keys.
- `number-field`: a text field for a number, read and written in the locale's format, with step keys and buttons, hold to repeat, form submission and a gamepad hold.
- `combobox`: a text field that filters a list to pick one value, with groups, accent-blind search, free text on request, form submission and a gamepad.
- `command-palette`: commands searched as you type inside a dialog, with groups, a second action per command (Alt+Enter), slow searches added as they arrive and a gamepad.
- `table`: a sortable table, flat or with rows that expand, with single or multiple selection, checkboxes, buttons inside rows, a gamepad, and only the rows in view rendered when `estimateRowSize` is set. The app sorts the rows; the table shows, announces and reports the sort.
- `useVirtualizer`: `pinnedIndex`, a row rendered even out of view, such as the one in the tab order.

### Fixed

- Inside a dialog or another layer, Escape first goes to the field that uses it (it clears a search field or restores a number field's text) and closes the layer on the next press. With a `NavProvider`, `onDismiss` now reports `escape` for the key instead of `back`.
- `standarui init`, `add` and `update` no longer repeat in `dependencies` a package already declared in `peerDependencies`. When the peer range accepts a version lower than the copied code needs, the CLI says so and leaves the range unchanged.
- Firefox: a `tabs` or `toggle-group` strip asked to reveal another segment while an earlier reveal has not started yet rests on the last one asked, instead of a few pixels away on a busy page.
- `listbox` no longer takes the focus back when the row it was on is removed after the user has left the list.

## [0.4.0] - 2026-12-24

### Added

- Effects, functions given to the `ref` of any element, each its own `registry:effect` item under `@standarui/core/effects/*`: `magnetic`, `tilt`, `spotlight`, `shake` (with `playShake`), `stagger` and `clip-reveal`, plus `morphView`; the `Effect` type, and an `effects` section in the manifest.
- `text-shimmer`: `TextShimmer`, a text that shimmers while `active` and stops by itself after `pauseAfter`.
- `number-ticker`: a number whose digits roll when it changes, built from `Intl.NumberFormat`, announced once it has rested when `announce` is set.
- `icon-fill`: a meter drawn as a filled drawing uncovered over its outline.
- `swipe-actions`: a row whose actions appear when swiped with a finger or a pen, with the same actions in a menu.
- `reorder-list`: a vertical list reordered by a drag handle or by move up and move down buttons.
- `search-field`: `expandable`, with `expandLabel`, `expanded`, `defaultExpanded`, `onExpandedChange` and an `expandTrigger` part.
- `listbox` (single selection, vertical) and `sidebar`: a pill that glides to the selected row or the current entry (`ListboxIndicator`, `SidebarIndicator`), rendered by `<Listbox>` and `<Sidebar>` unless `indicator={false}`.
- `dialog` and `alert-dialog`: `--sui-transform-origin` and `data-origin="trigger"` on the content, so the surface can grow from the element that opened it.
- `toast`: swipe a toast away with a finger or a pen, towards the side its placement allows; `ToastDismissReason` gains `"swipe"`, the card gets `data-swiping`, `data-swipe-out` and `--sui-toast-swipe-offset`, and `touch-action: pan-y`.
- `drawer`: a drag past the highest detent, or below the lowest one when the drawer is not dismissible, follows with a growing resistance; a hard stop under reduced motion.
- `trackDragAxis`: `cancelOnSecondPointer`.
- `button`: `action`, a pending state that lasts until the returned promise settles, then `done` with `doneText` and `doneDuration`; `status`, `data-status`, `data-done`, and the `label` and `done-label` parts.
- `check-mark`: a check path that a stylesheet can draw.
- `icon-swap`: two stacked icons, one shown at a time.
- `hold-button`: a button that confirms after being held, with a second activation for those who cannot hold.

### Changed

- `button`: the loading indicator and `data-loading` appear after `loadingDelay` (200 ms) and stay at least `loadingMinDuration` (400 ms); `aria-busy` and the refusal stay immediate. `loadingDelay={0}` keeps the previous behaviour.

## [0.3.0] - 2026-12-24

### Added

- `skeleton`: a placeholder handed over to its content, with a delay before it shows and a minimum time on screen.
- `meter`: `MeterArc`, a segmented arc, and `getArcGeometry`.
- `sparkline`: a series drawn as bars or as a line, one image named and described.
- `bar-chart`: grouped bars with a value axis, a tooltip, a legend, and keyboard and gamepad movement between bars.
- `distribution-bar`: one stacked bar with its legend.

### Changed

- `standarui update <item...>` also updates the installed registry dependencies of the named items that are older than the registry's, marked `(dependency)` in the plan.
- `standarui add` names the installed items behind the registry and prints the `update` command for them.

### Fixed

- `standarui update` looks a bare dependency of a third-party item up in `@standarui`, as `add` does.

## [0.2.1] - 2026-12-24

### Changed

- `bun run typecheck` also checks the sources the registry copies with TypeScript 5.9.

### Fixed

- The color-picker and date-picker sources compile under TypeScript 5.9.
- Firefox: grabbing the thumb of a strip that is still scrolling starts from where the strip is.
- `tabs` and `toggle-group`: a segment cut by the edge is brought into view when the focus reaches it by keyboard or gamepad.

## [0.2.0] - 2026-11-17

### Added

- Styles layer in the registry and the CLI: `files[].layer: "styles"`, an optional `dirs.styles` that defaults to `src/standarui/styles`, `standarui init --styles-dir`, and `standarui add` prints the paths of the styles it copied.
- The `shared.react-base` channels `--sui-virtual-size` and `--sui-virtual-start` in `registry/manifest.json`.
- Anatomy and CSS variable tables in the API reference.
- `standarui init` warns when the app's TypeScript `lib` is below `es2023`.
- Docs site in English and French on GitHub Pages: <https://miralabs-tech.github.io/standarui/>.

### Changed

- `registry/schema.json` accepts `@ns/name` in `registryDependencies` and items with no files (aliases), as [docs/registry.md](./docs/registry.md) already said; the CLI already accepted both.

## [0.1.0] - 2026-11-16

First release. Only the CLI is published, as `@standarx/ui` (its command is `standarui`); core and react are copied by it.

### Added

- Headless engine and React 19 adapter: 43 components (accordion, alert-dialog, avatar, badge, breadcrumb, button, calendar, card, checkbox, checkbox-group, clipboard, collapsible, color-picker, date-field, date-picker, dialog, drawer, empty-state, field, input, link, list, listbox, menu, meter, pagination, popover, progress, radio-group, scroll-area, search-field, select, separator, sidebar, slider, splitter, switch, tabs, toast, toggle, toggle-group, toolbar, tooltip), each as part components and, where it has one, a composed form.
- The `nav` facade over `@standarx/nav`, and `StandaruiNavProvider` for the root of the app. `@standarx/nav` is a peer dependency, `^0.4.1`.
- The registry (`registry/index.json`, one JSON item per component, its manifest and renames) and the generator that builds it (`bun run registry:build`).
- `standarui init`: writes `standarui.json`, then copies `nav`, `core-base` and `react-base`.
- `standarui add <item...>`: copies items and their dependencies, rewrites imports to the app's aliases, and records each file's sha256 in `standarui.lock.json`.
- `standarui diff [item...]`: shows your edits and the registry's changes since you copied, and reports API changes read from the manifest.
- `standarui update [item...]`: plans a three-way merge with `git merge-file`; with `--write` it backs up, merges and writes conflict markers where the merge is not clean.
- Third-party registries by namespace, with headers that read `${VAR}` from the environment and are sent only to their own registry.
- [docs/registry.md](./docs/registry.md): the registry format, how to declare or publish a third-party registry, the lockfile and the security notes.

[Unreleased]: https://github.com/miralabs-tech/standarui/compare/v0.11.1...HEAD
[0.11.1]: https://github.com/miralabs-tech/standarui/compare/v0.11.0...v0.11.1
[0.11.0]: https://github.com/miralabs-tech/standarui/compare/v0.10.1...v0.11.0
[0.10.1]: https://github.com/miralabs-tech/standarui/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/miralabs-tech/standarui/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/miralabs-tech/standarui/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/miralabs-tech/standarui/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/miralabs-tech/standarui/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/miralabs-tech/standarui/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/miralabs-tech/standarui/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/miralabs-tech/standarui/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/miralabs-tech/standarui/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/miralabs-tech/standarui/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/miralabs-tech/standarui/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/miralabs-tech/standarui/releases/tag/v0.1.0
