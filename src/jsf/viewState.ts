import { load } from "cheerio";

export function extractViewState(html: string): string | undefined {
	const $ = load(html);
	const value = $("input[name='javax.faces.ViewState']").attr("value")?.trim();
	return value && value.length > 0 ? value : undefined;
}

export function extractFormId(html: string): string | undefined {
	const $ = load(html);
	const formId = $("form").first().attr("id")?.trim();
	return formId && formId.length > 0 ? formId : undefined;
}

export function extractFormAction(html: string): string | undefined {
	const $ = load(html);
	const action = $("form#formBuscador").attr("action")?.trim();
	return action && action.length > 0 ? action : undefined;
}

export function normalizeFormAction(action: string): string {
	return action.replace(/;jsessionid=[^?]*/i, "");
}
