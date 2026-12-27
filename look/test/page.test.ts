// The look in a real browser: the font, the list, the message box and its row, requests, the keyboard, contrast, and the
// one row at the top of the desktop app.
// It runs only when asked: `PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> bun run test`. It takes the colors of Pi Roam.
// `OTHERS=<folder of a plugin>` tests the look together with that plugin, such as other colors.

import assert from "node:assert/strict";
import { resolve } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type EpochMs, Question } from "@earendil-works/pi-roam/v1";
import { ReadAt, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	agentAsks,
	BROWSER_SKIP,
	DESKTOP,
	type OpenedPage,
	openPage,
	owner,
	PHONE,
	SHOTS,
	TEST_MODEL_PROVIDER,
	thingsStore,
} from "@earendil-works/pi-roam/v1/testing";
import { APP_AREA, appWindow } from "./app-window.ts";
import { WEAK_TEXTS, type Weak } from "./audit.ts";
import { LAST_WORDS, makeWorld, type World } from "./world.ts";

const LOOK = fileURLToPath(new URL("../", import.meta.url));
/** Plugins beside the look, with a colon between two, as in `stage/stage.ts`. */
const OTHERS = (process.env.OTHERS ?? "")
	.split(":")
	.filter((folder) => folder !== "")
	.map((folder) => resolve(folder));
/** A stand-in for the figure of `svx.claude-sub`. */
const PLAN = fileURLToPath(new URL("../../stage/plan/", import.meta.url));

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A page with `plugins` and the invented world, and what the tests do with it. */
async function stage(plugins: readonly string[], colorScheme: "light" | "dark" = "light") {
	const page: OpenedPage = await openPage(
		{ plugins: [...plugins, TEST_MODEL_PROVIDER], as: owner, viewport: DESKTOP, colorScheme },
		context,
	);
	const world = await makeWorld(page.server, page.as);
	const { browser } = page;
	const ask = <T>(script: string) => browser.evaluate(script) as Promise<T>;
	const open = async (session: keyof World, words: string) => {
		await page.open(`/at/w/${world[session]}`);
		await browser.wait(`document.body.innerText.includes(${JSON.stringify(words)})`);
		await pause(500);
	};
	const width = (pixels: number, height = 880) =>
		browser.call("Emulation.setDeviceMetricsOverride", {
			width: pixels,
			height,
			deviceScaleFactor: 1,
			mobile: false,
		});
	const press = async (key: string, code: string, number: number) => {
		for (const type of ["keyDown", "keyUp"])
			await browser.call("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode: number });
	};
	/** Adds a view of the session beside the chat. */
	const beside = async (view: string) => {
		await ask(`void [...document.querySelectorAll("[data-coding-add]")].at(-1).click()`);
		await browser.click(`[data-coding-add-item^="${view}"]`);
		await pause(1200);
	};
	/** How many different pictures an element gives in more than one turn of the moving mark: 1 is still. */
	const pictures = async (selector: string) => {
		const clip = { ...(await browser.box(selector)), scale: 2 };
		const seen = new Set<string>();
		for (let picture = 0; picture < 8; picture += 1) {
			const { data } = (await browser.call("Page.captureScreenshot", { format: "png", clip })) as { data: string };
			seen.add(data);
			await pause(150);
		}
		return seen.size;
	};
	return { page, browser, ask, open, width, press, beside, pictures, world };
}
type Stage = Awaited<ReturnType<typeof stage>>;

/** Where the parts at the top of the page are, in whole pixels. */
type Top = {
	/** The form of the bar: `row` lies over the app, `desktop` stands over it. */
	readonly bar: string;
	/** Whether the tabs went up into the bar. */
	readonly tabs: "up" | "down" | null;
	/** Where the first pane begins. */
	readonly pane: number;
	/** The controls that stand under the buttons of the window. */
	readonly underButtons: readonly string[];
	/** The tabs, "+" and "..." that the bar covers. */
	readonly covered: readonly string[];
};
const TOP = `(() => {
	const area = ${JSON.stringify(APP_AREA)};
	const box = (it) => it.getBoundingClientRect();
	const middle = (it) => ({ x: box(it).left + box(it).width / 2, y: box(it).top + box(it).height / 2 });
	const inside = ({ x, y }, at) => x > at.left && x < at.right && y > at.top && y < at.bottom;
	const name = (it) => it.getAttribute("aria-label") ?? it.textContent.trim();
	const seen = (it) => box(it).width > 0 && it.checkVisibility({ visibilityProperty: true, opacityProperty: true });
	const controls = [...document.querySelectorAll("button, a[href], [role=tab]")].filter(seen);
	const slots = [...document.querySelectorAll("[data-title-bar-slot]")].map(box).filter(({ width }) => width > 0);
	return {
		bar: document.querySelector("[data-title-bar]").dataset.topBar,
		tabs: document.querySelector("[data-title-row]")?.dataset.titleRow ?? null,
		pane: Math.round(document.querySelector("[data-pane-body]")?.getBoundingClientRect().top ?? -1),
		underButtons: controls.filter((it) => {
			const { x, y } = middle(it);
			// What scrolled away under the bar is not there for a pointer.
			return box(it).left < area.x - 1 && y < area.height && it.contains(document.elementFromPoint(x, y));
		}).map(name),
		covered: controls.filter((it) => {
			const band = it.closest("[data-pane-tabs]");
			return band !== null && inside(middle(it), box(band)) && slots.some((slot) => inside(middle(it), slot));
		}).map(name),
	};
})()`;
/** Nothing stands under the buttons of the window, and the bar covers nothing. */
const FREE = { underButtons: [], covered: [] };

describe("the look", { skip: BROWSER_SKIP }, () => {
	let stand: Stage;
	before(async () => {
		stand = await stage([...OTHERS, LOOK, PLAN]);
	});
	after(() => stand?.page.close(context));

	it("has Inter from the Pi, and asks no other server", async () => {
		const { page, ask, open, browser } = stand;
		await open("voucher", LAST_WORDS);
		const font = `[...document.fonts].filter(({ family }) => family.includes("Inter Look")).map(({ status }) => status)`;
		assert.deepEqual(await ask(font), ["loaded"]);
		assert.match(await ask(`getComputedStyle(document.body).fontFamily`), /^"Inter Look", -apple-system/);
		const asked = await ask<string[]>(`performance.getEntriesByType("resource").map(({ name }) => name)`);
		assert.ok(
			asked.some((url) => url.endsWith(".woff2")),
			"the page loads a font",
		);
		assert.deepEqual(
			asked.filter((url) => /^https?:/.test(url) && !url.startsWith(`${page.origin}/`)),
			[],
		);
		await browser.screenshot(`${SHOTS}/look-session.png`);
	});

	it("keeps the list: its first width, its edge that you drag, and its small form", async () => {
		const { ask, open, browser } = stand;
		const list = () => ask<number>(`document.querySelector("[data-coding-sidebar]").getBoundingClientRect().width`);
		await open("voucher", LAST_WORDS);
		assert.equal(await list(), 287);
		await browser.drag("[data-coding-splitter]", 360, 400);
		await pause(300);
		assert.ok(Math.abs((await list()) - 360) < 6, `the list is ${await list()} px wide after a drag to 360`);
		await browser.drag("[data-coding-splitter]", 287, 400);
		await browser.click("[data-coding-rail-collapse]");
		await pause(500);
		assert.ok((await list()) < 80, "the list is small");
		await browser.click("[data-coding-rail-collapse]");
		await pause(500);
		assert.ok(Math.abs((await list()) - 287) < 6, "the list is back");
	});

	it("moves the mark of a session that works, and no other mark of the list", async () => {
		const { ask, open, browser, page, pictures, world } = stand;
		const row = (session: keyof World) => `[data-coding-rail] [data-coding-item="${world[session]}"]`;
		const mark = (session: keyof World) => `${row(session)} [data-session-mark]`;
		const things = await thingsStore(page.server.host, context);
		const failed = (attention: "failed" | "none") =>
			things.setFacts(
				{ row: world.failed, kind: SessionWorkspace.name, touchedAt: Date.now() as EpochMs, attention },
				context,
			);
		await failed("failed");
		// Read a long time ago, so the answer is new.
		await things.setMark(
			{ person: page.as.person, workspace: world.full, row: world.full, mark: ReadAt.name, value: 1 },
			context,
		);
		await open("voucher", LAST_WORDS);
		await browser.wait(`document.querySelector('${mark("full")}')?.dataset.sessionMark === "unread"`);
		await browser.wait(`document.querySelector('${mark("failed")}')?.dataset.sessionMark === "failed"`);
		assert.ok((await pictures(mark("working"))) > 3, "the mark of a session that works moves");
		assert.equal(await pictures(mark("failed")), 1);
		assert.equal(await pictures(mark("full")), 1);
		assert.equal(await ask(`document.querySelector('${mark("empty")}')`), null, "a quiet session has no mark");
		await browser.screenshot(`${SHOTS}/look-list-marks.png`);
		await failed("none");
	});

	it("has one line for a message, which grows with the text", async () => {
		const { ask, open, browser } = stand;
		/** The height of the box, and the middle of each part in it, from the top of the page. */
		const box = () =>
			ask<{ height: number; middles: number[]; words: string }>(`(() => {
				const of = (it) => it.getBoundingClientRect();
				const parts = ["[data-composer-attach]", "[data-message]", "[data-composer-send], [data-composer-stop]"];
				return {
					height: Math.round(of(document.querySelector("[data-composer-field]")).height),
					middles: parts.map((it) => of(document.querySelector(it))).map((it) => Math.round(it.top + it.height / 2)),
					words: document.querySelector("[data-message]").getAttribute("aria-placeholder"),
				};
			})()`);
		await open("voucher", LAST_WORDS);
		await browser.wait(`document.querySelector("[data-composer-attach]") !== null`);
		const rest = await box();
		assert.equal(rest.height, 46);
		assert.equal(new Set(rest.middles).size, 1, `"+", the text and Send stand in one line: ${rest.middles}`);
		assert.equal(rest.words, "Type / for commands");
		await browser.type("[data-message]", "/");
		await browser.wait(`document.querySelector("[data-suggestions]")?.textContent.includes("compact")`);
		await browser.type("[data-message]", " a long message that needs more than one line".repeat(6));
		await pause(300);
		assert.ok((await box()).height > 60, "the box grows");
		await ask(
			`void (document.querySelector("[data-message]").focus(), document.execCommand("selectAll"), document.execCommand("delete"))`,
		);
		await pause(300);
		assert.equal((await box()).height, 46);

		await open("working", "sleep 86400");
		await browser.wait(`document.querySelector("[data-composer-stop]") !== null`);
		assert.match((await box()).words, /^(⌥↩|Alt\+Enter) to queue$/, "a run says how to queue a message");
	});

	it("has a row below the box without a figure, and loses nothing", async () => {
		const { ask, open, browser } = stand;
		const seen = (within: string) =>
			ask<string>(`(() => {
				const texts = [];
				const walker = document.createTreeWalker(document.querySelector(${JSON.stringify(within)}), NodeFilter.SHOW_TEXT);
				for (let node = walker.nextNode(); node !== null; node = walker.nextNode())
					if (node.parentElement.checkVisibility() && node.parentElement.getBoundingClientRect().width > 1) texts.push(node.data.trim());
				return texts.filter((it) => it !== "").join(" | ");
			})()`);
		const closed = () => browser.wait(`document.querySelector("[data-figure-detail], [data-command-menu]") === null`);
		const leave = () => stand.press("Escape", "Escape", 27);

		await open("voucher", LAST_WORDS);
		await browser.wait(`document.querySelector("[data-look-branch]") !== null`);
		assert.equal(await seen("[data-composer-footer]"), "storefront | This device | main | faux-thinking | high");

		await browser.click('[data-figure="context"]');
		await browser.wait(`document.querySelector("[data-look-plan] button") !== null`);
		const detail = await seen("[data-figure-detail]");
		for (const words of ["Context", "Free", "Cache hit rate", "Cost, this session", "Last answer", "5h 12% · 7d 31%"])
			assert.ok(detail.includes(words), `the popover of the meter has "${words}": ${detail}`);
		await browser.screenshot(`${SHOTS}/look-meter.png`);
		await leave();
		await closed();

		const under = (selector: string) =>
			ask<boolean>(`(() => {
				const { x, y, width, height } = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
				return document.elementFromPoint(x + width / 2, y + height / 2).closest("[data-look-place] > button") !== null;
			})()`);
		assert.ok(await under("[data-look-folder]"), "a press on the folder is a press on the button of the location");
		assert.ok(await under("[data-look-machine]"), "so is a press on the machine");
		await browser.click("[data-look-place] > button");
		await browser.wait(`document.querySelector("[data-command-menu]")?.textContent.includes("Change location")`);
		await leave();
		await closed();
		await browser.click("[data-providers-model-trigger]");
		await browser.wait(`document.querySelector("[data-providers-models]") !== null`);
		await leave();
		await browser.click("[data-look-branch]");
		await browser.wait(`document.querySelector("[data-vcs-pane]") !== null`);
		await browser.click("[data-pane-close]");
	});

	it("reaches each part of the row below the box with the keyboard", async () => {
		const { ask, open, press } = stand;
		await open("voucher", LAST_WORDS);
		await stand.browser.wait(`document.querySelector("[data-look-branch]") !== null`);
		await ask(`void document.querySelector("[data-composer-attach]").focus()`);
		const stops: string[] = [];
		for (let stop = 0; stop < 5; stop += 1) {
			await press("Tab", "Tab", 9);
			stops.push(
				await ask<string>(`document.activeElement.getAttribute("aria-label") ?? document.activeElement.tagName`),
			);
		}
		assert.deepEqual(
			stops.map((it) => it.replace(/:.*/, "")),
			["Where it works", "Branch main", "Model", "Thinking level", "Context"],
		);
		await press("Enter", "Enter", 13);
		await ask(`void document.activeElement.click()`);
		await stand.browser.wait(`document.querySelector("[data-look-cost]") !== null`);
		await press("Escape", "Escape", 27);
	});

	it("warns when the context or the plan is near its end", async () => {
		const { ask, open, browser } = stand;
		const plan = `document.querySelector("[data-composer-footer] button[data-level]")?.checkVisibility() === true`;
		const meter = `document.querySelector('[data-look-run] [role="meter"]')`;
		const color = () => ask<string>(`getComputedStyle(${meter}.firstElementChild.firstElementChild).backgroundColor`);
		const token = (name: string) =>
			ask<string>(`(() => {
				const it = document.body.appendChild(document.createElement("i"));
				it.style.color = "var(--semantic-color-${name})";
				const found = getComputedStyle(it).color;
				it.remove();
				return found;
			})()`);
		await open("voucher", LAST_WORDS);
		assert.equal(await ask(plan), false, "far from a limit, the plan is only in the popover");
		assert.equal(await color(), await token("background-fill-primary-information"));
		await open("full", "The log has no error.");
		await browser.wait(`${meter}.dataset.semantic === "warning"`);
		assert.equal(await color(), await token("border-warning"));
		await browser.screenshot(`${SHOTS}/look-context-warning.png`);
		// From 95 % on Pi Roam says "negative" at the same place. It compacts the context before that.
		await ask(`void (${meter}.dataset.semantic = "negative")`);
		assert.equal(await color(), await token("border-negative"));
		await ask(`localStorage.setItem("plan", "warning")`);
		await open("voucher", LAST_WORDS);
		assert.equal(await ask(plan), true, "near a limit, the plan stands in the row");
		await browser.screenshot(`${SHOTS}/look-plan-warning.png`);
		await ask(`localStorage.removeItem("plan")`);
	});

	it("says which session waits for the person, until it has the answer", async () => {
		const { ask, open, browser, page, world } = stand;
		const dot = `getComputedStyle(document.querySelector('[data-coding-item="${world.empty}"] > :first-child'), "::after").content`;
		await open("voucher", LAST_WORDS);
		assert.equal(await ask(dot), "none");
		await agentAsks(
			page.server.host,
			world.empty,
			Question,
			{ input: { question: "Shall I go on?" }, why: "" },
			context,
		);
		await browser.wait(`${dot} !== "none"`);
		assert.match(await ask(dot), /Needs your input/, "a screen reader hears it");
		await open("empty", "Shall I go on?");
		await browser.wait(`document.querySelector("[data-look-needs-input]") !== null`);
		await browser.screenshot(`${SHOTS}/look-request.png`);
		await ask(
			`void [...document.querySelectorAll("[data-look-request] button")].find((it) => it.textContent === "Decline").click()`,
		);
		await browser.wait(`document.querySelector("[data-look-needs-input]") === null && ${dot} === "none"`);
	});

	it("has the name of the session in the head, and the person in the foot of the list", async () => {
		const { ask, open, browser } = stand;
		const people = `[...document.querySelectorAll("[data-account]")].map((it) => it.closest("[data-title-bar]") ? "bar" : "list")`;
		await open("voucher", LAST_WORDS);
		assert.equal(
			await ask(`document.querySelector("[data-pane-title]").textContent`),
			"Voucher is missing from the total",
		);
		assert.deepEqual(await ask(people), ["list"]);
		await browser.click("[data-coding-rail-collapse]");
		await pause(500);
		assert.deepEqual(await ask(people), ["bar"]);
		assert.equal(await ask(`document.querySelectorAll("[data-title-bar-title]").length`), 0, "the name shows once");
		await browser.click("[data-coding-rail-collapse]");
		await pause(500);
	});

	it("shows the buttons of an answer only under the pointer or with the focus", async () => {
		const { ask, open, browser } = stand;
		const foot = `getComputedStyle(document.querySelector("[data-transcript-answer-foot]")).opacity`;
		await open("voucher", LAST_WORDS);
		await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 });
		await pause(300);
		assert.equal(await ask(foot), "0");
		await ask(`void document.querySelector("[data-transcript-answer-foot] button").focus({ focusVisible: true })`);
		await pause(300);
		assert.equal(await ask(foot), "1");
	});

	it("shows where the keyboard is", async () => {
		const { ask, open, press } = stand;
		await open("voucher", LAST_WORDS);
		await ask(`void document.querySelector("[data-coding-new]").focus()`);
		// The marks of an element and of the boxes around it, which can draw the ring for it.
		const marks = (element: string) => `(() => {
			const seen = [];
			let at = ${element};
			for (let left = 5; at !== null && left > 0; left -= 1, at = at.parentElement)
				for (const part of [undefined, "::before", "::after"]) {
					const style = getComputedStyle(at, part);
					seen.push(style.outlineStyle === "none" ? "" : style.outline, style.boxShadow, style.borderColor, style.backgroundColor);
				}
			return JSON.stringify(seen);
		})()`;
		const unseen: string[] = [];
		for (let stop = 0; stop < 30; stop += 1) {
			await press("Tab", "Tab", 9);
			await pause(180);
			const focused = await ask<string>(marks("document.activeElement"));
			const name = await ask<string>(`(() => {
				globalThis.__stop = document.activeElement;
				return __stop.outerHTML.slice(0, 120);
			})()`);
			await ask(`__stop.blur()`);
			await pause(180);
			if (focused === (await ask<string>(marks("__stop")))) unseen.push(name);
			await ask(`void __stop.focus({ focusVisible: true })`);
		}
		assert.deepEqual(unseen, []);
	});

	it("does not move with reduced motion", async () => {
		const { ask, browser, open, pictures } = stand;
		const inChat = "[data-transcript-working] [data-working]";
		const inList = "[data-coding-rail] [data-coding-item] [data-working]";
		const dots = (selector: string) =>
			ask<number>(
				`getComputedStyle(document.querySelector('${selector}')).maskImage.split("radial-gradient").length - 1`,
			);
		const motion = (value: string) =>
			browser.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value }] });
		const duration = `getComputedStyle(document.documentElement).getPropertyValue("--semantic-transition-feedback-duration")`;
		// Pi Roam's fades at the end of a scroller follow the scroll position, not the time.
		const moving = `document.getAnimations().filter((it) => it.timeline instanceof DocumentTimeline).length`;
		await motion("reduce");
		await open("working", "sleep 86400");
		assert.notEqual(Number.parseFloat(await ask(duration)), 0.1, "the look leaves the motion to Pi Roam");
		assert.equal(await ask(moving), 0);
		for (const mark of [inChat, inList]) {
			assert.equal(await pictures(mark), 1, `${mark} is still`);
			assert.equal(await dots(mark), 6, "and still not the one dot of the other marks");
		}
		await motion("no-preference");
		for (const mark of [inChat, inList]) assert.ok((await pictures(mark)) > 3, `${mark} moves again`);
	});

	it("is readable on a desktop and on a phone", async () => {
		const { ask, open, browser, page, beside } = stand;
		const weak: (Weak & { readonly screen: string })[] = [];
		const read = async (screen: string) => {
			await pause(500);
			weak.push(...(await ask<Weak[]>(WEAK_TEXTS)).map((it) => ({ ...it, screen })));
		};
		for (const viewport of [DESKTOP, PHONE]) {
			const phone = viewport === PHONE;
			const on = phone ? "phone" : "desktop";
			await browser.size(viewport);
			await open("failed", "Two checks failed.");
			await read(`${on}: failed steps`);
			await open("voucher", LAST_WORDS);
			await read(`${on}: the end of a session`);
			await ask(`void document.querySelector("[data-transcript-scroller]").scrollTo({ top: 0 })`);
			await read(`${on}: the start of a session`);
			await browser.click("[data-transcript-activity]");
			await read(`${on}: steps`);
			await browser.screenshot(`${SHOTS}/look-${on}-steps.png`);
			if (!phone) {
				await beside("pi.vcs");
				await read(`${on}: changes`);
				await browser.screenshot(`${SHOTS}/look-${on}-changes.png`);
			}
			await open("voucher", LAST_WORDS);
			if (phone) {
				await browser.click("[data-coding-rail-open]");
				await read(`${on}: the list`);
				await browser.screenshot(`${SHOTS}/look-${on}-list.png`);
			}
			await browser.click(`${phone ? "[data-coding-drawer] " : ""}[data-coding-pi-settings]`);
			await read(`${on}: settings`);
			await browser.screenshot(`${SHOTS}/look-${on}-settings.png`);
			await page.open("/?app=pi.chrome.plugins");
			await browser.wait(`document.querySelector("[data-chrome-plugin='look']") !== null`);
			await read(`${on}: plugins`);
			await page.open("/");
			await browser.wait(`document.querySelector("#root button, #root a") !== null`);
			await read(`${on}: home`);
		}
		await browser.size(DESKTOP);
		assert.deepEqual(weak, []);
	});

	it("has only the yellow dot for a session that works and waits for the person", async () => {
		const { ask, open, browser, page, pictures, world } = stand;
		const mark = `[data-coding-rail] [data-coding-item="${world.working}"] [data-session-mark="working"]`;
		const seen = `getComputedStyle(document.querySelector('${mark} > [data-working]')).visibility`;
		await open("voucher", LAST_WORDS);
		assert.equal(await ask(seen), "visible");
		await agentAsks(
			page.server.host,
			world.working,
			Question,
			{ input: { question: "Which build?" }, why: "" },
			context,
		);
		await browser.wait(`${seen} === "hidden"`);
		assert.equal(await pictures(mark), 1);
	});

	it("has no error on the page", () => assert.deepEqual(stand.browser.errors, []));
});

describe("the one row at the top of the desktop app", { skip: BROWSER_SKIP }, () => {
	let stand: Stage;
	/** Plays the app from the next page on, and maybe breaks a part of Pi Roam. */
	let script: string | undefined;
	const app = async (source: string | undefined) => {
		const { browser } = stand;
		if (script !== undefined) await browser.call("Page.removeScriptToEvaluateOnNewDocument", { identifier: script });
		script = undefined;
		if (source === undefined) return;
		const answer = await browser.call("Page.addScriptToEvaluateOnNewDocument", { source });
		script = (answer as { identifier: string }).identifier;
	};
	const top = () => stand.ask<Top>(TOP);

	before(async () => {
		stand = await stage([...OTHERS, LOOK]);
		await app(appWindow());
		await stand.width(1360);
		await stand.open("voucher", LAST_WORDS);
	});
	after(() => stand?.page.close(context));

	it("has the tabs in the bar", async () => {
		assert.deepEqual(await top(), { bar: "row", tabs: "up", pane: 44, ...FREE });
		await stand.browser.screenshot(`${SHOTS}/look-app-session.png`);
	});

	it("has a list that ends after the controls of the window", async () => {
		const list = `document.querySelector("[data-coding-sidebar]").getBoundingClientRect().right`;
		assert.equal(await stand.ask(list), APP_AREA.x);
	});

	it("has them there with panes side by side and with a small list", async () => {
		await stand.browser.click("[data-transcript-activity]");
		await stand.beside("pi.files");
		await stand.beside("pi.vcs");
		assert.deepEqual(await top(), { bar: "row", tabs: "up", pane: 44, ...FREE });
		await stand.browser.screenshot(`${SHOTS}/look-app-panes.png`);
		await stand.browser.click("[data-coding-rail-collapse]");
		await pause(600);
		assert.deepEqual(await top(), { bar: "row", tabs: "up", pane: 44, ...FREE });
		await stand.browser.screenshot(`${SHOTS}/look-app-small-list.png`);
		await stand.browser.click("[data-coding-rail-collapse]");
		await pause(600);
	});

	it("puts them below the bar in a narrow window", async () => {
		await stand.width(800);
		await pause(400);
		assert.deepEqual(await top(), { bar: "row", tabs: "down", pane: 88, ...FREE });
		await stand.browser.screenshot(`${SHOTS}/look-app-narrow.png`);
		await stand.width(1360);
		await pause(400);
		assert.equal((await top()).tabs, "up");
	});

	it("lets the window be dragged from each empty part of the row, but not from a tab", async () => {
		const { ask } = stand;
		const under = (x: string, y: string) =>
			ask<boolean>(`(async () => (await window.__app.ask(${x}, ${y})) === null)()`);
		const right = (selector: string) => `document.querySelector('${selector}').getBoundingClientRect().right`;
		assert.equal(await under("240", "22"), true, "over the list");
		assert.equal(await under(`${right("[data-pane-tabs]")} - 40`, "22"), true, "beside the tabs");
		assert.equal(await under(`${right("[data-pane-tab]")} - 20`, "22"), false, "on a tab");
		assert.equal(await under(`${right("[data-pane-tabs]")} - 40`, "300"), false, "on the chat");
	});

	it("closes a tab that is not selected", async () => {
		const { ask, browser } = stand;
		const tabs = () => ask<number>(`document.querySelectorAll("[data-pane-tab]").length`);
		const count = await tabs();
		const at = await browser.box(`[data-pane-tab]:not([data-active]) [data-pane-close]`);
		const point = { x: at.x + at.width / 2, y: at.y + at.height / 2 };
		await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...point });
		await pause(300);
		for (const type of ["mousePressed", "mouseReleased"])
			await browser.call("Input.dispatchMouseEvent", { type, ...point, button: "left", clickCount: 1 });
		await pause(500);
		assert.equal(await tabs(), count - 1);
	});

	it("keeps the bar over a screen without tabs, and takes the bar of Pi Roam outside the coding app", async () => {
		const { browser, page } = stand;
		await browser.click("[data-coding-pi-settings]");
		await pause(900);
		const settings = await top();
		assert.deepEqual([settings.bar, settings.underButtons], ["row", []]);
		await browser.screenshot(`${SHOTS}/look-app-settings.png`);
		await page.open("/");
		await browser.wait(`document.querySelector("#root button, #root a") !== null`);
		await pause(500);
		const home = await top();
		assert.deepEqual([home.bar, home.underButtons], ["desktop", []]);
	});

	it("fits a bar that is higher, that starts lower, or that the app does not have", async () => {
		for (const [area, pane] of [
			[{ ...APP_AREA, height: 52 }, 52],
			[{ ...APP_AREA, y: 28 }, 72],
			[{ x: 0, y: 0, height: 0, right: 0 }, 44],
		] as const) {
			await app(appWindow({ area }));
			await stand.open("voucher", LAST_WORDS);
			const { tabs, pane: found } = await top();
			assert.deepEqual([tabs, found], ["up", pane], JSON.stringify(area));
		}
	});

	it("goes back to two rows if a new Pi Roam changes a part", async () => {
		// As if the list no longer kept the height of the row free.
		await app(`${appWindow()}
			const changed = new CSSStyleSheet();
			changed.replaceSync(":root:root:root:root:root [data-coding-title-row] { block-size: 0 !important }");
			document.adoptedStyleSheets = [changed];`);
		await stand.open("voucher", LAST_WORDS);
		stand.browser.allowWarnings("the look says that it goes back to two rows");
		assert.deepEqual(await top(), { bar: "desktop", tabs: null, pane: 88, ...FREE });
	});

	it("leaves the row of a browser to Pi Roam", async () => {
		await app(undefined);
		await stand.open("voucher", LAST_WORDS);
		const { bar, tabs } = await top();
		assert.deepEqual([bar, tabs], ["row", "up"]);
		assert.deepEqual(stand.browser.errors, []);
	});
});

describe("the look alone", { skip: BROWSER_SKIP }, () => {
	for (const scheme of ["light", "dark"] as const)
		it(`works with Pi Roam's own ${scheme} colors`, async () => {
			const { page, ask, open, browser } = await stage([LOOK], scheme);
			try {
				await open("voucher", LAST_WORDS);
				const [list, content] = await ask<string[]>(`[
					getComputedStyle(document.querySelector("[data-coding-sidebar]")).backgroundColor,
					getComputedStyle(document.querySelector("[data-coding-app] > main")).backgroundColor,
				]`);
				assert.notEqual(list, content, "the list is darker than the content");
				await browser.screenshot(`${SHOTS}/look-alone-${scheme}.png`);
				assert.deepEqual(await ask(WEAK_TEXTS), []);
				assert.deepEqual(browser.errors, []);
			} finally {
				await page.close(context);
			}
		});
});
