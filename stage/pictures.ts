// Takes a picture of a README from a running stage (`stage.ts`): the page as in a browser, with round corners on nothing.
// The names are the names of the files:
//
//   PORT=4778 bun run picture session               the look alone
//   PORT=4778 bun run picture setup                 the look, the colors, the question cards and the to-do list
//
// and for the README of https://github.com/svensvx/pi-roam-flexoki, with `OUT=../pi-roam-flexoki/docs`:
//
//   PORT=4778 bun run picture colors                the colors alone
//   PORT=4778 bun run picture with-modern-design    the look and the colors
//
// Without `OUT` the pictures go to `docs/`. AGENTS.md has the stage for each one, and the script stops at a wrong stage.
// It needs `cwebp` (`brew install webp`): a picture without loss is smaller than a PNG, and its colors are exact.

import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const VOUCHER = { session: "Voucher is missing from the total", words: "too?", opens: ["infra"], height: 800 };
const PICTURES = {
	session: { ...VOUCHER, look: true, colors: false },
	// The end of the chat: the window begins between the line of the calls and the card of the question.
	setup: { session: "Rebuild the cart page", words: "Skip", opens: [], height: 832, look: true, colors: true },
	// The shapes of Pi Roam need more room for the same chat.
	colors: { ...VOUCHER, height: 940, look: false, colors: true },
	"with-modern-design": { ...VOUCHER, look: true, colors: true },
};

const name = process.argv[2] ?? "";
if (!Object.hasOwn(PICTURES, name)) throw new Error(`which picture: ${Object.keys(PICTURES).join(", ")}?`);
const { session, words, opens, height, look, colors } = PICTURES[name as keyof typeof PICTURES];

/** Stops at a stage with other plugins than the picture needs: the look has a font, and Flexoki Light a paper. */
const PLUGINS = `(() => {
	const root = getComputedStyle(document.documentElement);
	const look = [...document.fonts].some(({ family }) => family.includes("Inter Look"));
	const colors = root.getPropertyValue("--primitive-color-graphite-10").trim() === "#fffcf0";
	if (look !== ${look} || colors !== ${colors})
		throw new Error("this picture needs a stage with look: ${look}, colors: ${colors}. It has look: " + look + ", colors: " + colors);
})()`;
/** Opens projects of the list. The project of the session is open already. */
const LIST = `(() => {
	for (const fold of document.querySelectorAll('[data-coding-fold][aria-expanded="false"]'))
		if (${JSON.stringify(opens)}.some((name) => fold.ariaLabel.endsWith(name))) fold.click();
	document.activeElement.blur();
})()`;
/** Round corners, and a thin line around the page. A `<style>` is not allowed on the page. */
const CORNERS = `(() => {
	const sheet = new CSSStyleSheet();
	sheet.replaceSync(\`
		html, body { background: transparent !important; }
		#root { position: fixed; inset: 0; clip-path: inset(0 round 12px); }
		body::after { position: fixed; inset: 0; z-index: 9999; border-radius: 12px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primitive-color-black) 18%, transparent); content: ""; pointer-events: none; }
	\`);
	document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
})()`;

const stage = `http://127.0.0.1:${process.env.PORT ?? 4777}`;
// Else the bar at the top says that a plugin changed. The picture waits until it does not.
await fetch(`${stage}/apply`);
const png = join(tmpdir(), `pi-roam-${name}.png`);
const answer = await fetch(stage, {
	method: "POST",
	body: JSON.stringify({
		steps: [
			["open", `/at/w/{${session}}`],
			["wait", `document.body.innerText.includes(${JSON.stringify(words)})`],
			["eval", PLUGINS],
			["pause", 800],
			["eval", LIST],
			["eval", CORNERS],
			["wait", `!/plugins? changed/.test(document.body.innerText)`],
			["pause", 800],
		],
		width: 1180,
		height,
		out: png,
	}),
});
const said = await answer.text();
if (said.startsWith("FAILED")) throw new Error(said);
const out =
	process.env.OUT === undefined ? fileURLToPath(new URL("../docs", import.meta.url)) : resolve(process.env.OUT);
const webp = join(out, `${name}.webp`);
execFileSync("cwebp", ["-quiet", "-lossless", "-z", "9", png, "-o", webp]);
rmSync(png);
console.log(webp);
