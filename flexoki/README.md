# Flexoki Light

Draws each page of Pi Roam in [Flexoki Light](https://stephango.com/flexoki), the color scheme by Steph Ango. The page is always light, also at night and on a sign-in page.

## Behavior

- The colors apply to each person and each browser of this Pi. An open page gets them at its next reload.
- The page ignores System and Dark in Your settings → Preferences → Theme. Set Theme to Light too: the frame of the desktop app follows that setting, not the page.
- There is no dark version.
- To get the colors of Pi back, turn the plugin off on the Plugins page and reload.

## Colors

`colors.ts` changes the color tokens of Pi Roam. Red, blue and purple text has the step 600 of Flexoki. Yellow, green and cyan text has the darker step 700, because 600 is hard to read as small text on paper.

These parts keep the colors of Pi:

- the logos;
- the 16 colors that programs use in the Terminals pane. Pi Roam calculates them from the background and text color, and a plugin cannot replace them;
- the dots of the working mark, which are an image;
- HTML widgets, which bring their own colors.

## How it works

A script in the head of each page adds the colors before the first paint. It also puts `data-color-scheme="light"` back each time the page frame changes it.

After an update of Pi Roam, run `bun run test`. The test names each token that has no Flexoki color yet.
