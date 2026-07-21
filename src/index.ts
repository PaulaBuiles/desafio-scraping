import { resolve } from "node:path";
import { crawl } from "./scraper/crawl.js";

function argument(name: string): string | undefined {
	const index = process.argv.indexOf(name);
	return index >= 0 ? process.argv[index + 1] : undefined;
}

function numberArgument(name: string, fallback: number): number {
	const value = argument(name);
	if (value === undefined) return fallback;
	const parsed = Number(value);
	if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`${name} debe ser un número mayor o igual a cero`);
	return parsed;
}

async function main(): Promise<void> {
	await crawl({
		query: argument("--query") ?? "penal",
		maxPages: numberArgument("--max-pages", 0),
		maxDocuments: numberArgument("--max-documents", 0),
		downloadPdfs: !process.argv.includes("--no-download"),
		requestDelayMs: numberArgument("--delay", 1000),
		maxDownloadRetries: numberArgument("--retries", 4),
		dataFile: resolve(argument("--output") ?? "data/documentos.json"),
		failureFile: resolve(argument("--failures") ?? "logs/descargas-fallidas.json"),
		downloadDirectory: resolve(argument("--downloads") ?? "downloads"),
	});
}

main().catch((error: unknown) => {
	console.error("El scraper terminó con error:", error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
});
