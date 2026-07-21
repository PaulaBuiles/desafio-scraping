import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import axios, { type AxiosInstance } from "axios";
import { INITIAL_URL } from "../config.js";
import { createHttpClient } from "../http/client.js";
import { extractFormAction, extractViewState, normalizeFormAction } from "../jsf/viewState.js";
import type { DocumentRecord } from "../types/document.js";
import { wait } from "../utils/time.js";
import { downloadPdf } from "./downloader.js";
import { fetchResultPage, hasNextPage } from "./pagination.js";
import { runSearch, type SearchResultPage } from "./search.js";

export interface CrawlOptions {
	query: string;
	maxPages: number;
	maxDocuments: number;
	downloadPdfs: boolean;
	requestDelayMs: number;
	maxDownloadRetries: number;
	dataFile: string;
	failureFile: string;
	downloadDirectory: string;
}

export interface FailedDownload {
	uuid: string;
	downloadUrl: string;
	error: string;
}

async function saveJson(path: string, value: unknown): Promise<void> {
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function startSearch(query: string): Promise<{ client: AxiosInstance; page: SearchResultPage }> {
	let lastError: unknown;
	for (let attempt = 1; attempt <= 3; attempt += 1) {
		const client = createHttpClient();
		try {
			const response = await client.get(INITIAL_URL);
			const html = typeof response.data === "string" ? response.data : String(response.data);
			const viewState = extractViewState(html);
			if (!viewState) throw new Error("No se encontró javax.faces.ViewState en la página de inicio");
			const action = extractFormAction(html);
			const page = await runSearch(client, {
				viewState,
				text: query,
				page: 1,
				formAction: action ? normalizeFormAction(action) : undefined,
				referer: INITIAL_URL,
			});
			return { client, page };
		} catch (error: unknown) {
			lastError = error;
			const status = axios.isAxiosError(error) ? error.response?.status : undefined;
			if (attempt === 3 || (status !== 500 && status !== 502 && status !== 503)) throw error;
			console.warn(`El servidor falló al iniciar la sesión (${status}). Nuevo intento ${attempt}/3.`);
			await wait(500 * attempt);
		}
	}
	throw lastError;
}

export async function crawl(options: CrawlOptions): Promise<{ documents: DocumentRecord[]; failures: FailedDownload[] }> {
	const { client, page: firstPage } = await startSearch(options.query);
	const documents: DocumentRecord[] = [];
	const failures: FailedDownload[] = [];
	const seen = new Set<string>();
	let current = firstPage;
	let pageNumber = 1;

	while (true) {
		const remaining = options.maxDocuments > 0 ? options.maxDocuments - documents.length : Number.POSITIVE_INFINITY;
		const newDocuments = current.documents.filter((document) => !seen.has(document.uuid)).slice(0, remaining);
		for (const document of newDocuments) {
			seen.add(document.uuid);
			documents.push(document);
			console.log(`[página ${pageNumber}] ${document.nroExpediente} - ${document.recurso}`);
			if (options.downloadPdfs) {
				try {
					await downloadPdf(client, document, {
						directory: options.downloadDirectory,
						maxRetries: options.maxDownloadRetries,
						baseDelayMs: Math.max(options.requestDelayMs, 1000),
					});
				} catch (error: unknown) {
					const message = error instanceof Error ? error.message : String(error);
					failures.push({ uuid: document.uuid, downloadUrl: document.downloadUrl, error: message });
					console.error(`No se pudo descargar ${document.uuid}: ${message}`);
				}
				await wait(options.requestDelayMs);
			}
		}

		await saveJson(options.dataFile, documents);
		await saveJson(options.failureFile, failures);
		const reachedPageLimit = options.maxPages > 0 && pageNumber >= options.maxPages;
		const reachedDocumentLimit = options.maxDocuments > 0 && documents.length >= options.maxDocuments;
		if (reachedPageLimit || reachedDocumentLimit || !hasNextPage(current.responseBody)) break;
		if (!current.viewState) throw new Error(`La página ${pageNumber} no devolvió un ViewState para continuar`);
		pageNumber += 1;
		await wait(options.requestDelayMs);
		current = await fetchResultPage(client, current.viewState, pageNumber);
		if (current.documents.length === 0) throw new Error(`La página ${pageNumber} no devolvió documentos`);
	}

	console.log(`Proceso terminado: ${documents.length} documentos, ${failures.length} descargas fallidas.`);
	return { documents, failures };
}
