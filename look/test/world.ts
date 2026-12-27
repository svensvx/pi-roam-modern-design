// The invented world of the browser tests: one project with a session in each state that the look has a rule for.

import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	idOf,
	type PiRoamPrincipal,
	type SessionId,
	sessionOf,
	ThingsList,
	until,
	uuidv7,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, AgentKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	callsAnswer,
	ids,
	type PagePerson,
	type TestServer,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";

type C = Ctx<PiRoamPrincipal>;

const BEFORE = `/** The price of a cart in cents. */
export function total(cart: Cart): number {
	let sum = 0;
	for (const item of cart.items) sum += item.price;
	return sum;
}
`;
const AFTER = `/** The price of a cart in cents, after its voucher. */
export function total(cart: Cart): number {
	const sum = cart.items.reduce((all, item) => all + item.price, 0);
	return Math.max(0, sum - (cart.voucher ?? 0));
}
`;

/** The last words of the long answer. */
export const LAST_WORDS = "Do you want me to change the invoice too?";

const ANSWER = `The total now respects a voucher. All 18 tests pass.

## What was wrong

\`total()\` added each item, but it did not read \`cart.voucher\`.

\`\`\`ts
${AFTER}\`\`\`

- \`src/total.ts\` subtracts the voucher once, and stops at zero.
- Six new tests cover an empty cart and a large voucher.

| Case | Before | After |
| --- | --- | --- |
| Cart of 40.00, voucher 10.00 | 40.00 | 30.00 |

> A quote, and a [link](https://example.com).

${LAST_WORDS}`;

const SESSIONS = {
	voucher: {
		name: "Voucher is missing from the total",
		says: "The checkout shows the wrong total. Fix it with tests.",
		script: [
			callAnswer("read", { path: "src/total.ts" }),
			callAnswer("edit", { path: "src/total.ts", edits: [{ oldText: BEFORE, newText: AFTER }] }),
			ANSWER,
		],
	},
	failed: {
		name: "Checks before the release",
		says: "Run the checks.",
		script: [
			callsAnswer([
				{ tool: "bash", args: { command: "node release-checks.js" } },
				{ tool: "read", args: { path: "CHANGELOG.md" } },
			]),
			"Two checks failed.",
		],
	},
	working: {
		name: "Upgrade the build",
		says: "Upgrade the build.",
		script: [callAnswer("bash", { command: "sleep 86400" })],
	},
	/** The context of its model (128,000 tokens) is almost full: each read gives 50 KB. */
	full: {
		name: "Read the log of the week",
		says: "Read the log.",
		script: [
			// In three steps: Pi Roam compacts the context if one step alone would fill it.
			...[5, 2, 1].map((length) =>
				callsAnswer(Array.from({ length }, () => ({ tool: "read", args: { path: "week.log" } }))),
			),
			"The log has no error.",
		],
	},
	empty: {
		name: "A session with a very long name that never fits in the list and must end in an ellipsis",
		says: null,
		script: ["Hello."],
	},
} as const;

export type World = Readonly<Record<keyof typeof SESSIONS, SessionId>>;

/** Makes the world on `server` for `person`, and waits for the long answer and for the failed steps. */
export async function makeWorld(server: TestServer, person: PagePerson): Promise<World> {
	const folder = join(server.home, "storefront");
	mkdirSync(dirname(join(folder, "src/total.ts")), { recursive: true });
	writeFileSync(join(folder, "src/total.ts"), BEFORE);
	writeFileSync(join(folder, "week.log"), `${"One more line of the log, with nothing new.\n".repeat(1900)}`);
	for (const args of [
		["init", "-q", "-b", "main"],
		["add", "."],
		["commit", "-q", "-m", "First version"],
	])
		execFileSync("git", ["-c", "user.name=Example", "-c", "user.email=example@example.com", ...args], {
			cwd: folder,
		});

	const by = { kind: "person", person: person.person } as const;
	const root = <T>(fn: (ctx: C) => Promise<T>) => server.host.root(fn, context);
	const client = await server.client(person, context);
	const run = <T>(fn: (ctx: C) => Promise<T>): Promise<T> => client.root(fn, context);
	const pi = await root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx));
	const { workspace: project } = await root(async (ctx) =>
		makeWorkspace(
			await ctx.get(Things, {}),
			Project,
			{ workspace: pi, name: "storefront", input: { folder }, by },
			ctx,
		),
	);

	const conversation = async (session: SessionId, ctx: C) => {
		const things = await ctx.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
		const [row] = (await until(things.list, (list) => list.rows.length > 0, ctx)).rows;
		const agent = await ctx.get(AgentKind.contract, { workspace: session, thing: idOf(AgentKind, row!)! });
		return ctx.get(AgentConversation, {
			session,
			conversation: (await until(agent.main, (key) => key !== null, ctx))!,
		});
	};
	const world: Partial<Record<keyof typeof SESSIONS, SessionId>> = {};
	for (const [key, { name, says, script }] of Object.entries(SESSIONS)) {
		const provider = await testModelProvider(server, { workspace: pi, by: person, script, name: "Demo" }, context);
		const input = { model: { provider, model: ids.model("faux-thinking"), thinking: "high" } } as const;
		const { workspace } = await root(async (ctx) =>
			makeWorkspace(await ctx.get(Things, {}), SessionWorkspace, { workspace: project, name, input, by }, ctx),
		);
		const session = sessionOf(workspace);
		world[key as keyof World] = session;
		if (says === null) continue;
		await run(async (ctx) => {
			const send = withTicks(await conversation(session, ctx), "send")!;
			await send.submit({ parts: [says], whenBusy: "steer", requestId: uuidv7() }, ctx);
		});
		if (key === "working") continue;
		const last = JSON.stringify(script.at(-1)?.slice(-20)).slice(1, -1);
		await run(async (ctx) => {
			const read = withTicks(await conversation(session, ctx), "read")!;
			await until(
				read.view,
				(now) => JSON.stringify((now as ConversationView | null)?.entries ?? []).includes(last),
				ctx,
			);
		});
	}
	return world as World;
}
