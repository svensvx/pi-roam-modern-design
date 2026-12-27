# Look

A flat, quiet look for Pi Roam. Two plain areas, one line between them, one size of text, few weights. Only the message box, menus and dialogs float. The font is [Inter](https://rsms.me/inter/).

## Behavior

**Colors.** The look has none of its own. It takes each color from the tokens of Pi Roam, so it follows your light or dark theme. It also follows a plugin with other colors, such as [Flexoki Light](https://github.com/svensvx/pi-roam-flexoki).

**The list.**
- A row has only the name of the session. How long ago it was shows under the pointer.
- A session that works has six small gray dots at the end of its row, and a light turns through them. It is the mark of a run in the chat, without its color. All rows turn together. With reduced motion the six dots are still.
- Each other mark is one still dot: yellow needs you, red failed, blue is unread. A session that works and needs you has only the yellow dot.
- The yellow dot follows your inbox, for the first 25 open requests.
- The foot has your name at the left, and small list, inbox, things and settings at the right.
- In the desktop app the list is at least as wide as the controls at the top left of the window.
- A width that a person dragged stays.

**The head.** The chat tab has the name of the session. In the desktop app the tabs stand in the bar of the window. In a window that is too narrow, they stand in a row of their own.

**The chat.**
- The steps of a run are one line of text. After the run it has no count and no time. Failed steps are said in red.
- Copy, Quote and the time of an answer show under the pointer, with the keyboard focus, and always on a phone.

**The message box.** It is one line and grows with the text. Empty, it says "Type / for commands". While a run works, it says which key queues a message.

**The row below the box.**

| Part | What it shows | A press |
|---|---|---|
| Folder and machine | Where the session works. A phone shows the folder only | opens the location, as in Pi Roam |
| Branch | The git branch of that folder | opens the Changes pane |
| Model and thinking level | Without the name of the provider | opens the lists of Pi Roam |
| Meter | How full the context is, without a figure | opens a popover: context, cache, cost, plan usage |

The plan usage comes from the plugin [Claude Subscription](https://github.com/svensvx/pi-roam-claude-sub), if it is there. Its figure comes back into the row when the plan is near a limit. The meter gets the warning colors of Pi Roam.

The branch is read when the box appears, at the end of a run, and when you come back to the page. Nothing polls.

**Requests.** "Needs your input" stands above each request that waits for you. The look draws the card of a decision or an approval. The question cards and the to-do list of [pi-roam-plugins](https://github.com/svensvx/pi-roam-plugins) draw themselves.

To get the look of Pi Roam back, turn the plugin off on the Plugins page and reload.

## How it works

`look.css` changes tokens first. Where no token reaches, a rule selects a `data-*` name or a role. The parts that need more than styles are components:

| File | Part |
|---|---|
| `web.tsx` | Starts all of them, and loads the font early, so no text moves later |
| `footer.tsx`, `branch.ts` | The row below the box, and the popover of the meter |
| `message-box.tsx` | The empty text of the box |
| `head.tsx` | The name of the session in its tab |
| `rail-foot.tsx` | The foot of the list |
| `request-card.tsx`, `waiting.tsx` | "Needs your input", and the yellow dots |
| `one-row.tsx` | The tabs in the bar of the desktop app |
| `built-in.ts` | Puts a component of the look around one of Pi Roam |
| `messages.ts` | The texts, in English and German |

## What Pi Roam does not promise

These parts use something that a new Pi Roam can change without notice:

| Part | It uses | If that changes |
|---|---|---|
| `one-row.tsx` | the name of the title row, and the grid of panes in the list of components | the window has two rows |
| `built-in.ts` | the built-in message box, tab, list foot and request card, from the list of components | that part looks like Pi Roam's own |
| `footer.tsx` | the name of the popover on the page (`data-figure-detail`) | cost and plan usage are not in the popover |
| `look.css` | `data-*` names, and the order of elements in some parts | that part loses some of its styles |

After an update of Pi Roam, run `bun run test`. `test/names.test.ts` names each token and each `data-*` name that is gone.

## Font and icons

- `fonts/inter.woff2` is Inter Variable under the SIL Open Font License, see `fonts/LICENSE.txt`. The Pi serves it itself.
- `icons/turn.png` is the light of the moving mark. `icons/turn.ts` makes it. It is an image, because all copies of an image move together, and because an animation of each mark costs the page a new style in each frame.
- `icons/lucide.tsx` has single icons of [Lucide](https://lucide.dev) under the ISC License, see `icons/LICENSE.txt`.
