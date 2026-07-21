import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { getPartialUpdateContent, parseJsfPartialResponse } from "../jsf/partialResponse.js";

async function main(): Promise<void> {
	const fixturePath = resolve(process.cwd(), "tests/fixtures/jsf-partial-page-2.xml");
	const xml = await readFile(fixturePath, "utf8");
	const parsed = parseJsfPartialResponse(xml);

	console.log("Updates:", parsed.updates.map((update) => update.id).join(", "));
	console.log("ViewState:", parsed.viewState ?? "not found");
	console.log("Panel update present:", Boolean(getPartialUpdateContent(xml, "formBuscador:panel")));
}

main().catch((error: unknown) => {
	const message = error instanceof Error ? error.message : String(error);
	console.error("Partial response check failed:", message);
	process.exitCode = 1;
});
