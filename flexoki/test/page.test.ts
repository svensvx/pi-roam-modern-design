// The page in a real browser on a dark device: Flexoki Light from the start, and it stays. It runs only when asked:
// `PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> bun run test`.

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP, DESKTOP, type OpenedPage, openPage, owner, SHOTS } from "@earendil-works/pi-roam/v1/testing";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

/** What the page shows: its theme, its background and text, and the first color for the browser's bar. */
const LOOK = `(() => {
	const body = getComputedStyle(document.body);
	return {
		theme: document.documentElement.dataset.colorScheme,
		background: body.backgroundColor,
		text: body.color,
		scheme: getComputedStyle(document.documentElement).colorScheme,
	};
})()`;
const LIGHT = { theme: "light", background: "rgb(255, 252, 240)", text: "rgb(16, 15, 15)", scheme: "light" };

describe("the page", { skip: BROWSER_SKIP }, () => {
	let page: OpenedPage;

	before(async () => {
		page = await openPage({ plugins: [ROOT], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	});
	after(() => page?.close(context));

	it("is Flexoki Light on a dark device", async () => {
		await page.open("/");
		await page.browser.wait(`document.querySelector("#root button") !== null`);
		assert.deepEqual(await page.browser.evaluate(LOOK), LIGHT);
		await page.browser.screenshot(`${SHOTS}/flexoki-home.png`);
	});

	it("stays light when something asks for dark or for the device's theme", async () => {
		for (const change of [`root.dataset.colorScheme = "dark"`, "delete root.dataset.colorScheme"]) {
			await page.browser.evaluate(
				`(() => { const root = document.documentElement; ${change}; return Promise.resolve(); })()`,
			);
			assert.deepEqual(await page.browser.evaluate(LOOK), LIGHT);
		}
		assert.deepEqual(page.browser.errors, []);
	});
});
