// Takes a picture of the README from a running stage (`stage.ts`), as a window with round corners on nothing:
//
//   PORT=4778 bun run picture session     docs/session.webp, from a stage with PLUGINS=look: the colors of Pi Roam
//   PORT=4778 bun run picture setup       docs/setup.webp, from a stage with both plugins and with OTHERS (the question
//                                         cards, the to-do list): the Flexoki colors
//
// It needs `cwebp` (`brew install webp`): a picture without loss is smaller than a PNG, and its colors are exact.

import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { FLEXOKI_LIGHT } from "../flexoki/colors.ts";

const PICTURES = {
	session: {
		session: "Voucher is missing from the total",
		words: "too?",
		opens: ["infra"],
		height: 800,
		flexoki: false,
	},
	// The end of the chat: the window begins between the line of the calls and the card of the question.
	setup: { session: "Rebuild the cart page", words: "Skip", opens: [], height: 832, flexoki: true },
};

const name = process.argv[2] ?? "";
if (!Object.hasOwn(PICTURES, name)) throw new Error(`which picture: ${Object.keys(PICTURES).join(" or ")}?`);
const { session, words, opens, height, flexoki } = PICTURES[name as keyof typeof PICTURES];

/** Stops when the stage has the wrong colors for this picture. */
const COLORS = `(() => {
	const page = getComputedStyle(document.documentElement).getPropertyValue("--primitive-color-graphite-10").trim();
	if ((page === ${JSON.stringify(FLEXOKI_LIGHT["primitive-color-graphite-10"])}) !== ${flexoki})
		throw new Error("this picture needs a stage ${flexoki ? "with" : "without"} flexoki, see PLUGINS in stage.ts");
})()`;
/** Opens projects of the list. The project of the session is open already. */
const LIST = `(() => {
	for (const fold of document.querySelectorAll('[data-coding-fold][aria-expanded="false"]'))
		if (${JSON.stringify(opens)}.some((name) => fold.ariaLabel.endsWith(name))) fold.click();
	document.activeElement.blur();
})()`;
/**
 * The corners of a window, and a thin line around it. `app-window.ts` draws Back, Forward and Home in a fixed gray: here
 * they get the gray of the page. A `<style>` is not allowed on the page.
 */
const CORNERS = `(() => {
	const sheet = new CSSStyleSheet();
	sheet.replaceSync(\`
		html, body { background: transparent !important; }
		#root { position: fixed; inset: 0; clip-path: inset(0 round 12px); }
		body::after { position: fixed; inset: 0; z-index: 9999; border-radius: 12px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primitive-color-black) 18%, transparent); content: ""; pointer-events: none; }
		html > div > svg path { stroke: var(--primitive-color-graphite-600); }
	\`);
	document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
})()`;

const stage = `http://127.0.0.1:${process.env.PORT ?? 4777}`;
// Else the bar of the window says that a plugin changed. The picture waits until it does not.
await fetch(`${stage}/apply`);
const png = join(tmpdir(), `pi-roam-${name}.png`);
const answer = await fetch(stage, {
	method: "POST",
	body: JSON.stringify({
		steps: [
			["open", `/at/w/{${session}}`],
			["wait", `document.body.innerText.includes(${JSON.stringify(words)})`],
			["eval", COLORS],
			["pause", 800],
			["eval", LIST],
			["eval", CORNERS],
			["wait", `!/plugins? changed/.test(document.body.innerText)`],
			["pause", 800],
		],
		app: "buttons",
		width: 1180,
		height,
		out: png,
	}),
});
const said = await answer.text();
if (said.startsWith("FAILED")) throw new Error(said);
const webp = fileURLToPath(new URL(`../docs/${name}.webp`, import.meta.url));
execFileSync("cwebp", ["-quiet", "-lossless", "-z", "9", png, "-o", webp]);
rmSync(png);
console.log(webp);
