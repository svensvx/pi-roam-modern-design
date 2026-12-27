// The names of Pi Roam that the look uses: tokens, `data-*` names and one name of the title row. A rule on a name that a
// new Pi Roam no longer has does nothing, without an error, so this test says which names are gone.
//
// To ask another Pi Roam before an update: `PI_ROAM_PACKAGES=<its folder @earendil-works> bun run test`.

import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const LOOK = fileURLToPath(new URL("../", import.meta.url));
const PACKAGES = process.env.PI_ROAM_PACKAGES ?? join(LOOK, "../node_modules/@earendil-works");

const read = (folder: string, files: string) =>
	globSync(files, { cwd: folder })
		.map((file) => readFileSync(join(folder, file), "utf8"))
		.join("\n");
const names = (text: string, name: RegExp) => new Set([...text.matchAll(name)].map(([, found]) => found ?? ""));
const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");

const css = withoutComments(read(LOOK, "*.css"));
const code = withoutComments(read(LOOK, "*.tsx"));
/** Names of two other plugins: the frame of a question (`svx.ask`), and the usage of the plan (`svx.claude-sub`). */
const OTHERS = new Set(["data-ask-form", "data-level"]);
const theirs = {
	styles: [
		read(PACKAGES, "pi-roam/{src,plugins}/**/*.css"),
		read(PACKAGES, "{design-tokens,elanor-react}/dist/**/*.css"),
	].join("\n"),
	code: [
		read(PACKAGES, "pi-roam/{src,plugins}/**/*.{ts,tsx,css}"),
		read(PACKAGES, "elanor-react/dist/**/*.{js,css}"),
		read(join(PACKAGES, "../@base-ui/react"), "esm/**/*DataAttributes.js"),
	].join("\n"),
};

describe("the names of Pi Roam in the look", () => {
	it("are tokens that Pi Roam has", () => {
		const known = names(theirs.styles, /(--[a-z][a-z0-9-]*)\s*:/g);
		const set = names(theirs.code, /["'`](--[a-z][a-z0-9-]*)/g);
		const used = names(css, /(--[a-z][a-z0-9-]*)/g);
		assert.ok(used.size > 40, "the look uses tokens");
		assert.deepEqual(
			[...used].filter((name) => !name.startsWith("--look-") && !known.has(name) && !set.has(name)),
			[],
		);
	});

	it("are `data-*` names that Pi Roam has", () => {
		const known = names(theirs.code, /\b(data-[a-z][a-z0-9-]*)/g);
		const used = names(`${css}\n${code}`, /\[(data-[a-z][a-z0-9-]*)/g);
		assert.ok(used.size > 40, "the look uses `data-*` names");
		assert.deepEqual(
			[...used].filter((name) => !name.startsWith("data-look-") && !OTHERS.has(name) && !known.has(name)),
			[],
		);
	});

	it("are the key that queues a message, and the popover that gets the cost", () => {
		assert.match(read(PACKAGES, "pi-roam/plugins/transcript/composer-keys.ts"), /transcriptPlugin\.id\("queue"\)/);
		assert.match(read(PACKAGES, "pi-roam/plugins/transcript/figures.tsx"), /data-figure-detail=\{kind\}/);
	});

	it("are the title row that `one-row.tsx` gives to the panes", () => {
		assert.match(code, /namedContext<TitleRow \| null>\("pi\.chrome\.title-row"/);
		assert.match(
			read(PACKAGES, "pi-roam/plugins/chrome/title-row.ts"),
			/namedContext<TitleRow \| null>\(chromePlugin\.id\("title-row"\)/,
		);
	});
});
