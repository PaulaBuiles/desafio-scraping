import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { extractFormId, extractViewState } from "../jsf/viewState.js";

async function main(): Promise<void> {
	const fixturePath = resolve(process.cwd(), "tests/fixtures/jsf-initial-response.html");
	const html = await readFile(fixturePath, "utf8");

	console.log("Fixture form ID:", extractFormId(html) ?? "not found");
	console.log("Fixture viewState:", extractViewState(html) ?? "not found");
}

main().catch((error: unknown) => {
	const message = error instanceof Error ? error.message : String(error);
	console.error("Fixture check failed:", message);
	process.exitCode = 1;
});
