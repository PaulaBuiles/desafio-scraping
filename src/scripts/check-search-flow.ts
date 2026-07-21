import { INITIAL_URL } from "../config.js";
import { createHttpClient } from "../http/client.js";
import { extractFormAction, extractViewState, normalizeFormAction } from "../jsf/viewState.js";
import { buildSearchBody, runSearch } from "../scraper/search.js";
import { fetchResultPage, hasNextPage } from "../scraper/pagination.js";
import { parseJsfPartialResponse } from "../jsf/partialResponse.js";

async function main(): Promise<void> {
	const client = createHttpClient();
	const initialResponse = await client.get(INITIAL_URL, {
		headers: {
			Accept:
				"text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
			"Cache-Control": "max-age=0",
			"Upgrade-Insecure-Requests": "1",
		},
	});

	const initialHtml = typeof initialResponse.data === "string" ? initialResponse.data : String(initialResponse.data);
	const viewState = extractViewState(initialHtml);
	const formAction = extractFormAction(initialHtml);
	const referer =
		(typeof initialResponse.request?.res?.responseUrl === "string" && initialResponse.request.res.responseUrl.length > 0
			? initialResponse.request.res.responseUrl
			: INITIAL_URL);

	if (!viewState) {
		throw new Error("ViewState not found in initial response");
	}

	console.log("Initial form action:", formAction ?? "not found");

	const effectiveViewState = process.env.SEARCH_VIEWSTATE_OVERRIDE?.trim() || viewState;

	const searchResult = await runSearch(client, {
		viewState: effectiveViewState,
		text: "penal",
		page: 1,
		cookieHeader: process.env.SEARCH_COOKIE_OVERRIDE?.trim(),
		formAction:
			process.env.SEARCH_FORM_ACTION_OVERRIDE?.trim() ||
			(formAction ? normalizeFormAction(formAction) : undefined),
		referer,
	});

	console.log("Raw type:", searchResult.rawType);
	console.log("Documents:", searchResult.documents.length);
	console.log("First recurso:", searchResult.documents[0]?.recurso ?? "not found");
	console.log("First download URL:", searchResult.documents[0]?.downloadUrl ?? "not found");
	console.log("ViewState present:", Boolean(searchResult.viewState));
	console.log("Has next page:", hasNextPage(searchResult.responseBody));
	if (hasNextPage(searchResult.responseBody) && searchResult.viewState) {
		const secondPage = await fetchResultPage(client, searchResult.viewState, 2);
		console.log("Page 2 documents:", secondPage.documents.length);
		console.log("Page 2 ViewState present:", Boolean(secondPage.viewState));
		console.log("Page 2 updates:", parseJsfPartialResponse(secondPage.responseBody).updates.map((item) => item.id).join(", "));
	}
}

main().catch((error: unknown) => {
	if (typeof error === "object" && error !== null && "response" in error) {
		const typedError = error as {
			response?: { status?: number; data?: unknown };
			config?: { data?: unknown; headers?: unknown };
		};
		console.error("Status:", typedError.response?.status ?? "unknown");
		console.error("Response body:", String(typedError.response?.data ?? ""));
		console.error("Axios sent body:", String(typedError.config?.data ?? ""));
		console.error("Axios headers:", JSON.stringify(typedError.config?.headers ?? {}, null, 2));
		console.error("Expected body shape:", buildSearchBody({ viewState: "unknown", text: "penal", page: 1 }));
	}
	const message = error instanceof Error ? error.message : String(error);
	console.error("Search flow check failed:", message);
	process.exitCode = 1;
});
