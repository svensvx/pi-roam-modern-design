// The invented world of the pictures: Robin's three projects, sessions in each state, one long answer with tool calls.
// Nothing here is real: the names, the code and the numbers are made up. Keep it so: a picture of this world is public.

import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type EpochMs,
	idOf,
	type PiRoamPrincipal,
	Question,
	Request,
	RequestInbox,
	type SessionId,
	sessionOf,
	ThingsList,
	until,
	uuidv7,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, AgentKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	agentAsks,
	callAnswer,
	callsAnswer,
	ids,
	type PagePerson,
	type TestServer,
	type testModelProvider,
	thingsStore,
} from "@earendil-works/pi-roam/v1/testing";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";

type C = Ctx<PiRoamPrincipal>;

const FILES: Record<string, string> = {
	"storefront/package.json": `{\n\t"name": "storefront",\n\t"type": "module",\n\t"scripts": { "test": "node test.js" }\n}\n`,
	"storefront/README.md": "# Storefront\n\nA small online shop for tea.\n",
	"storefront/src/checkout/total.ts": `import type { Cart } from "./cart.ts";

/** The price of a cart in cents. */
export function total(cart: Cart): number {
	let sum = 0;
	for (const item of cart.items) {
		sum += item.price * item.count;
	}
	return sum;
}
`,
	"storefront/src/checkout/cart.ts": `export type Item = { readonly name: string; readonly price: number; readonly count: number };
export type Cart = { readonly items: readonly Item[]; readonly voucher?: number };
`,
	"storefront/src/checkout/sheet.tsx": "export const Sheet = () => null;\n",
	"storefront/src/search/index.ts": "export const search = (words: string) => words.split(' ');\n",
	"storefront/test.js": `console.log("checkout/total.test.ts   12 passed");
console.log("checkout/voucher.test.ts  6 passed");
console.log("");
console.log("18 passed in 0.41 s");
`,
	"design-system/README.md": "# Design system\n",
	"infra/README.md": "# Infra\n",
};

const ANSWER = `The total now respects a voucher, and it never goes below zero. All 18 tests pass.

## What was wrong

\`total()\` added up the items and ignored the voucher. The sheet subtracted it on its own, so a customer saw two prices on one page.

\`\`\`ts
export function total(cart: Cart): number {
	const sum = cart.items.reduce((all, item) => all + item.price * item.count, 0);
	return Math.max(0, sum - (cart.voucher ?? 0));
}
\`\`\`

## What changed

- \`src/checkout/total.ts\` subtracts the voucher once and stops at zero.
- \`src/checkout/sheet.tsx\` only shows the number it gets.
- Six new tests cover an empty cart, a large voucher and no voucher.

The invoice email still has its own sum. Shall I change it to \`total()\` too?`;

const EDITS = [
	{
		oldText: "/** The price of a cart in cents. */",
		newText: "/** The price of a cart in cents, after its voucher. */",
	},
	{
		oldText: `	let sum = 0;
	for (const item of cart.items) {
		sum += item.price * item.count;
	}
	return sum;`,
		newText: `	const sum = cart.items.reduce((all, item) => all + item.price * item.count, 0);
	return Math.max(0, sum - (cart.voucher ?? 0));`,
	},
];

/** The script of the session in the pictures: it reads, edits, tests and explains. */
const VOUCHER_SCRIPT = [
	callsAnswer([
		{ tool: "read", args: { path: "src/checkout/total.ts" } },
		{ tool: "read", args: { path: "src/checkout/cart.ts" } },
		{ tool: "bash", args: { command: "grep -rn 'voucher' src" } },
	]),
	callAnswer("edit", { path: "src/checkout/total.ts", edits: EDITS }),
	callAnswer("bash", { command: "node test.js" }),
	ANSWER,
	"Good idea. The invoice email uses `total()` now, and I removed its own sum. The 18 tests still pass.",
];

/** Steps of which one fails, and a run that the model breaks off with an error. */
const CHECKS_SCRIPT = [
	callsAnswer([
		{ tool: "bash", args: { command: "node test.js" } },
		{ tool: "bash", args: { command: "node release-checks.js --all" } },
		{ tool: "read", args: { path: "CHANGELOG.md" } },
	]),
	"Two checks failed: the script `release-checks.js` and the file `CHANGELOG.md` are missing. Shall I write them?",
	// Malformed on purpose: the test provider throws, as a provider does that breaks off.
	callAnswer("bash", {}).replace("{}", "{"),
];

/** An answer that says `text` and then calls a tool: the provider of `stage.ts` knows the mark between them. */
const says = (text: string, call: string) => `${text}\u0002${call}`;

/** Two turns with short texts between their steps. */
const MENU_SCRIPT = [
	callsAnswer([
		{ tool: "read", args: { path: "src/search/index.ts" } },
		{ tool: "read", args: { path: "README.md" } },
	]),
	says(
		"The spring menu has nine teas. Two of them have no picture yet.",
		callAnswer("bash", { command: "git status --short" }),
	),
	"The page is ready, except for the pictures of Sencha and Rooibos. Shall I publish it with a drawing in their place?",
	callAnswer("bash", { command: "git log --oneline" }),
	says(
		"Both teas have the drawing of a cup now. I run the tests once more.",
		callAnswer("bash", { command: "node test.js" }),
	),
	says(
		"All tests pass, and the page is live. Now I look at it on a phone.",
		callsAnswer([
			{ tool: "bash", args: { command: "node test.js --phone" } },
			{ tool: "bash", args: { command: "grep -rn 'words' src" } },
			{ tool: "read", args: { path: "src/checkout/cart.ts" } },
		]),
	),
	`The spring menu is live, on a desktop and on a phone:

- **Nine teas:** each one has its name, its price and how long it brews.
- **Two drawings:** Sencha and Rooibos show a cup until their pictures arrive.

The menu of the winter is still at \`/menu/winter\`, so old links work. When you have the two pictures, put them into \`public/teas\` and tell me.`,
];

const WIDE_ANSWER = `I read all eight providers. Three of them need a change before the release.

| Provider | File | Owner | State | Requests a day | Errors | Next step |
| --- | --- | --- | --- | --- | --- | --- |
| Bank transfer | src/checkout/payment-providers/bank-transfer/index.ts | Checkout team | Ready | 12,480 | 0.02 % | Nothing |
| Card | src/checkout/payment-providers/card/index.ts | Checkout team | Needs a review | 88,210 | 0.31 % | Read the new error codes |
| Voucher | src/checkout/payment-providers/voucher/index.ts | Growth team | Blocked | 3,904 | 1.80 % | Ask for the missing key |

### Order of the work

1. **Card:** the new error codes come first, because each failed payment costs a customer.
2. **Voucher:** without the key, no test can run.
3. **Bank transfer:** only a release note.`;
/** A long session: many short turns, then a wide table. */
const LONG_TURNS = 14;
const LONG_SCRIPT = [
	...Array.from({ length: LONG_TURNS }, (_, at) => [
		callsAnswer([
			{ tool: "read", args: { path: "src/checkout/total.ts" } },
			{ tool: "bash", args: { command: `node test.js --provider ${at + 1}` } },
			{ tool: "bash", args: { command: "grep -rn 'Cart' src" } },
		]),
		`Provider ${at + 1} answers as the contract says. Its three tests pass, and the file has no open point.`,
	]).flat(),
	callsAnswer([
		{ tool: "bash", args: { command: "node test.js" } },
		{ tool: "read", args: { path: "src/checkout/sheet.tsx" } },
	]),
	WIDE_ANSWER,
];

const done = (text: string) => [text];
const working = [
	callsAnswer([
		{ tool: "read", args: { path: "README.md" } },
		{ tool: "bash", args: { command: "ls" } },
	]),
	says("I compare the two disks first, then I copy the backups.", callAnswer("bash", { command: "sleep 86400" })),
	"Done.",
];
/** A run with a to-do list, for the plugin `svx.todo` (see `OTHERS` in `stage.ts`). */
const planning = [
	callAnswer("todo_write", {
		title: "I move the backups in four steps, so that no copy is missing at any time.",
		todos: [
			{ content: "Compare the two disks", status: "completed" },
			{ content: "Copy the backups", status: "in_progress" },
			{ content: "Check each copy", status: "pending" },
			{ content: "Switch the nightly job to the new disk", status: "pending" },
		],
	}),
	callAnswer("bash", { command: "sleep 86400" }),
	"Done.",
];

/** The same plugin with a finished plan: the second call changes the card of the first one. */
const rotation = (status: "pending" | "completed") =>
	callAnswer("todo_write", {
		title: "I make new keys for staging, and I remove the old ones at the end.",
		todos: [
			{ content: "Make the new keys", status: status === "completed" ? status : "in_progress" },
			{ content: "Give them to the three services", status },
			{ content: "Remove the old keys", status },
		],
	});
const planned = [
	rotation("pending"),
	callAnswer("bash", { command: "ls" }),
	rotation("completed"),
	"The keys are new. All three services use them, and the old keys are gone.",
];

const NAME = {
	question: "Which name should the token for the space between two rows have?",
	header: "Name",
	options: [
		{ label: "space-row (Recommended)", description: "Says what it is for." },
		{ label: "space-150", description: "Says how large it is." },
		{ label: "gap-small", description: "The name that the buttons use." },
	],
};
const CHECKS = {
	question: "Which checks should run before each release?",
	header: "Checks",
	multiSelect: true,
	options: [
		{ label: "Unit tests", description: "All 18 tests of the checkout." },
		{ label: "Routes", description: "A request to each of the 7 routes." },
		{ label: "Prices", description: "The sum of ten known carts." },
	],
};
const ROW = {
	question: "Which layout should a row of the cart have?",
	header: "Row",
	options: [
		{
			label: "Short",
			description: "The name and the price.",
			preview:
				"```\n┌──────────────────────────────┐\n│ Green tea              4.50  │\n│ Two cups              12.00  │\n└──────────────────────────────┘\n```",
		},
		{
			label: "Normal",
			description: "The count below the name.",
			preview:
				"```\n┌──────────────────────────────┐\n│ Green tea              4.50  │\n│ 1 packet, 100 g              │\n│ Two cups              12.00  │\n│ 1 set, blue                  │\n└──────────────────────────────┘\n```",
		},
		{
			label: "With a picture",
			description: "The same, with a picture.",
			preview:
				"```\n┌──────────────────────────────┐\n│ [##]  Green tea        4.50  │\n│ [##]  1 packet, 100 g        │\n└──────────────────────────────┘\n```",
		},
	],
};
/** The plan of the session that also asks. */
const CART_PLAN = {
	title: "I rebuild the cart page in six steps. The old page stays until the new one works.",
	todos: [
		{ content: "Read the cart page and its tests", status: "completed" },
		{ content: "List what is hard to read", status: "completed" },
		{ content: "Choose the layout of a row", status: "in_progress" },
		{ content: "Build the new page", status: "pending" },
		{ content: "Change the tests", status: "pending" },
		{ content: "Try it on a phone", status: "pending" },
	],
};
const asks = (...questions: readonly object[]) => callAnswer("ask_user_question", { questions } as never);

/** It never fits in the list, so it must end in an ellipsis. */
const LONG_NAME = "Move the tests of the bank transfer to the folder of the checkout";
/** The session without a message. */
const EMPTY = "Ideas for the new server";
const LONG_WORD =
	"src/checkout/payment-providers/bank-transfer/a-very-long-file-name-without-a-space.integration.test.ts";
const LONG_ANSWER = `The file \`${LONG_WORD}\` is fine.

| File | Owner | State | Next step | Size | Changed |
| --- | --- | --- | --- | --- | --- |
| ${LONG_WORD} | The team of the checkout | Ready for the review | Ask for a second pair of eyes | 12 KB | yesterday |

> A quote with one line.

1. First point
2. Second point with **bold** and *italic* words and a [link](https://example.com).

- [x] A finished task
- [ ] An open task`;

export type World = {
	readonly pi: WorkspaceId;
	readonly voucher: SessionId;
	readonly sessions: Readonly<Record<string, SessionId>>;
	readonly projects: Readonly<Record<string, WorkspaceId>>;
};

/** Makes the world on `server` for `person`, and waits until the main session has its answer. */
export async function makeWorld(
	server: TestServer,
	person: PagePerson,
	model: Parameters<typeof makeThing>[1],
	plugins: ReadonlySet<string>,
): Promise<World> {
	for (const [path, text] of Object.entries(FILES)) {
		const file = join(server.home, path);
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, text);
	}
	const git = (...args: string[]) =>
		execFileSync("git", ["-c", "user.name=Example", "-c", "user.email=example@example.com", ...args], {
			cwd: join(server.home, "storefront"),
			stdio: "ignore",
		});
	git("init", "-q", "-b", "main");
	git("add", ".");
	git("commit", "-q", "-m", "First version");

	const by = { kind: "person", person: person.person } as const;
	const root = <T>(fn: (ctx: C) => Promise<T>) => server.host.root(fn, context);
	const client = await server.client(person, context);
	const run = <T>(fn: (ctx: C) => Promise<T>): Promise<T> => client.root(fn, context);
	const pi = await root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx));

	const projects: Record<string, WorkspaceId> = {};
	const sessions: Record<string, SessionId> = {};

	const project = async (name: string) => {
		projects[name] = await root(
			async (ctx) =>
				(
					await makeWorkspace(
						await ctx.get(Things, {}),
						Project,
						{ workspace: pi, name, input: { folder: join(server.home, name) }, by },
						ctx,
					)
				).workspace,
		);
	};
	const session = async (where: string | null, name: string, script: readonly string[], text: string | null) => {
		const workspace = where === null ? pi : projects[where]!;
		const provider = await root(
			async (ctx) =>
				(
					await makeThing(
						await ctx.get(Things, {}),
						model,
						{ workspace: pi, name: "Demo", input: { script: [...script] }, by },
						ctx,
					)
				).thing as Awaited<ReturnType<typeof testModelProvider>>,
		);
		const input = { model: { provider, model: ids.model("faux-thinking"), thinking: "high" } } as const;
		const made = await root(async (ctx) =>
			sessionOf(
				(await makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, { workspace, name, input, by }, ctx))
					.workspace,
			),
		);
		sessions[name] = made;
		if (process.env.STAGE_LOG === "1") console.log(`made ${name}`);
		if (text !== null) await say(made, text);
		return made;
	};
	const main = async (at: SessionId, ctx: C) => {
		const things = await ctx.get(ThingsList, { workspace: at, kind: AgentKind.name, from: "" });
		const [row] = (await until(things.list, (list) => list.rows.length > 0, ctx)).rows;
		const agent = await ctx.get(AgentKind.contract, { workspace: at, thing: idOf(AgentKind, row!)! });
		const conversation = (await until(agent.main, (key) => key !== null, ctx))!;
		return ctx.get(AgentConversation, { session: at, conversation });
	};
	const say = (at: SessionId, text: string) =>
		run(async (ctx) => {
			const send = withTicks(await main(at, ctx), "send")!;
			await send.submit({ parts: [text], whenBusy: "steer", requestId: uuidv7() }, ctx);
		});
	/** Waits until the newest entries of a session hold `words`: a page has only the end of a long session. */
	const hears = (at: SessionId, words: string) =>
		run(async (ctx) => {
			const read = withTicks(await main(at, ctx), "read")!;
			await until(
				read.view,
				(now) => JSON.stringify((now as ConversationView | null)?.entries ?? []).includes(words),
				ctx,
			);
		});

	/** Answers the open question of a session, as the person does in the card. */
	const answer = (at: SessionId, answers: readonly object[]) =>
		run(async (ctx) => {
			const inbox = await ctx.get(RequestInbox, {});
			const watching = await inbox.revision.watch(ctx);
			try {
				for (;;) {
					const revision = inbox.revision.value;
					const { rows } = await inbox.actionablePage({ limit: 25 }, ctx);
					const row = rows.find(({ conversation }) => conversation?.session === at);
					if (row !== undefined) {
						const request = await ctx.get(Request, { request: row.request });
						await request.answer!({ answer: { answers } as never }, ctx);
						return;
					}
					await until(inbox.revision, (now) => now !== revision, ctx);
				}
			} finally {
				await watching.stop();
			}
		});

	await project("infra");
	await project("design-system");
	await project("storefront");

	await session(null, "Plan the week", done("Here is the plan."), "Make a plan for the week.");
	await session(null, "Compare two invoice tools", done("Both can export a CSV file."), "Compare the two tools.");
	await session(
		"infra",
		"Rotate the staging keys",
		plugins.has("todo") ? planned : done("The new keys work, and all three services use them."),
		"Rotate the keys.",
	);
	// The card of Pi Roam itself for something that waits for the person.
	await agentAsks(
		server.host,
		sessions["Compare two invoice tools"]!,
		Question,
		{ input: { question: "Shall I cancel the old tool at the end of the month?" }, why: "" },
		context,
	);
	await session(
		"infra",
		"Move backups to the new disk",
		plugins.has("todo") ? planning : working,
		"Move the backups.",
	);
	if (plugins.has("ask")) {
		const answered = await session(
			"storefront",
			"Plan the new cart",
			[asks(NAME, CHECKS, ROW), "I got all three answers. I start with the short row and the two checks."],
			"Ask me what you must know for the new cart.",
		);
		await answer(answered, [
			{ selected: ["space-row (Recommended)"], text: "" },
			{ selected: ["Unit tests", "Prices"], text: "" },
			{ selected: ["Short"], text: "On a phone too, please." },
		]);
		await hears(answered, "I got all three answers");
		await session(
			"design-system",
			"Name the spacing tokens",
			[asks(NAME, CHECKS, ROW), "Done."],
			"Which names are good?",
		);
		await session("storefront", "Choose the checks", [asks(CHECKS), "Done."], "Which checks do we need?");
		await session(
			"storefront",
			"Rebuild the cart page",
			[
				callsAnswer([
					{ tool: "read", args: { path: "src/checkout/cart.ts" } },
					{ tool: "read", args: { path: "src/checkout/sheet.tsx" } },
				]),
				// Both in one message, and the question first: so the line of these calls stands above the two cards.
				says(
					"The names, the prices and the counts all have the same size. I have a plan, and one question before I build.",
					callsAnswer([
						{ tool: "ask_user_question", args: { questions: [ROW] } as never },
						...(plugins.has("todo") ? [{ tool: "todo_write", args: CART_PLAN }] : []),
					]),
				),
				"Done.",
			],
			"The cart page is hard to read. Rebuild it, and ask me when something is open.",
		);
	}
	await session("design-system", "Button states in one table", done("The table is ready."), "Make a table.");
	await session("storefront", "Checks before the release", CHECKS_SCRIPT, "Run the checks before the release.");
	await session("design-system", LONG_NAME, [LONG_ANSWER], `Look at ${LONG_WORD} please.`);
	await session("infra", EMPTY, done("Hello."), null);
	await session("storefront", "Search finds plural words", done("Search knows plurals now."), "Fix the search.");
	await session("storefront", "Upgrade the build to Vite 8", working, "Upgrade the build.");
	const menu = await session("storefront", "Publish the spring menu", MENU_SCRIPT, "Is the spring menu ready?");
	await hears(menu, "a drawing in their place?");
	await say(menu, "Yes, publish it");
	await hears(menu, "tell me");
	const long = await session("storefront", "Check the payment providers", LONG_SCRIPT, null);
	for (let turn = 1; turn <= LONG_TURNS; turn += 1) {
		await say(long, `Check provider ${turn}.`);
		await hears(long, `Provider ${turn} answers`);
	}
	await say(long, "Now show me all providers in one table, with the next step for each.");
	await hears(long, "only a release note");
	const voucher = await session("storefront", "Voucher is missing from the total", VOUCHER_SCRIPT, null);
	await say(
		voucher,
		"The checkout shows the wrong total when a customer uses a voucher. Find out why, and fix it with tests.",
	);
	await hears(voucher, "Shall I change it to `total()` too?");
	await say(sessions["Checks before the release"]!, "Yes, please.");
	await new Promise((resolve) => setTimeout(resolve, 4000));

	// The list looks like a real week: other times, one pinned session, one new answer.
	const things = await thingsStore(server.host, context);
	const ago = (hours: number) => (Date.now() - hours * 3_600_000) as EpochMs;
	const times: Record<string, number> = {
		"Upgrade the build to Vite 8": 0.05,
		"Search finds plural words": 3,
		"Publish the spring menu": 0.1,
		"Check the payment providers": 0.4,
		"Checks before the release": 1,
		[LONG_NAME]: 6,
		[EMPTY]: 30,
		"Button states in one table": 5,
		"Name the spacing tokens": 0.2,
		"Move backups to the new disk": 0.5,
		"Plan the new cart": 2,
		"Choose the checks": 0.3,
		"Rebuild the cart page": 0.6,
		"Rotate the staging keys": 27,
		"Compare two invoice tools": 52,
		"Plan the week": 75,
	};
	for (const [name, hours] of Object.entries(times).filter(([name]) => sessions[name] !== undefined))
		await things.setFacts({ row: sessions[name]!, kind: SessionWorkspace.name, touchedAt: ago(hours) }, context);
	await things.setMark(
		{
			person: person.person,
			workspace: sessions["Plan the week"]!,
			row: sessions["Plan the week"]!,
			mark: "pi.coding.pinned",
			value: true,
		},
		context,
	);
	// An answer that Robin has not seen yet.
	const search = sessions["Search finds plural words"]!;
	await things.setMark(
		{ person: person.person, workspace: search, row: search, mark: "pi.sessions.read-at", value: 1 },
		context,
	);
	return { pi, voucher, sessions, projects };
}
