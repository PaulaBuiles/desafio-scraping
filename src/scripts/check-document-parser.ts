import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseDocumentRecords } from "../scraper/documentParser.js";

async function main(): Promise<void> {
	const fixturePath = resolve(process.cwd(), "tests/fixtures/jsf-result-page-2.html");
	const html = await readFile(fixturePath, "utf8");
	const records = parseDocumentRecords(html);

	console.log("Records:", records.length);
	console.log("UUID:", records[0]?.uuid ?? "not found");
	console.log("Recurso:", records[0]?.recurso ?? "not found");
	console.log("Download URL:", records[0]?.downloadUrl ?? "not found");
}

main().catch((error: unknown) => {
	const message = error instanceof Error ? error.message : String(error);
	console.error("Document parser check failed:", message);
	process.exitCode = 1;
});
