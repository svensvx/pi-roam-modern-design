// The server puts the script with the colors into the head of each page.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
import { HEAD_SCRIPT } from "./head-script.ts";

export default defineFacet((_host, self) => {
	self.contribute(PageHeadScripts, { source: HEAD_SCRIPT, when: "always" });
});
