// What the tests ask a real page: scripts for `Browser.evaluate`.

/** The least contrast of text that WCAG AA wants. */
export const READABLE = 4.5;

/** One text that is hard to read: its words, its contrast, its color and what is behind it. */
export type Weak = {
	readonly text: string;
	readonly contrast: number;
	readonly color: string;
	readonly behind: string;
	readonly where: string;
};

/**
 * The visible texts of the page with less contrast than `READABLE`. The background of a text is the fills of the
 * elements around it, one over the other, with the fill of a `::before` that covers its element (a tab, a row of steps).
 * Left out: what is disabled, what a pulse makes pale for a moment, and a text over a picture.
 */
export const WEAK_TEXTS = `(() => {
	const canvas = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
	const known = new Map();
	const rgba = (color) => {
		if (!known.has(color)) {
			canvas.clearRect(0, 0, 1, 1);
			canvas.fillStyle = color;
			canvas.fillRect(0, 0, 1, 1);
			const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
			known.set(color, [r, g, b, a / 255]);
		}
		return known.get(color);
	};
	const over = ([r, g, b, a], [x, y, z]) => [r * a + x * (1 - a), g * a + y * (1 - a), b * a + z * (1 - a), 1];
	const light = (rgb) => {
		const [r, g, b] = rgb.map((value) => {
			const part = value / 255;
			return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const contrast = (a, b) => {
		const [dark, bright] = [light(a), light(b)].sort((x, y) => x - y);
		return (bright + 0.05) / (dark + 0.05);
	};
	const fills = (element) => {
		const found = [getComputedStyle(element).backgroundColor];
		const before = getComputedStyle(element, "::before");
		if (before.content !== "none" && before.position === "absolute" && parseFloat(before.inlineSize) > 0.8 * element.clientWidth)
			found.push(before.backgroundColor);
		return found;
	};
	const behind = (element) => {
		const layers = [];
		for (let at = element; at !== null; at = at.parentElement) layers.unshift(...fills(at));
		return layers.reduce((under, color) => over(rgba(color), under), [255, 255, 255, 1]);
	};
	const weak = [];
	const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
		const text = node.data.trim();
		const element = node.parentElement;
		if (text === "" || element.closest("svg, [data-disabled], :disabled, [aria-disabled='true'], [inert], [data-transcript-working] ~ *") !== null) continue;
		if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
		const range = document.createRange();
		range.selectNodeContents(node);
		const { x, y, width, height } = range.getBoundingClientRect();
		if (width < 2 || height < 2) continue;
		const hit = document.elementFromPoint(x + width / 2, y + height / 2);
		if (hit === null || !(hit === element || hit.contains(element) || element.contains(hit))) continue;
		let opacity = 1;
		for (let at = element; at !== null; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
		const ground = behind(element);
		const [r, g, b, a] = rgba(getComputedStyle(element).color);
		const seen = over([r, g, b, a * opacity], ground);
		const found = contrast(seen.slice(0, 3), ground.slice(0, 3));
		if (found >= ${READABLE}) continue;
		const hex = (color) => "#" + color.slice(0, 3).map((value) => Math.round(value).toString(16).padStart(2, "0")).join("");
		const name = element.closest("[role], button, a, [data-transcript], header, main");
		weak.push({
			text: text.slice(0, 40),
			contrast: Math.round(found * 100) / 100,
			color: hex(seen),
			behind: hex(ground),
			where: name === null ? "" : name.tagName + " " + name.getAttributeNames().filter((it) => it.startsWith("data-") || it === "role").join(" "),
		});
	}
	return weak;
})()`;
