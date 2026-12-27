// The colors against the tokens of the installed Pi Roam: no color of Pi stays, and text is readable.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { FLEXOKI_LIGHT } from "../colors.ts";

const TOKENS = fileURLToPath(
	new URL("../../node_modules/@earendil-works/design-tokens/dist/pi/tokens.css", import.meta.url),
);

/** The tokens of the light theme as Pi Roam ships them: the first rule of `tokens.css`. */
const shipped = new Map(
	[...(readFileSync(TOKENS, "utf8").split("\n}")[0] ?? "").matchAll(/^\s*--([a-z0-9-]+):\s*([^;]+);/gm)].map(
		([, token, value]) => [token ?? "", value ?? ""] as const,
	),
);

/** The token that gives `token` its color in the end, and that color. */
function resolved(token: string): { token: string; color: string } {
	const color = FLEXOKI_LIGHT[token] ?? shipped.get(token);
	assert.ok(color !== undefined, `no token ${token}`);
	const next = /^var\(--([a-z0-9-]+)\)$/.exec(color)?.[1];
	return next === undefined ? { token, color } : resolved(next);
}

/** The contrast of two colors, as WCAG counts it. */
function contrast(a: string, b: string): number {
	const light = (token: string) => {
		const { color } = resolved(token);
		assert.match(color, /^#[0-9a-f]{6}$/, `${token} is ${color}`);
		const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) => {
			const value = Number.parseInt(color.slice(at, at + 2), 16) / 255;
			return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
	};
	const [dark = 0, bright = 0] = [light(a), light(b)].sort((x, y) => x - y);
	return (bright + 0.05) / (dark + 0.05);
}

const color = (short: string) => `semantic-color-${short}`;

describe("Flexoki Light", () => {
	it("changes only tokens that Pi Roam has", () => {
		assert.deepEqual(
			Object.keys(FLEXOKI_LIGHT).filter((token) => !shipped.has(token)),
			[],
		);
	});

	it("leaves no color of Pi, except the logos", () => {
		const left = [...shipped.keys()].filter((token) => {
			if (!token.startsWith("semantic-color-") || token.startsWith("semantic-color-logo-")) return false;
			const end = resolved(token).token;
			return FLEXOKI_LIGHT[end] === undefined && end !== "primitive-color-transparent";
		});
		assert.deepEqual(left, []);
	});

	it("has readable text", () => {
		const roles = ["information", "negative", "positive", "warning"];
		const pairs: [text: string, background: string][] = [
			...["primary", "secondary", "link", ...roles].map((role): [string, string] => [
				`text-${role}`,
				"background-canvas",
			]),
			...[1, 2, 3, 4, 5, 6].map((sender): [string, string] => [
				`text-message-sender-${sender}`,
				"background-canvas",
			]),
			["text-on-secondary-fill", "background-fill-secondary"],
			["text-on-primary-fill", "background-fill-primary"],
			...roles.flatMap((role): [string, string][] => [
				[`text-on-secondary-fill-${role}`, `background-fill-secondary-${role}`],
				["text-on-primary-fill", `background-fill-primary-${role}`],
			]),
		];
		const weak = pairs
			.map(([text, background]) => ({ text, background, contrast: contrast(color(text), color(background)) }))
			.filter((pair) => pair.contrast < 4.5);
		assert.deepEqual(weak, []);
	});
});
