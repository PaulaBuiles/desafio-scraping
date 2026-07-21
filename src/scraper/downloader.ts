import { access, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import axios, { type AxiosInstance } from "axios";
import { SITE_ORIGIN } from "../config.js";
import type { DocumentRecord } from "../types/document.js";
import { wait } from "../utils/time.js";

export interface DownloadOptions {
	directory: string;
	maxRetries: number;
	baseDelayMs: number;
}

function safeFilePart(value: string): string {
	return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[<>:"/\\|?*\x00-\x1F]/g, "-")
		.replace(/\s+/g, "_").replace(/_+/g, "_").slice(0, 90);
}

export function pdfFileName(document: DocumentRecord): string {
	return `${safeFilePart(document.nroExpediente)}_${safeFilePart(document.recurso)}_${document.uuid}.pdf`;
}

export async function downloadPdf(client: AxiosInstance, document: DocumentRecord, options: DownloadOptions): Promise<string> {
	await mkdir(options.directory, { recursive: true });
	const destination = join(options.directory, pdfFileName(document));
	try {
		await access(destination);
		return destination;
	} catch {
		// El archivo aún no existe.
	}
	const url = new URL(document.downloadUrl, SITE_ORIGIN).toString();

	for (let attempt = 0; attempt <= options.maxRetries; attempt += 1) {
		try {
			const response = await client.get<ArrayBuffer>(url, { responseType: "arraybuffer", headers: { Accept: "application/pdf,*/*" } });
			const data = Buffer.from(response.data);
			const contentType = String(response.headers["content-type"] ?? "");
			if (!contentType.includes("pdf") && data.subarray(0, 4).toString() !== "%PDF") {
				throw new Error(`La respuesta de ${document.uuid} no es un PDF`);
			}
			await writeFile(destination, data);
			return destination;
		} catch (error: unknown) {
			const status = axios.isAxiosError(error) ? error.response?.status : undefined;
			if (status !== 429 || attempt === options.maxRetries) throw error;
			const retryAfter = Number(axios.isAxiosError(error) ? error.response?.headers["retry-after"] : 0);
			const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : options.baseDelayMs * 2 ** attempt;
			console.warn(`429 al descargar ${document.uuid}. Reintento ${attempt + 1}/${options.maxRetries} en ${delay} ms.`);
			await wait(delay);
		}
	}
	throw new Error(`No fue posible descargar ${document.uuid}`);
}
