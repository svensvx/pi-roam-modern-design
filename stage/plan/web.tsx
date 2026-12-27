// A stand-in for `svx.claude-sub`: its figure in the footer of the message box, with the names that the look reads (the
// part `svx.claude-sub.plan`, and `data-level` on the button). `localStorage.plan` sets the level: ok, warning or limit.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { Popover, usePopup } from "@earendil-works/pi-roam/v1/web";
import { composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import styles from "./web.module.css";

const WORDS = { ok: "5h 12% · 7d 31%", warning: "5h 84% · 7d 41%", limit: "5h 97% · 7d 52%" } as const;

export default defineFacet((_host, self) => {
	composerPart(self, { slot: "footer", part: "svx.claude-sub.plan", component: Plan });
});

function Plan() {
	const popup = usePopup();
	const stored = localStorage.getItem("plan");
	const level = stored === "warning" || stored === "limit" ? stored : "ok";
	return (
		<Popover.Root popup={popup}>
			<Popover.Trigger aria-label={`Claude plan usage: ${WORDS[level]}`} className={styles.usage} data-level={level}>
				{WORDS[level]}
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Positioner align="end" side="top" sideOffset={4}>
					<Popover.Popup data-plan-detail="">
						<Popover.Title>Claude plan</Popover.Title>
						<p>5-hour limit: resets at 18:00</p>
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}
