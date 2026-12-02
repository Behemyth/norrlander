import { isNoIndexRule } from '@nuxtjs/robots/util';
import { ELEMENT_NODE, parse, walkSync } from 'ultrahtml';

export function noindexReviewMarkdownPath(path: string, html: string): string | undefined {
	const pagePath = path.replace(/\/+$/, '');
	if (!/^\/review\/(?:movie|show)(?:\/|$)/.test(pagePath)) return undefined;

	let noindex = false;
	walkSync(parse(html), (node) => {
		if (node.type !== ELEMENT_NODE || node.name.toLowerCase() !== 'meta') return;
		if (node.attributes.name?.toLowerCase() !== 'robots') return;
		const rule = node.attributes.content;
		if (!rule) throw new Error(`[review markdown] Missing robots content on ${pagePath}`);
		if (isNoIndexRule(rule.toLowerCase())) noindex = true;
	});

	return noindex ? `${pagePath}.md` : undefined;
}
