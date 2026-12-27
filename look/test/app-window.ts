// The window of the desktop app, imitated for the browser tests. The real app is a WKWebView: it speaks the "host bridge"
// (`plugins/host-bridge/spec/README.md` of Pi Roam) and lays its own buttons over the page's top bar.
//
// `appWindow` gives the script that plays the app's side of the bridge before the first paint: it answers the `hello` of
// the page with where its buttons are. `window.__app.ask(x, y)` asks the page what is under the pointer there: a box
// (the page's control) or `null` (the window drags).

/**
 * Where the page may draw in the top bar. The app has its own controls before it: the three buttons of the window, a
 * capsule with Back and Forward, and one with the name of the Pi. With the name "default" they end at about 307 px.
 */
export const APP_AREA = { x: 316, y: 0, height: 44, right: 12 };

export function appWindow({ area = APP_AREA }: { readonly area?: typeof APP_AREA | undefined } = {}): string {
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
})();`;
}
