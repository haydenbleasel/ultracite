// Copied from https://github.com/withastro/astro/blob/9050e3819c51b0383cced278c278bc6f45c63468/packages/astro/src/vite-plugin-astro/query.ts (MIT).
// Unchanged. `calls` is ours.

interface AstroQuery {
	astro?: boolean;
	src?: boolean;
	type?: 'script' | 'template' | 'style' | 'custom';
	index?: number;
	lang?: string;
	raw?: boolean;
	inline?: boolean;
	container?: boolean;
}

interface ParsedRequestResult {
	filename: string;
	query: AstroQuery;
}

export function parseAstroRequest(id: string): ParsedRequestResult {
	const [filename, rawQuery] = id.split(`?`, 2);
	const query = Object.fromEntries(new URLSearchParams(rawQuery).entries()) as AstroQuery;
	if (query.astro != null) {
		query.astro = true;
	}
	if (query.src != null) {
		query.src = true;
	}
	if (query.index != null) {
		query.index = Number(query.index);
	}
	if (query.raw != null) {
		query.raw = true;
	}
	if (query.inline != null) {
		query.inline = true;
	}
	if (query.container != null) {
		query.container = true;
	}
	return {
		filename,
		query,
	};
}

export const calls = {
	'every flag missing': () => parseAstroRequest('/src/pages/index.astro').query,
	'a style request': () => parseAstroRequest('/src/pages/index.astro?astro&type=style&index=0').query,
};
