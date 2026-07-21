import { load, type CheerioAPI, type Cheerio } from "cheerio";
import type { Element } from "domhandler";
import type { DocumentRecord } from "../types/document.js";

function normalizeText(value: string | undefined): string {
	return value?.replace(/\s+/g, " ").trim() ?? "";
}

function readFieldValue($: CheerioAPI, row: Cheerio<Element>, labelText: string): string {
	const label = row
		.find("div.col-md-12.txtbold")
		.filter((_: number, element: Element) => normalizeText($(element).text()) === labelText)
		.first();

	if (label.length === 0) {
		return "";
	}

	const container = label.closest("div.col-sm-4.marginb, div.col-sm-8.marginb, div.col-sm-12.marginb");
	const value = container.find("div.col-md-12").last().text();
	return normalizeText(value);
}

export function parseDocumentRecords(html: string): DocumentRecord[] {
	const $ = load(html);
	const records: DocumentRecord[] = [];

	$("div.rf-p[id^='formBuscador:repeat:']").each((_, element) => {
		const row = $(element);
		const downloadUrl = row.find("a[href^='/jurisprudenciaweb/ServletDescarga?uuid=']").attr("href")?.trim();
		const uuid = downloadUrl?.match(/[?&]uuid=([^&]+)/)?.[1] ?? "";
		const headerSpans = row.find("div.rf-p-hdr span");
		const recurso = normalizeText(headerSpans.eq(0).text());
		const nroExpediente = normalizeText(headerSpans.eq(1).text());

		if (!uuid || !downloadUrl || !recurso || !nroExpediente) {
			return;
		}

		records.push({
			uuid,
			recurso,
			nroExpediente,
			pretensionDelito: readFieldValue($, row, "Pretensión/Delito:"),
			tipoResolucion: readFieldValue($, row, "Tipo Resolución:"),
			fechaResolucion: readFieldValue($, row, "Fecha Resolución:"),
			salaSuprema: readFieldValue($, row, "Sala Suprema:"),
			normaDerechoInterno: readFieldValue($, row, "Norma de Derecho Interno:"),
			sumilla: readFieldValue($, row, "Sumilla:"),
			palabrasClave: readFieldValue($, row, "Palabras Clave:"),
			downloadUrl,
		});
	});

	return records;
}
