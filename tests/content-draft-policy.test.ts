import { afterEach, expect, it, vi } from 'vitest';
import { DRAFT_ONLY_COLLECTIONS, WRITEUP_COLLECTIONS } from '../modules/content';

vi.mock('@nuxt/content', () => ({
	defineContentConfig: (config: unknown) => config,
	defineCollection: (collection: unknown) => collection,
}));

afterEach(() => {
	vi.unstubAllEnvs();
	vi.resetModules();
});

function excludesDrafts(source: unknown): boolean {
	if (!source || typeof source !== 'object' || !('exclude' in source)) return false;
	return Array.isArray(source.exclude) && source.exclude.includes('**/_*.md');
}

it.each(['development', 'production'])('applies the %s policy to every page collection', async (mode) => {
	vi.stubEnv('NODE_ENV', mode);
	vi.stubEnv('NUXT_INCLUDE_DRAFTS', 'true');
	vi.resetModules();

	const config = (await import('../content.config')).default;
	const pages = Object.entries(config.collections).filter(([, collection]) => collection.type === 'page');
	const expected = [...DRAFT_ONLY_COLLECTIONS, ...WRITEUP_COLLECTIONS];

	expect(new Set(expected).size).toBe(expected.length);
	expect(pages.map(([name]) => name).sort()).toEqual(expected.sort());
	for (const [name, collection] of pages) {
		expect(excludesDrafts(collection.source), name).toBe(
			mode === 'production' && DRAFT_ONLY_COLLECTIONS.includes(name),
		);
	}
});
