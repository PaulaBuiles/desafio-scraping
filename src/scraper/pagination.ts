import type { AxiosInstance } from "axios";
import { load } from "cheerio";
import { getPartialUpdateContent, parseJsfPartialResponse } from "../jsf/partialResponse.js";
import { parseDocumentRecords } from "./documentParser.js";
import type { SearchResultPage } from "./search.js";

const RESULT_URL = "/jurisprudenciaweb/faces/page/resultado.xhtml";

export function hasNextPage(responseBody: string): boolean {
	const scroller = getPartialUpdateContent(responseBody, "formBuscador:data1") ?? responseBody;
	const $ = load(scroller);
	return $("#formBuscador\\:data1_ds_next").length > 0;
}

export async function fetchResultPage(client: AxiosInstance, viewState: string, page: number): Promise<SearchResultPage> {
	const params = new URLSearchParams();
	params.set("formBuscador", "formBuscador");
	params.set("javax.faces.ViewState", viewState);
	params.set("javax.faces.partial.ajax", "true");
	params.set("javax.faces.source", "formBuscador:data1");
	params.set("javax.faces.partial.execute", "formBuscador:data1");
	params.set("javax.faces.partial.render", "formBuscador:data1");
	params.set("formBuscador:data1", "formBuscador:data1");
	params.set("formBuscador:data1:page", String(page));
	params.set("rfExt", "null");

	const response = await client.post(RESULT_URL, params.toString(), {
		headers: {
			Accept: "application/xml, text/xml, */*; q=0.01",
			"Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
			"Faces-Request": "partial/ajax",
			Origin: "https://jurisprudencia.pj.gob.pe",
			Referer: "https://jurisprudencia.pj.gob.pe/jurisprudenciaweb/faces/page/resultado.xhtml",
			"X-Requested-With": "XMLHttpRequest",
		},
	});

	const body = typeof response.data === "string" ? response.data.trim() : String(response.data).trim();
	const parsed = parseJsfPartialResponse(body);
	const panelUpdate = getPartialUpdateContent(body, "formBuscador:panel");
	const repeatUpdate = getPartialUpdateContent(body, "formBuscador:repeat");
	const panelHtml = panelUpdate ?? (repeatUpdate ? `<div id="formBuscador:panel">${repeatUpdate}</div>` : "");
	return {
		documents: parseDocumentRecords(panelHtml),
		viewState: parsed.viewState,
		rawType: "partial",
		responseBody: body,
	};
}
