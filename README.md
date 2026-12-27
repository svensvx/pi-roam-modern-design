# Modern Design for Pi Roam

Two plugins for [Pi Roam](https://pi.dev/roam): a flat, quiet look with a plain list, a calm chat and a one-line message box, and warm paper colors that you can turn off.

![Pi Roam with the look, in its own light colors: the list of sessions at the left, a chat with a finished fix at the right, and the message box below it](docs/session.webp)

*The look with Pi Roam's own colors, in the light theme.*

**After the installation, the warm colors of [Flexoki Light](https://stephango.com/flexoki) by Steph Ango are on.** [The second picture](#the-whole-setup) shows them. They are a plugin of their own: turn it off to get the colors of the picture above.

This is an independent project. Earendil makes Pi Roam. It did not make this design and does not endorse it.

## Install

You need Pi Roam 1.12 or newer. The machine that runs your Pi needs Git and [Node.js](https://nodejs.org) with npm.

On the Plugins page of your Pi, choose **Add plugin** and enter:

```
https://github.com/svensvx/pi-roam-modern-design
```

The installation takes up to a minute. Then reload the page.

If it stops with `installing its dependencies failed`: install Node.js with npm, restart Pi, and add the plugin again.

## The two plugins

| Plugin | What it does |
| --- | --- |
| **Look** | The shapes, sizes, spaces and the font [Inter](https://rsms.me/inter/). It has no colors of its own. |
| **Flexoki Light** | The colors, on each page. It is always light, also when your device is dark. |

The address installs both. To use only one, turn the other one off on the Plugins page and reload.

- **Only the look:** it takes the colors of Pi Roam, and it follows your light or dark theme.
- **Only the colors:** Pi Roam keeps its own shapes and font.

## What changes

- **The list** has only the names of the sessions. A mark at the end of a row says what matters: six moving dots for a session that works, a yellow dot for one that needs you, a red one for a failure and a blue one for a new answer.
- **The chat** shows the steps of a run as one line of quiet text. Copy and Quote show under the pointer.
- **The message box** is one line and grows with your text. Below it are the folder, the git branch, the model and a small meter.
- **The meter** shows how full the context is. A press on it shows the context, the cache and the cost.
- **The desktop app** has the tabs in the bar of the window. A phone gets the same design.

[look/README.md](look/README.md) and [flexoki/README.md](flexoki/README.md) have all details.

## The whole setup

This design is one of three repositories that I made for Pi Roam. Add each address in the same way with **Add plugin**:

| Address | What you get |
| --- | --- |
| https://github.com/svensvx/pi-roam-modern-design | This repository: the look and the Flexoki Light colors. |
| https://github.com/svensvx/pi-roam-plugins | Question cards, a to-do list and a web search for your agents. The web search needs your own key of DeepSeek, Exa or both. |
| https://github.com/svensvx/pi-roam-claude-sub | The Claude models of your Claude Pro or Max plan. It needs Claude Code. |

![A chat with a question that has three options and a preview, and below it a to-do list of six steps](docs/setup.webp)

*The design with the Flexoki Light colors, together with a question card and the to-do list of pi-roam-plugins.*

I also use two plugins **by other people**:

| Address | What you get |
| --- | --- |
| https://github.com/badlogic/pi-roam-browser | A Chromium browser beside the chat, which you and your agent use together. By badlogic, from a plugin by Roland Kakonyi. |
| https://github.com/badlogic/pi-roam-coordinator | One conversation that splits your work into threads and shows which ones work, wait for you or are done. By badlogic. |

## Go back

Turn the plugins off on the Plugins page, or remove them there. Then reload the page. Your sessions do not change.

## Updates of Pi Roam

Some parts of the look use names that Pi Roam does not promise to keep. After an update, such a part can look like Pi Roam's own until this repository has a fix. [The list of these parts](look/README.md#what-pi-roam-does-not-promise) says what happens to each one.

## Credits and license

[Flexoki](https://stephango.com/flexoki) is by Steph Ango (MIT). [Inter](https://rsms.me/inter/) is by Rasmus Andersson and others ([SIL Open Font License](look/fonts/LICENSE.txt)). The icons are from [Lucide](https://lucide.dev) ([ISC License](look/icons/LICENSE.txt)).

All other parts are under the [MIT License](LICENSE). To work on the plugins, read [AGENTS.md](AGENTS.md).
