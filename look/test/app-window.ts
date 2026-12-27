// The window of the desktop app, imitated for the browser tests. The real app is a WKWebView: it speaks the "host bridge"
// (`plugins/host-bridge/spec/README.md` of Pi Roam) and lays its own buttons over the page's top bar.
//
// `appWindow` gives the script that plays the app's side of the bridge before the first paint: it answers the `hello` of
// the page with where its buttons are. `window.__app.ask(x, y)` asks the page what is under the pointer there: a box
// (the page's control) or `null` (the window drags). `buttons: true` also draws the buttons, for the pictures.

/** Where the page may draw in the top bar: after the window's own buttons, Back, Forward and Home. */
export const APP_AREA = { x: 196, y: 0, height: 44, right: 12 };

/** Draws the buttons that the app lays over the page: only for a picture. */
export function windowButtons(
	area: { readonly x: number; readonly y: number; readonly height: number } = APP_AREA,
): string {
	const middle = area.height / 2;
	const lights = ["#ff5f57", "#febc2e", "#28c840"]
		.map((color, at) => `<circle cx="${22 + at * 22}" cy="${middle}" r="7" fill="${color}"/>`)
		.join("");
	const line = (path: string) =>
		`<path d="${path}" fill="none" stroke="#6f6e69" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
	const drawn = `<svg width="${area.x}" height="${area.height}">${lights}${line(`M106 ${middle - 5}l-5 5 5 5`)}${line(
		`M133 ${middle - 5}l5 5-5 5`,
	)}${line(`M164 ${middle - 1}l7-5.5 7 5.5M166 ${middle - 2}v7h10v-7`)}</svg>`;
	return `document.addEventListener("DOMContentLoaded", () => {
		const native = document.createElement("div");
		native.setAttribute("aria-hidden", "true");
		Object.assign(native.style, { position: "fixed", left: "0", top: "${area.y}px", zIndex: "9999", pointerEvents: "none" });
		native.innerHTML = ${JSON.stringify(drawn)};
		document.documentElement.append(native);
	});`;
}

export function appWindow({
	area = APP_AREA,
	buttons = false,
}: {
	readonly area?: typeof APP_AREA | undefined;
	readonly buttons?: boolean;
} = {}): string {
	return `(() => {
	if (location.protocol === "about:" || window.top !== window) return;
	const area = ${JSON.stringify(area)};
	const values = () => ({
		insets: { top: 0, right: 0, bottom: 0, left: 0 },
		titlebarArea: { x: area.x, y: area.y, width: Math.max(0, innerWidth - area.x - area.right), height: area.height },
		titlebarAreaInsetRight: area.right,
		regions: [],
	});
	let sequence = 0;
	let asked = 0;
	const waiting = new Map();
	const send = (detail) => window.dispatchEvent(new CustomEvent("pi-host", { detail: { version: 1, ...detail } }));
	const heard = [];
	const postMessage = (message) => {
		heard.push(message);
		if (message.kind === "hello")
			setTimeout(() => send({ kind: "hello", sequence: ++sequence, values: values(), capabilities: ["pointer", "route", "fileDrag"] }));
		if (message.kind === "pointer") waiting.get(message.ask)?.(message.control);
	};
	window.webkit = { messageHandlers: { piHost: { postMessage } } };
	window.__app = {
		area,
		heard,
		ask: (x, y) =>
			new Promise((resolve) => {
				const ask = ++asked;
				waiting.set(ask, (control) => {
					waiting.delete(ask);
					send({ kind: "pointer", ask: ++asked, at: null });
					resolve(control);
				});
				send({ kind: "pointer", ask, at: { x, y } });
			}),
	};
	${buttons ? windowButtons(area) : ""}
})();`;
}
