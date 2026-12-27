# standarui

[![CI](https://github.com/miralabs-tech/standarui/actions/workflows/ci.yml/badge.svg)](https://github.com/miralabs-tech/standarui/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/@standarx/ui)](https://www.npmjs.com/package/@standarx/ui) [![license](https://img.shields.io/badge/license-MIT-blue)](./LICENSE) [![node](https://img.shields.io/badge/node-%3E%3D20-green)](https://nodejs.org)

> "A headless UI engine in TypeScript with a React 19 adapter, copied into your app by a CLI instead of installed."

📖 English · [Français](./README.fr.md)

[Quickstart](#-quickstart) · [Install](#-install) · [Features](#-features) · [Limits](#-limits) · [Registries](./docs/registry.md) · [API reference](./packages/react/api) · [Changelog](./CHANGELOG.md)

---

## 🧠 What is standarui?

standarui is a headless UI engine: state machines written in TypeScript, focus management and the ARIA patterns of the WAI-ARIA Authoring Practices Guide, built on [`@standarx/nav`](https://www.npmjs.com/package/@standarx/nav) for input intents (keyboard, pointer, gamepad). A React 19 adapter turns each machine into part components (`SelectTrigger`, `DialogContent`, ...) and into a composed form (`<Select options={...}/>`) that renders exactly the same parts.

The code is not installed from npm. The `standarui` CLI copies it into your app, rewrites its imports to your aliases and records what it copied, the way shadcn does. From then on the files are yours: you edit them, and `standarui update` merges later changes of the registry into your edits. Only the CLI is published on npm; `core` and `react` are not.

**Status: 0.10.1.**

---

## 🚀 Quickstart

```sh
bunx @standarx/ui init
npx @standarx/ui init
```

`init` writes `standarui.json` (where each layer lives and how it is imported), then copies three items: `nav`, `core-base` and `react-base`. By default the files go to `src/standarui/core` and `src/standarui/react`, imported through `@/standarui/core` and `@/standarui/react`. If your `tsconfig.json` does not resolve these aliases, `init` prints the `paths` line to add under `compilerOptions`. It also adds `@standarx/nav`, `react` and `react-dom` to your `package.json` and runs your package manager, unless you pass `--no-install`.

```sh
standarui add select dialog
```

`add` copies the items and the items they depend on (`dialog` brings `alert-dialog`), and records each file with its sha256 in `standarui.lock.json`. The components are then imported from your own tree:

```tsx
import { StandaruiNavProvider } from "@/standarui/react";
import { Dialog } from "@/standarui/react/components/dialog";
import { Select } from "@/standarui/react/components/select";

export function App() {
  return (
    <StandaruiNavProvider>
      <Select
        id="sort"
        label="Sort by"
        defaultValue="name"
        onValueChange={({ value }) => console.log(value)}
        options={[
          { value: "name", label: "Name" },
          { value: "date", label: "Date" },
        ]}
      />
      <Dialog
        id="export"
        trigger={<button type="button">Export</button>}
        title="Export settings"
        description="Choose a format for the export."
        closeLabel="Close"
        actions={[
          { label: "Export", onPress: () => console.log("export") },
          { label: "Cancel", cancel: true },
        ]}
      >
        <p>Every file in the selection.</p>
      </Dialog>
    </StandaruiNavProvider>
  );
}
```

`StandaruiNavProvider` goes once at the root of the app: the components take their intents from it. The composed `<Select/>` and `<Dialog/>` render the same markup as the parts they are made of (`SelectRoot`, `SelectTrigger`, `DialogRoot`, `DialogContent`, ...), so you can drop to the parts when you need a different layout. The components ship no styles: they expose `data-scope`, `data-part` and `--sui-*` custom properties for your stylesheet.

Keep your copies up to date:

```sh
standarui diff                 # your edits, and what the registry changed since you copied
standarui diff select          # the same, for one item
standarui update               # plan a three-way merge, nothing is written
standarui update --write       # back up, merge, write conflict markers where the merge is not clean
```

---

## 📦 Install

Requirements: Node >= 20 or bun, React 19, TypeScript with `lib` es2023 or later (the copied code calls `findLast`; `init` warns when your `tsconfig.json` targets less), and `@standarx/nav` `^0.4.1` (`init` adds it to your `package.json`).

Run the CLI without installing it:

```sh
bunx @standarx/ui init
npx @standarx/ui init
```

Or add it as a development dependency, then call the `standarui` binary:

```sh
bun add -d @standarx/ui
npm install --save-dev @standarx/ui
```

The CLI reads the registry of its own release from GitHub (`https://raw.githubusercontent.com/miralabs-tech/standarui/v<version>/registry`), so a given CLI version always copies the code it was released with.

---

## ✨ Features

- **63 components**: accordion, alert-dialog, avatar, badge, bar-chart, board, breadcrumb, button, calendar, card, check-mark, checkbox, checkbox-group, clipboard, collapsible, color-picker, combobox, command-palette, date-field, date-picker, dialog, distribution-bar, drawer, editable, empty-state, field, hold-button, icon-fill, icon-swap, input, link, list, listbox, menu, meter, number-field, number-ticker, pagination, popover, progress, radio-group, reorder-list, scroll-area, search-field, select, separator, sidebar, skeleton, slider, sparkline, splitter, steps, swipe-actions, switch, table, tabs, text-shimmer, toast, toggle, toggle-group, toolbar, tooltip and tree-view.
- **Effects**: `magnetic`, `tilt`, `spotlight`, `shake`, `stagger` and `clip-reveal` are functions given to the `ref` of any element, and `morphView` runs a change inside a view transition. Each is its own registry item (`standarui add magnetic`), writes states and `--sui-*` channels only, and moves nothing under reduced motion.
- **Site effects**: `scroll-reveal` fades and lifts an element into view as it scrolls, with an attribute and its own stylesheet and no JavaScript (`standarui add scroll-reveal`); `wipe-reveal` uncovers it from one side to the other (`standarui add wipe-reveal`); `scroll-morph` grows it from a smaller, rounded shape to its own (`standarui add scroll-morph`); `path-draw` draws the lines of an SVG (`standarui add path-draw`); `page-transition` animates the change from one page of a site to the next, with its stylesheet and no JavaScript (`standarui add page-transition`); `stacked-cards`, a function given to the `ref` of a list, stacks its cards as the page scrolls (`standarui add stacked-cards`); `split-text`, a React component, brings in a title word by word or character by character (`standarui add split-text`); `marquee`, a React component, scrolls a strip in a loop, with a pause button (`standarui add marquee`); `particles`, a React component, drifts dots behind a content, with a pause button (`standarui add particles`); `flip-card`, a React component, turns a card over to show its back, with its button (`standarui add flip-card`); `cylinder-carousel`, a React component, stands slides on a cylinder that turns one step at a time (`standarui add cylinder-carousel`); `circle-reveal`, a function given to the `ref` of an element, shows a second layer through a circle that follows the pointer (`standarui add circle-reveal`); `scroll-video`, a function given to the `ref` of a section, keeps a video on the screen while the section scrolls and sets its time from the scroll (`standarui add scroll-video`); `liquid-reveal`, a function given to the `ref` of an element, shows a second layer through a liquid that follows the pointer (`standarui add liquid-reveal`); `image-sphere`, a React component, puts images on a sphere that turns by hand, by key or by gamepad, drawn with WebGL (`standarui add image-sphere`); `image-tunnel`, a React component, lines a tunnel with images that the scroll of the page goes through, drawn with WebGL (`standarui add image-tunnel`).
- **Headless**: components ship no style; site effects ship their own sheet. Parts carry `data-scope` and `data-part` attributes and read `--sui-*` custom properties; light, dark and densities follow `data-sui-theme` and `data-sui-density` on any subtree.
- **Third-party registries**: `standarui.json` can declare registries by namespace (`@acme`), each with a `url`, an optional `index` and `headers`. A header value such as `Bearer ${ACME_TOKEN}` reads the variable from the environment, is never written to a file and is sent only to the URLs of its own registry. `standarui add @acme/fancy-button` installs from it. See [docs/registry.md](./docs/registry.md).
- **Lockfile and bases**: `standarui.lock.json` records each item, its source and the sha256 of each file as written; `.standarui/base/` keeps a pristine copy of each file. `diff` compares your file with its base (your edits) and the registry with the base (its changes), and `update` merges the three with `git merge-file`.
- **API changes**: the registry publishes a manifest of the public API of each component and a list of renames. `diff` and `update` compare the manifest saved when you copied with the current one, and report a rename instead of a removal plus an addition.
- **Checked content**: the sha256 of every file is verified against its content before anything is written, and a path that is absolute or contains `..` is refused. The CLI never runs a script that comes from a registry.

---

## 🚧 Limits

- **A modified copy leaves the coverage of this repository's tests.** The parity, axe and size-budget checks run on the sources here, not on your edited files; `update` merges your edits, it does not test them.
- **`diff` and `update` need git**, for the merge (`git merge-file`) and the diff. Without git on the `PATH` they stop with an error.
- **`@standarx/nav` stays an npm dependency.** It carries one state per document (the input modality tracker and the `NavProvider` context), so a second copy would break it.
- **No component style is provided.** Site effects ship their own sheet. For components, you write the CSS that reads the `data-*` attributes and the `--sui-*` properties. The focus ring and the `data-snav-*` attributes belong to `@standarx/nav` and are not copied: see its [focus ring](https://github.com/StandarX-miralabs-tech/standarnav/blob/main/docs/en/focus-ring.md) (six `--snav-focus-ring-*` properties) and its [attributes](https://github.com/StandarX-miralabs-tech/standarnav/blob/main/docs/en/attributes.md).
- **`--yes` has no effect.** `init` never prompts; the flag is accepted so that scripts can pass it.

---

## 📚 Documentation

- [Registries: item format, index, third-party sources, lockfile](./docs/registry.md)
- [CLI reference](./packages/cli/README.md)
- [React adapter](./packages/react/README.md)
- [API reference of each component](./packages/react/api) (`bun run docs:api` regenerates it)
- [Changelog](./CHANGELOG.md)

---

## 🛠️ Build & tests

```sh
bun install
bun run lint               # biome
bun run typecheck
bun run test:unit
bun run test:browser
bun run registry:build     # regenerate registry/ from the sources
bun run ci:local           # replays the CI jobs locally
```

Browser tests run on Chromium by default. Pick the engine with `SUI_BROWSER`:

```sh
SUI_BROWSER=firefox bun run test:browser
```

---

## 🤝 Contributing

Issues and pull requests are welcome at [github.com/miralabs-tech/standarui](https://github.com/miralabs-tech/standarui). Run lint, typecheck and the tests (`bun run ci:local`) before opening a pull request.

---

## ❤️ Support

If standarui helps you:

👉 [Star the repo](https://github.com/miralabs-tech/standarui) · [Open an issue](https://github.com/miralabs-tech/standarui/issues)

---

## 📜 License

[MIT](./LICENSE) - Copyright (c) 2026 miralabs.tech.
