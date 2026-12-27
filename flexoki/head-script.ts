// The script that each page runs in its head, before the first paint: no flash of other colors, also when signed out.

import { FLEXOKI_LIGHT } from "./colors.ts";

/** The tokens as one rule. Three `:root` win over each rule of `/tokens.css`, which has a maximum of two selectors. */
const CSS = `:root:root:root { ${Object.entries(FLEXOKI_LIGHT)
	.map(([token, color]) => `--${token}: ${color};`)
	.join(" ")} }`;

/**
 * - The colors go into a constructed stylesheet, because the security policy of the page refuses a `<style>`.
 * - `data-color-scheme` is the theme that the page shows. The page frame sets it from the person's preference and removes
 *   it for System. An observer runs before the next paint, so the page stays light and does not flash.
 * - The `theme-color` tag is the first one in the head, so a browser at night does not draw a dark bar.
 */
export const HEAD_SCRIPT = `(() => {
	const sheet = new CSSStyleSheet();
	sheet.replaceSync(${JSON.stringify(CSS)});
	document.adoptedStyleSheets.push(sheet);
	const root = document.documentElement;
	const stayLight = () => {
		if (root.dataset.colorScheme !== "light") root.dataset.colorScheme = "light";
	};
	stayLight();
	new MutationObserver(stayLight).observe(root, { attributes: true, attributeFilter: ["data-color-scheme"] });
	const bar = document.createElement("meta");
	bar.name = "theme-color";
	bar.content = ${JSON.stringify(FLEXOKI_LIGHT["primitive-color-graphite-10"])};
	document.head.prepend(bar);
})();`;
