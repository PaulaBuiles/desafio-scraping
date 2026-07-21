import type { AxiosInstance } from "axios";
import { load } from "cheerio";
import { getPartialUpdateContent, parseJsfPartialResponse } from "../jsf/partialResponse.js";
import { extractViewState } from "../jsf/viewState.js";
import { parseDocumentRecords } from "./documentParser.js";

export interface SearchResultPage {
	documents: ReturnType<typeof parseDocumentRecords>;
	viewState?: string;
	rawType: "html" | "partial";
	responseBody: string;
}

export interface SearchRequestInput {
	viewState: string;
	text: string;
	page: number;
	cookieHeader?: string;
	formAction?: string;
	referer?: string;
}

function buildSearchPayload(input: SearchRequestInput): string {
	const searchParams = new URLSearchParams();

	searchParams.set("formBuscador", "formBuscador");
	searchParams.set("javax.faces.ViewState", input.viewState);
	searchParams.set("formBuscador:tabpanel-value", "general");
	searchParams.set("formBuscador:txtBusqueda", input.text);
	searchParams.set("formBuscador:buCorte", "1");
	searchParams.set("formBuscador:buDistrito", "0");
	searchParams.set("formBuscador:buEspecialidad", "0");
	searchParams.set("formBuscador:buSala", "0");
	searchParams.set("formBuscador:buPretensionDelitoSupValue", "");
	searchParams.set("formBuscador:buPretensionDelitoSupInput", "");
	searchParams.set("formBuscador:buPretensionValue", "");
	searchParams.set("formBuscador:buPretensionInput", "");
	searchParams.set("formBuscador:buPalabraClaveValue", "");
	searchParams.set("formBuscador:buPalabraClaveInput", "");
	searchParams.set("formBuscador:buNroExpediente", "Ingrese Nro de Expediente XXXXXX");
	searchParams.set("formBuscador:buAnio", "");
	searchParams.set("formBuscador:j_idt31", "formBuscador:j_idt31");
	searchParams.set("forward", "buscar");
	searchParams.set("busqueda", "especializada");
	searchParams.set("formBuscador:j_idt34", "21");
	searchParams.set("formBuscador:j_idt35", "DESC");
	searchParams.set("formBuscador:j_idt36", "Principal");
	searchParams.set("formBuscador:j_idt37", "1");

	return searchParams.toString();
}

function parseSearchResponse(responseBody: string): SearchResultPage {
	const trimmed = responseBody.trim();

	if (trimmed.startsWith("<partial-response")) {
		const parsed = parseJsfPartialResponse(trimmed);
		const panelHtml = getPartialUpdateContent(trimmed, "formBuscador:panel") ?? "";
		return {
			documents: parseDocumentRecords(panelHtml),
			viewState: parsed.viewState,
			rawType: "partial",
			responseBody: trimmed,
		};
	}

	return {
		documents: parseDocumentRecords(trimmed),
		viewState: extractViewState(trimmed),
		rawType: "html",
		responseBody: trimmed,
	};
}

export async function runSearch(
	client: AxiosInstance,
	input: SearchRequestInput,
): Promise<SearchResultPage> {
	const payload = buildSearchPayload(input);
	const postPath = input.formAction ?? "/jurisprudenciaweb/faces/page/inicio.xhtml";
	const response = await client.post(postPath, payload, {
		headers: {
			Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
			"Content-Type": "application/x-www-form-urlencoded",
			Origin: "https://jurisprudencia.pj.gob.pe",
			Referer: input.referer ?? "https://jurisprudencia.pj.gob.pe/jurisprudenciaweb/faces/page/inicio.xhtml",
			"Cache-Control": "max-age=0",
			Priority: "u=0, i",
			"Sec-CH-UA": '"Not;A=Brand";v="8", "Chromium";v="150", "Google Chrome";v="150"',
			"Sec-CH-UA-Mobile": "?0",
			"Sec-CH-UA-Platform": '"Windows"',
			"Sec-Fetch-Dest": "document",
			"Sec-Fetch-Mode": "navigate",
			"Sec-Fetch-Site": "same-origin",
			"Sec-Fetch-User": "?1",
			"Upgrade-Insecure-Requests": "1",
			...(input.cookieHeader ? { Cookie: input.cookieHeader } : {}),
		},
	});

	const body = typeof response.data === "string" ? response.data : String(response.data);
	return parseSearchResponse(body);
}

export function buildSearchBody(input: SearchRequestInput): string {
	return buildSearchPayload(input);
}
