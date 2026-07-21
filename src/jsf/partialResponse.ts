export interface JsfPartialUpdate {
	id: string;
	content: string;
}

export interface ParsedJsfPartialResponse {
	updates: JsfPartialUpdate[];
	viewState?: string;
}

const UPDATE_PATTERN = /<update id="([^"]+)"[^>]*>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/update>/g;
const VIEW_STATE_PATTERN = /<update id="javax\.faces\.ViewState"[^>]*>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/update>/;

export function parseJsfPartialResponse(xml: string): ParsedJsfPartialResponse {
	const updates: JsfPartialUpdate[] = [];

	for (const match of xml.matchAll(UPDATE_PATTERN)) {
		const id = match[1]?.trim();
		const content = match[2] ?? "";

		if (!id) {
			continue;
		}

		updates.push({ id, content });
	}

	const viewStateMatch = xml.match(VIEW_STATE_PATTERN);

	return {
		updates,
		viewState: viewStateMatch?.[1]?.trim() || undefined,
	};
}

export function getPartialUpdateContent(xml: string, updateId: string): string | undefined {
	const parsed = parseJsfPartialResponse(xml);
	return parsed.updates.find((update) => update.id === updateId)?.content;
}
