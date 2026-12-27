// The stage: a test server of Pi Roam with an invented world and the plugins of this repo, for pictures and as a preview.
// It stays up and does what a request asks, so that a rule can change without a new start:
//
//   PORT=4778 CHROMIUM_BIN=<chromium> bun run stage
//   curl -d '{"steps":[["open","/"],["click","[data-coding-new]"]],"out":"/tmp/x/new.png"}' localhost:4778
//   curl localhost:4778/apply    after an edit of a plugin
//   curl localhost:4778/stop
//
// It has all plugins of this repo. `PLUGINS=look` takes only that one, and `PLUGINS=` is Pi Roam as it comes. `OTHERS`
// names the folders of more plugins, with a colon between two: the colors of https://github.com/svensvx/pi-roam-flexoki,
// and the question cards and the to-do list of https://github.com/svensvx/pi-roam-plugins. The world has sessions for
// these two.
//
//   OTHERS=../pi-roam-flexoki/flexoki:../pi-roam-plugins/ask:../pi-roam-plugins/todo bun run stage
//
// With `PREVIEW=1` it is a page for a person: it prints its address, and a browser on this computer is signed in there
// as the invented person. It listens only on 127.0.0.1 and has nothing of a real Pi.

import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { DESKTOP, openPage, owner, PHONE, TEST_MODEL_PROVIDER, thingsStore } from "@earendil-works/pi-roam/v1/testing";
import { appWindow } from "../look/test/app-window.ts";
import { makeWorld } from "./world.ts";

/** One step to a picture. `{name}` in an address is the id of a session or a project of `world.ts`. */
type Step =
	| readonly ["open" | "wait" | "click" | "eval" | "hover" | "press" | "right", string]
	| readonly ["pause", number]
	| readonly ["type", string, string]
	/** With the button down on an element (`press`): moves it, and lets it go. */
	| readonly ["move" | "release" | "size", number, number]
	| readonly ["key", string, number?]
	| readonly ["motion", "reduce" | "no-preference"];

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..");
const port = Number(process.env.PORT ?? 4777);
const preview = process.env.PREVIEW === "1";

// Copied to `.stage/`, which Git ignores, so that they find the packages of this repo.
const others = (process.env.OTHERS ?? "")
	.split(":")
	.filter((folder) => folder !== "")
	.map((folder) => {
		const copy = join(REPO, `.stage/${port}`, basename(folder));
		cpSync(resolve(folder), copy, { recursive: true });
		return copy;
	});
/**
 * The test model provider of Pi Roam, with names, prices and a window like those of a real model, and with answers that
 * say something before they call a tool (`says` of `world.ts`).
 */
const provider = join(REPO, `.stage/${port}/provider`);
cpSync(TEST_MODEL_PROVIDER, provider, { recursive: true });
for (const [file, from, to] of [
	["plugin.json", '"pi.test-model-provider"', '"svx.demo-provider",\n\t"version": "0.0.0"'],
	["contract.ts", 'plugin("pi.test-model-provider")', 'plugin("svx.demo-provider")'],
	["contract.ts", "name: id,", 'name: id === "faux-1" ? "Haiku 5" : "Opus 5.6",'],
	[
		"contract.ts",
		"{ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },\n\tcontextWindow: 128_000",
		"{ input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },\n\tcontextWindow: 24_000",
	],
	// The test provider says that each answer costs nothing.
	[
		"worker.ts",
		"return faux.provider.streamSimple(model, context, options);",
		`const stream = faux.provider.streamSimple(model, context, options);
			const push = stream.push.bind(stream);
			stream.push = (event) => {
				if (event.type === "done") {
					const { usage } = event.message;
					const of = (part) => (usage[part] * model.cost[part]) / 1_000_000;
					const cost = { input: of("input"), output: of("output"), cacheRead: of("cacheRead"), cacheWrite: of("cacheWrite") };
					usage.cost = { ...cost, total: cost.input + cost.output + cost.cacheRead + cost.cacheWrite };
				}
				push(event);
			};
			return stream;`,
	],
	[
		"worker.ts",
		"function answerOf(answer: string) {",
		`function answerOf(answer: string): ReturnType<typeof fauxAssistantMessage> {
	const [text, call] = answer.split("\\u0002");
	if (text !== undefined && call !== undefined) {
		const said = answerOf(call);
		return { ...said, content: [{ type: "text", text }, ...said.content] };
	}`,
	],
] as const) {
	const text = readFileSync(join(provider, file), "utf8");
	if (!text.includes(from)) throw new Error(`the test model provider changed: ${from}`);
	writeFileSync(join(provider, file), text.replace(from, to));
}

/**
 * A plugin only for the preview, in the ignored folder: its script runs in the head of each page, before Pi Roam looks
 * for a sign-in, and signs the visitor in with `token`.
 */
const signInPlugin = join(REPO, `.stage/${port}/preview`);
function writeSignIn(token: string): void {
	const script = `localStorage.getItem("pi.sign-in") ?? localStorage.setItem("pi.sign-in", ${JSON.stringify(token)});`;
	const files = {
		"plugin.json": JSON.stringify({
			name: "svx.preview",
			version: "0.1.0",
			title: "Preview",
			description: "Signs a visitor of the preview in.",
		}),
		"plugin.ts": `import { plugin } from "@earendil-works/pi-roam/v1";\nexport const previewPlugin = plugin("svx.preview");\n`,
		"server.ts": `import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
export default defineFacet((_host, self) => {
	self.contribute(PageHeadScripts, { source: ${JSON.stringify(token === "" ? "" : script)}, when: "always" });
});
`,
	};
	mkdirSync(signInPlugin, { recursive: true });
	for (const [name, text] of Object.entries(files)) writeFileSync(join(signInPlugin, name), text);
}
if (preview) writeSignIn("");

const ours: { chord: { plugins: string[] } } = JSON.parse(readFileSync(join(REPO, "package.json"), "utf8"));
const own = process.env.PLUGINS?.split(",").filter((name) => name !== "") ?? ours.chord.plugins;
const plugins = [...own.map((name) => join(REPO, name)), ...others, ...(preview ? [signInPlugin] : []), provider];
const page = await openPage(
	{
		plugins,
		// The owner has the name of whoever runs this. The pictures show an invented person.
		as: async (server, context) => {
			const me = await owner(server, context);
			await (await thingsStore(server.host, context)).renamePerson({ person: me.person, name: "Robin" }, context);
			return { ...me, name: "Robin" };
		},
		viewport: DESKTOP,
		colorScheme: "light",
		allowWarnings: "pictures",
		...(preview ? { idleMs: 600_000 } : {}),
	},
	context,
);
const { browser } = page;
const world = await makeWorld(
	page.server,
	page.as,
	(await import(join(provider, "contract.ts"))).FauxModelProvider,
	new Set(others.map((folder) => basename(folder))),
);
/** The sign-in of the invented person on this server, which the page keeps in its storage. */
const token = () => browser.evaluate("localStorage.getItem('pi.sign-in')") as Promise<string>;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The script that each new document runs first: the app's window, or none. */
let injected: string | undefined;
async function inject(source: string | undefined): Promise<void> {
	if (injected !== undefined) await browser.call("Page.removeScriptToEvaluateOnNewDocument", { identifier: injected });
	injected = undefined;
	if (source === undefined) return;
	const answer = await browser.call("Page.addScriptToEvaluateOnNewDocument", { source });
	injected = (answer as { identifier: string }).identifier;
}

type Order = {
	readonly steps?: readonly Step[];
	readonly size?: "desktop" | "phone";
	readonly width?: number;
	readonly height?: number;
	readonly scale?: number;
	/** As in the window of the desktop app, which has its own controls over the page. The stage does not draw them. */
	readonly app?: boolean;
	/** Only this part of the window: x, y, width and height. */
	readonly clip?: readonly [number, number, number, number];
	/** The file of the picture; none: only the answers of the `eval` steps. */
	readonly out?: string;
};

const KEYS: Readonly<Record<string, { key: string; code: string; windowsVirtualKeyCode: number; text?: string }>> = {
	Tab: { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 },
	Enter: { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" },
	Escape: { key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 },
	ArrowDown: { key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 },
	ArrowUp: { key: "ArrowUp", code: "ArrowUp", windowsVirtualKeyCode: 38 },
	ArrowRight: { key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 },
	k: { key: "k", code: "KeyK", windowsVirtualKeyCode: 75 },
};

async function centre(selector: string): Promise<{ x: number; y: number }> {
	await browser.wait(`document.querySelector(${JSON.stringify(selector)}) !== null`);
	const { x, y, width, height } = await browser.box(selector);
	return { x: x + width / 2, y: y + height / 2 };
}
const mouse = (type: string, at: { x: number; y: number }, rest: object = {}) =>
	browser.call("Input.dispatchMouseEvent", { type, ...at, ...rest });

async function play(step: Step, size: Order): Promise<unknown> {
	switch (step[0]) {
		case "size":
			return resize({ ...size, width: step[1], height: step[2] });
		case "open":
			return page.open(
				step[1].replace(/\{([^}]+)\}/g, (_, name: string) => world.sessions[name] ?? world.projects[name]!),
			);
		case "wait":
			return browser.wait(step[1]);
		case "pause":
			return pause(step[1]);
		case "click":
			return browser.click(step[1]);
		case "type":
			return browser.type(step[1], step[2]);
		case "eval":
			return browser.evaluate(step[1]);
		case "hover":
			return mouse("mouseMoved", await centre(step[1]));
		case "press": {
			const at = await centre(step[1]);
			await mouse("mouseMoved", at);
			return mouse("mousePressed", at, { button: "left", clickCount: 1 });
		}
		case "move":
			return mouse("mouseMoved", { x: step[1], y: step[2] }, { button: "left", buttons: 1 });
		case "release":
			return mouse("mouseReleased", { x: step[1], y: step[2] }, { button: "left", clickCount: 1 });
		case "right": {
			const at = await centre(step[1]);
			await mouse("mousePressed", at, { button: "right", clickCount: 1 });
			return mouse("mouseReleased", at, { button: "right", clickCount: 1 });
		}
		case "key": {
			const key = KEYS[step[1]]!;
			const modifiers = step[2] ?? 0;
			await browser.call("Input.dispatchKeyEvent", {
				type: "keyDown",
				...key,
				...(modifiers === 0 ? {} : { text: undefined }),
				modifiers,
			});
			return browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...key, modifiers });
		}
		case "motion":
			return browser.call("Emulation.setEmulatedMedia", {
				features: [
					{ name: "prefers-color-scheme", value: "light" },
					{ name: "prefers-reduced-motion", value: step[1] },
				],
			});
	}
}

let form: string | undefined;
async function resize({ size = "desktop", width, height, scale = 2 }: Order): Promise<void> {
	const viewport = size === "phone" ? PHONE : DESKTOP;
	if (form !== size) await browser.size(viewport);
	form = size;
	await browser.call("Emulation.setDeviceMetricsOverride", {
		width: width ?? viewport.width,
		height: height ?? viewport.height,
		deviceScaleFactor: scale,
		mobile: viewport.phone,
	});
}

async function shoot(path: string, part: Order["clip"]): Promise<void> {
	const format = path.endsWith(".webp") ? { format: "webp", quality: 86 } : { format: "png" };
	const clip =
		part === undefined ? {} : { clip: { x: part[0], y: part[1], width: part[2], height: part[3], scale: 1 } };
	// What the page leaves open stays open in the picture: the corners of `pictures.ts`.
	await browser.call("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
	const { data } = (await browser.call("Page.captureScreenshot", { ...format, ...clip })) as { data: string };
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, Buffer.from(data, "base64"));
}

async function take(order: Order): Promise<unknown> {
	await inject(order.app === true ? appWindow() : undefined);
	await resize(order);
	const said: unknown[] = [];
	for (const step of order.steps ?? []) {
		const answer = await play(step, order);
		if (step[0] === "eval" && answer !== undefined && answer !== null) said.push(answer);
	}
	if (order.out !== undefined) await shoot(order.out, order.clip);
	// A press or a menu of one picture must not reach the next one.
	await mouse("mouseMoved", { x: 1, y: 1 });
	return said;
}

if (preview) {
	writeSignIn(await token());
	// The server sees the new file a moment later: apply again until the page has it.
	const signedIn = await token();
	for (let left = 20; !(await (await fetch(page.origin)).text()).includes(signedIn); left -= 1) {
		if (left === 0) throw new Error("the page did not get the sign-in of the preview");
		await pause(500);
		await page.server.apply(context);
	}
	await browser.close();
}

let queue: Promise<unknown> = Promise.resolve();
const door = createServer((request, response) => {
	let body = "";
	request.on("data", (chunk) => {
		body += chunk;
	});
	request.on("end", () => {
		if (request.url === "/stop") {
			response.end("stopped\n");
			door.close();
			void (preview ? page.server.close(context) : page.close(context)).finally(() => process.exit(0));
			return;
		}
		const work = async () => {
			if (preview && request.url !== "/apply") throw new Error("the preview takes only /apply and /stop");
			if (request.url === "/apply") return (await page.server.apply(context)).record;
			if (request.url === "/world") return { origin: page.origin, token: await token(), ...world };
			if (request.url === "/errors") return browser.errors;
			return take(JSON.parse(body || "{}") as Order);
		};
		const late = async () => {
			await pause(60_000);
			throw new Error("no answer after 60 s");
		};
		queue = queue
			.then(() => Promise.race([work(), late()]))
			.then(
				(answer) => response.end(`${JSON.stringify(answer, null, 1)}\n`),
				(error) => response.end(`FAILED ${error instanceof Error ? error.stack : String(error)}\n`),
			);
	});
});
const first = preview ? `/at/w/${world.sessions["Publish the spring menu"]}` : "";
door.listen(port, "127.0.0.1", () => console.log(`ready on ${port}, page at ${page.origin}${first}`));
