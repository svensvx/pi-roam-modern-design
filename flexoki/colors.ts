// The Flexoki palette (https://stephango.com/flexoki, MIT) on the color tokens of Pi Roam (`/tokens.css`).
//
// Most tokens get their color from a primitive scale (`--primitive-color-<family>-<step>`), so the scales change here.
// Only the steps that the light theme uses are listed. `test/colors.test.ts` finds a step that a new Pi Roam adds.

const BLACK = "#100f0f";
const PAPER = "#fffcf0";

/** One Flexoki color, by its step. */
type Scale = Readonly<Record<50 | 100 | 500 | 600 | 700 | 800, string>>;

const BASE = {
	50: "#f2f0e5",
	100: "#e6e4d9",
	300: "#b7b5ac",
	500: "#878580",
	600: "#6f6e69",
	700: "#575653",
	850: "#343331",
	900: "#282726",
	950: "#1c1b1a",
};
const RED: Scale = { 50: "#ffe1d5", 100: "#ffcabb", 500: "#c03e35", 600: "#af3029", 700: "#942822", 800: "#6c201c" };
const YELLOW: Scale = { 50: "#faeec6", 100: "#f6e2a0", 500: "#be9207", 600: "#ad8301", 700: "#8e6b01", 800: "#664d01" };
const GREEN: Scale = { 50: "#edeecf", 100: "#dde2b2", 500: "#768d21", 600: "#66800b", 700: "#536907", 800: "#3d4c07" };
const CYAN: Scale = { 50: "#ddf1e4", 100: "#bfe8d9", 500: "#2f968d", 600: "#24837b", 700: "#1c6c66", 800: "#164f4a" };
const BLUE: Scale = { 50: "#e1eceb", 100: "#c6dde8", 500: "#3171b2", 600: "#205ea6", 700: "#1a4f8c", 800: "#163b66" };
const PURPLE: Scale = { 50: "#f0eaec", 100: "#e2d9e9", 500: "#735eb5", 600: "#5e409d", 700: "#4f3685", 800: "#3c2a62" };

/** The color halfway between two `#rrggbb` colors: Flexoki has no step for some hover states. */
function between(a: string, b: string): string {
	const channel = (color: string, at: number) => Number.parseInt(color.slice(at, at + 2), 16);
	const mixed = [1, 3, 5].map((at) => Math.round((channel(a, at) + channel(b, at)) / 2));
	return `#${mixed.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

/** `color` with an opacity. */
function faded(color: string, opacity: number): string {
	return `${color}${Math.round(opacity * 255)
		.toString(16)
		.padStart(2, "0")}`;
}

/**
 * A family of Pi Roam in a Flexoki color. `text` is the step for text and filled buttons. It is 600 where that is
 * readable on paper (contrast 4.5), else 700.
 */
function family(name: string, scale: Scale, text: 600 | 700): Record<string, string> {
	const [line, darker] = text === 600 ? ([500, 700] as const) : ([600, 800] as const);
	const steps = {
		60: scale[50],
		80: between(scale[50], scale[100]),
		100: scale[100],
		500: scale[line],
		540: between(scale[line], scale[text]),
		580: scale[text],
		600: scale[text],
		640: between(scale[text], scale[darker]),
		680: scale[darker],
	};
	return Object.fromEntries(Object.entries(steps).map(([step, color]) => [`primitive-color-${name}-${step}`, color]));
}

/** The see-through fills of a button without a background, under the pointer and pressed. */
function ghost(name: string, color: string): Record<string, string> {
	return {
		[`semantic-color-background-fill-ghost${name}-hover`]: faded(color, 0.08),
		[`semantic-color-background-fill-ghost${name}-active`]: faded(color, 0.14),
	};
}

/** Each token that changes, without its `--`, and its color. The logos keep the colors of Pi. */
export const FLEXOKI_LIGHT: Readonly<Record<string, string>> = {
	"primitive-color-black": BLACK,
	"primitive-color-white": PAPER,
	"primitive-color-graphite-10": PAPER,
	"primitive-color-graphite-20": between(PAPER, BASE[50]),
	"primitive-color-graphite-25": PAPER,
	"primitive-color-graphite-60": BASE[50],
	"primitive-color-graphite-80": between(BASE[50], BASE[100]),
	"primitive-color-graphite-100": BASE[100],
	"primitive-color-graphite-500": BASE[500],
	"primitive-color-graphite-600": BASE[600],
	"primitive-color-graphite-640": between(BASE[600], BASE[700]),
	"primitive-color-graphite-680": BASE[700],
	"primitive-color-graphite-700": BASE[700],
	"primitive-color-graphite-820": BASE[850],
	"primitive-color-graphite-860": BASE[900],
	"primitive-color-graphite-900": BASE[950],
	...family("cerulian-blue", BLUE, 600),
	...family("coral-red", RED, 600),
	...family("amethyst-violet", PURPLE, 600),
	...family("turquoise-green", GREEN, 700),
	...family("cream-yellow", YELLOW, 700),
	...family("calamine-blue", CYAN, 700),

	// Charts, and the orange of a board: the lighter steps, as Flexoki uses them for shapes.
	"primitive-color-data-viz-100": "#4385be",
	"primitive-color-data-viz-200": "#da702c",
	"primitive-color-data-viz-300": "#d14d41",
	"primitive-color-data-viz-400": "#3aa99f",
	"primitive-color-data-viz-500": "#879a39",
	"primitive-color-data-viz-600": "#d0a215",
	"primitive-color-data-viz-700": "#8b7ec8",
	"primitive-color-data-viz-800": "#e47da8",
	"primitive-color-data-viz-900": "#71320d",
	"primitive-color-data-viz-1000": BASE[300],

	// These tokens have a color of their own in Pi Roam, not one of a scale.
	...ghost("", BLUE[600]),
	...ghost("-information", BLUE[600]),
	...ghost("-negative", RED[600]),
	...ghost("-neutral", BLACK),
	...ghost("-positive", GREEN[700]),
	...ghost("-warning", YELLOW[700]),
	"semantic-color-background-activity": faded(BLACK, 0.04),
	"semantic-color-background-backdrop": faded(BLACK, 0.15),
	"semantic-color-background-scrim": faded(BLACK, 0.5),
	"semantic-color-background-scrim-hover": faded(BLACK, 0.15),
	"semantic-color-border-edge": faded(BLACK, 0.1),
	"semantic-color-focus-halo": faded(BLUE[500], 0.35),
	"semantic-color-focus-halo-negative": faded(RED[500], 0.35),

	// Text on a tinted background needs one step more.
	"semantic-color-text-on-secondary-fill": BASE[700],
	"semantic-color-text-on-secondary-fill-warning": YELLOW[800],

	// Code in the roles that Flexoki gives its colors.
	"semantic-color-text-code-keyword": GREEN[700],
	"semantic-color-text-code-function": "#9d4310",
	"semantic-color-text-code-string": CYAN[700],
	"semantic-color-text-code-number": PURPLE[600],
	"semantic-color-text-code-type": YELLOW[700],
	"semantic-color-text-code-variable": BLUE[600],
};
