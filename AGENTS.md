# AGENTS.md

A design for Pi Roam (GitHub `svensvx/pi-roam-modern-design`, not on npm). Each folder in `chord.plugins` of `package.json` is one plugin. README.md is for users; this file is for work on the plugins.

- `look/` (`svx.look`): the shapes, sizes, spaces and the font. Its README has the behavior. It has no colors of its own.

This repository is public: no real session, name, mail address or path in a file, a picture or a commit message.

## Commands
Use Node 26.15.1 or newer. The Mac app of Pi Roam has one, if the `node` on the PATH is older:

```sh
export PATH="$(ls -td ~/Library/Application\ Support/Pi/runtime/*/ | head -1)node/bin:$PATH"
bun install --ignore-scripts   # type packages and test kit, 436 MB
bun run format
bun run check                  # types, Biome, and the check of Pi Roam
bun run test                   # skips the browser tests
```

The browser tests open a real page and run only when asked. The headless shell of Playwright works:

```sh
PI_ROAM_BROWSER_TESTS=1 PI_ROAM_SHOTS=/tmp/modern-design-shots CHROMIUM_BIN=<chromium> bun run test
```

They need only this repository. With `OTHERS=../pi-roam-flexoki/flexoki` they also test the look with the colors of [pi-roam-flexoki](https://github.com/svensvx/pi-roam-flexoki). Install the packages of that repository first.

The stage is a test server with invented sessions. Use it for pictures and as a preview:

```sh
PORT=4778 CHROMIUM_BIN=<chromium> bun run stage             # curl it for pictures: see stage/stage.ts
PORT=4778 PREVIEW=1 CHROMIUM_BIN=<chromium> bun run stage   # prints the address of a page for a person
curl localhost:4778/apply                                   # after an edit
curl localhost:4778/stop
```

The pictures come from a stage, as the page in a browser. They show only what Pi Roam draws: no imitated window. They need `cwebp` (`brew install webp`). Look at each one in full size. `OTHERS` names the folders of plugins from other repositories:

| Picture | The stage | The command |
| --- | --- | --- |
| `docs/session.webp` | `PLUGINS=look` | `bun run picture session` |
| `docs/setup.webp` | `PLUGINS=look OTHERS=../pi-roam-flexoki/flexoki:../pi-roam-plugins/ask:../pi-roam-plugins/todo` | `bun run picture setup` |
| `colors.webp` of pi-roam-flexoki | `PLUGINS= OTHERS=../pi-roam-flexoki/flexoki` | `OUT=../pi-roam-flexoki/docs bun run picture colors` |
| `with-modern-design.webp` of pi-roam-flexoki | `PLUGINS=look OTHERS=../pi-roam-flexoki/flexoki` | `OUT=../pi-roam-flexoki/docs bun run picture with-modern-design` |

## Layout
- `look/look.css`: all rules, in numbered sections. The comment at its top has the rules for an edit.
- `look/*.tsx`: the parts that need more than styles. `look/README.md` has a table of them, and one of what Pi Roam does not promise. The first comment of a file says how it works.
- `look/test/`: `names.test.ts` (each token and `data-*` name still exists), `page.test.ts` (a real browser, also as the desktop app and as a phone), `app-window.ts` (plays the desktop app), `audit.ts` (measures contrast), `world.ts` (the invented sessions).
- `stage/`: `stage.ts` (the server), `world.ts` (its sessions), `pictures.ts` (the pictures of this README and of the one of pi-roam-flexoki), `plan/` (a stand-in for the plan usage of `svx.claude-sub`, for the tests), `webkit.swift` (pictures in the WebKit of a Mac). It is no plugin.
- `docs/`: the pictures of the README.

## Release
A Pi that has this repository follows `main`: a push to `main` is a release.

1. Run all commands above, with the browser tests. Take new pictures if the design changed.
2. Give `package.json`, each `plugin.json` and `CHANGELOG.md` the new version.
3. Commit, tag the commit `v<version>`, and push both.

## Edits
- If your Pi loads this folder as a source, an edit has no effect until an Apply. An agent in Pi Roam does it with `pi__control__plugins__apply({})`. An Apply takes the changes of all plugin sources: first make sure that no other session is in the middle of an edit.
- An open page shows a change of `look/` at once.
- Before an update of Pi Roam: `PI_ROAM_PACKAGES=<folder @earendil-works of the new version> bun run test` names what the look loses.
- A new plugin needs its own folder, its name in `chord.plugins`, and its part in README.md. The types, the tests (`<plugin>/test/*.test.ts`) and the stage find it by themselves. The id starts with `svx.`: Pi Roam refuses `pi.` and `earendil.`.
- The docs are in `node_modules/@earendil-works/pi-roam/docs/`. Start with `writing-plugins.md`; `ui-extension-points.md` has the parts of the page that a plugin can replace.

## Gotchas
- Two sources cannot have the same plugin id: Pi Roam refuses to install the second one while the first is loaded.
- The code of a plugin imports only from its own folder and from `@earendil-works/pi-roam`. Copy shared code.
- The plugins share one `node_modules`, here. It must not be in a plugin folder, because Pi Roam then finds plugins inside a plugin.
- The security policy of the page refuses a `<style>` element. A constructed stylesheet works.
- The colors of Flexoki Light are in [pi-roam-flexoki](https://github.com/svensvx/pi-roam-flexoki), not here. The look must work with them and without them: take each color from a token of Pi Roam.
- The running Pi can be older than the `@earendil-works/pi-roam` in `package.json`. The tests see the version in `package.json`.
- The cards of `svx.ask` (`data-ask-form`) and `svx.todo` (`data-todo-*`) of [pi-roam-plugins](https://github.com/svensvx/pi-roam-plugins) have their own styles. Do not style them here. `svx.ask` reads the name `data-look-needs-input`.
- Biome wants the more specific rule after the less specific one, also over two sections of `look.css`. Move the rule. Do not turn the check off.
- In a hidden WebKit window a popover stays invisible, because the page draws no frames. That is not a fault of the look.
- The desktop app is a WKWebView, not Chromium. `look/test/app-window.ts` plays its bridge, but only the real app shows where its controls are and how the window drags. These controls are the buttons of the window, a capsule with Back and Forward, and one with the name of the Pi: about 307 px with the name "default", and more with a long name.
- In WebKit the code in a chat sometimes gets wrong colors from load to load. Pi Roam does that also without these plugins.
- `/tmp/pi-roam-shots/` is the default of the test kit for screenshots, for each repository. Set `PI_ROAM_SHOTS` for a folder of your own.
- The owner of a test server has the name of the person who runs it. The stage gives that person the name Robin, so that no picture shows a real name.
