import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const execFileAsync = promisify(execFile);
const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const dates = 'date_published: 2024-01-01\ndate_modified: 2024-01-02';
const reviewFields = `intRating: 4\nentRating: 4\nrating: 4\nTMDB_ID: 1\n${dates}`;
const privateBody = '# PRIVATE_HEADING\n\nPRIVATE_PARAGRAPH\n\n![Private](/private-body.png)\n\n<!--more-->\n\nMore text.';

interface Page {
	path: string;
	title: string;
	description: string;
	is_draft: boolean;
	kind?: string;
	body: unknown;
	meta: Record<string, unknown>;
	seo: Record<string, unknown>;
	sitemap: Record<string, unknown> | null;
	images?: unknown;
}

interface Probe {
	pages: Record<string, Page[]>;
	search: Record<string, unknown>;
}

let tempRoot: string | undefined;
const results: Record<string, Probe> = {};

async function writeFixture(root: string, path: string, contents: string) {
	const target = join(root, path);
	await mkdir(dirname(target), { recursive: true });
	await writeFile(target, contents);
}

async function probe(mode: 'development' | 'production'): Promise<Probe> {
	const root = join(tempRoot!, mode);
	await mkdir(root, { recursive: true });
	await symlink(join(projectRoot, 'node_modules'), join(root, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
	await Promise.all([
		cp(join(projectRoot, 'content.config.ts'), join(root, 'content.config.ts')),
		cp(join(projectRoot, 'modules'), join(root, 'modules'), { recursive: true }),
		cp(join(projectRoot, 'shared', 'types'), join(root, 'shared', 'types'), { recursive: true }),
		cp(join(projectRoot, 'shared', 'utils'), join(root, 'shared', 'utils'), { recursive: true }),
		writeFixture(root, 'nuxt.config.ts', `export default defineNuxtConfig({
	modules: ['@nuxtjs/robots', '@nuxtjs/sitemap', '@nuxt/content'],
	site: { url: 'https://example.com' },
	content: { experimental: { sqliteConnector: 'native' } },
	compatibilityDate: '2025-04-28',
	telemetry: false,
	devtools: { enabled: false },
});`),
		writeFixture(root, 'content/blog/_draft.md', `---\ntitle: Draft blog\ndescription: Preview\n${dates}\n---\n\nDraft blog body.`),
		writeFixture(root, 'content/blog/published.md', `---\ntitle: Published blog\ndescription: Public\n${dates}\n---\n\nPublished blog body.`),
		writeFixture(root, 'content/portfolio/academic/_draft.md', `---\ntitle: Draft school\ndescription: Preview\ndegree: Degree\nlocation: Here\nstart_date: 2020-01-01\nlink: https://example.com\n${dates}\n---\n\nDraft school body.`),
		writeFixture(root, 'content/portfolio/career/_draft.md', `---\ntitle: Draft job\ndescription: Preview\nlocation: Here\npositions:\n  - title: Engineer\n    start_date: 2020-01-01\nlink: https://example.com\n${dates}\n---\n\nDraft job body.`),
		writeFixture(root, 'content/portfolio/project/_draft.md', `---\ntitle: Draft project\ndescription: Preview\nlink: https://example.com\nimage: /public.png\n${dates}\n---\n\nDraft project body.`),
		writeFixture(root, 'content/_notes.md', '---\ntitle: Draft notes\n---\n\nDraft notes body.'),
		writeFixture(root, 'content/reference.md', '---\ntitle: Public reference\n---\n\nPublic reference body.'),
		writeFixture(root, 'content/review/movie/_draft.md', `---\ntitle: Public movie\ndescription: Public movie description\nseo:\n  description: Public movie SEO\n${reviewFields}\n---\n\n${privateBody}`),
		writeFixture(root, 'content/review/movie/_minimal.md', `---\n${reviewFields}\n---\n\n${privateBody}`),
		writeFixture(root, 'content/review/show/_empty.md', `---\ntitle: Empty show\n${reviewFields}\n---\n\n  \n`),
		writeFixture(root, 'content/review/show/published.md', `---\n${reviewFields}\n---\n\n# Public show title\n\nPublic show description.`),
		writeFixture(root, 'content/photography/_draft.md', `---\ntitle: Public gallery\ndescription: Public gallery description\nseo:\n  description: Public gallery SEO\nimages:\n  - src: https://example.com/public.jpg\n${dates}\n---\n\n${privateBody}`),
		writeFixture(root, 'content/photography/_minimal.md', `---\n${dates}\n---\n\n${privateBody}`),
		writeFixture(root, 'content/photography/_empty.md', `---\ntitle: Empty gallery\n${dates}\n---\n\n  \n`),
		writeFixture(root, 'content/photography/_custom.md', `---\ntitle: Custom gallery\nsitemap:\n  loc: /custom-gallery\n  images:\n    - loc: /public-custom.jpg\n${dates}\n---\n\n${privateBody}`),
		writeFixture(root, 'content/photography/published.md', `---\n${dates}\n---\n\n# Published gallery\n\nPublic gallery text.\n\n![Public](/public-body.png)`),
		writeFixture(root, 'probe.mjs', `
import { DatabaseSync } from 'node:sqlite';
import { loadNuxt } from '@nuxt/kit';
import { generateSearchSections } from './node_modules/@nuxt/content/dist/runtime/internal/search.js';

const nuxt = await loadNuxt({ cwd: process.cwd(), dev: process.env.NODE_ENV === 'development', ready: true });
await nuxt.close();

const db = new DatabaseSync('.data/content/contents.sqlite', { readOnly: true });
const names = ['blog', 'academic', 'career', 'project', 'content', 'movie', 'show', 'photography'];
const pages = Object.fromEntries(names.map((name) => {
	const rows = db.prepare(\`SELECT * FROM _content_\${name}\`).all().map((row) => {
		for (const key of ['body', 'meta', 'seo', 'sitemap', 'images']) {
			if (typeof row[key] === 'string') row[key] = JSON.parse(row[key]);
		}
		row.is_draft = Boolean(row.is_draft);
		return row;
	});
	return [name, rows];
}));
db.close();

const search = {};
for (const name of ['blog', 'content', 'movie', 'show', 'photography']) {
	const query = {
		where() { return this; },
		select() { return this; },
		async all() { return pages[name]; },
	};
	search[name] = await generateSearchSections(query);
}
console.log('DRAFT_PROBE=' + JSON.stringify({ pages, search }));
`),
	]);

	const { stdout } = await execFileAsync(process.execPath, ['probe.mjs'], {
		cwd: root,
		env: { ...process.env, NODE_ENV: mode, NUXT_INCLUDE_DRAFTS: 'true', VITEST: 'true' },
		timeout: 90_000,
		maxBuffer: 5 * 1024 * 1024,
	});
	const result = stdout.split(/\r?\n/).find(line => line.startsWith('DRAFT_PROBE='));
	if (!result) throw new Error(`Nuxt content probe produced no result:\n${stdout}`);
	return JSON.parse(result.slice('DRAFT_PROBE='.length)) as Probe;
}

function page(mode: 'development' | 'production', collection: string, path: string): Page {
	const found = results[mode]!.pages[collection]!.find(item => item.path === path);
	expect(found, `${mode} ${collection} ${path}`).toBeDefined();
	return found!;
}

describe('Nuxt content draft integration', () => {
	beforeAll(async () => {
		tempRoot = await mkdtemp(join(tmpdir(), 'norrlander-drafts-'));
		results.development = await probe('development');
		results.production = await probe('production');
	}, 180_000);

	afterAll(async () => {
		if (tempRoot) await rm(resolve(tempRoot), { recursive: true, force: true });
	});

	it('previews whole-page drafts only in development at stable URLs', () => {
		for (const [collection, path] of [
			['blog', '/blog/draft'],
			['academic', '/portfolio/academic/draft'],
			['career', '/portfolio/career/draft'],
			['project', '/portfolio/project/draft'],
			['content', '/notes'],
		]) {
			expect(page('development', collection!, path!).is_draft).toBe(true);
			expect(results.production!.pages[collection!]!.some(item => item.path === path)).toBe(false);
		}
		expect(page('production', 'blog', '/blog/published').is_draft).toBe(false);
		expect(page('production', 'content', '/reference').is_draft).toBe(false);
	});

	it.each(['development', 'production'] as const)('uses only explicit review and gallery metadata in %s', (mode) => {
		const review = page(mode, 'movie', '/review/movie/draft');
		const gallery = page(mode, 'photography', '/photography/draft');
		expect(review).toMatchObject({
			title: 'Public movie',
			description: 'Public movie description',
			seo: { description: 'Public movie SEO' },
			kind: mode === 'development' ? 'review' : 'rating',
			is_draft: mode === 'development',
		});
		expect(gallery).toMatchObject({
			title: 'Public gallery',
			description: 'Public gallery description',
			seo: { description: 'Public gallery SEO' },
			images: [{ src: 'https://example.com/public.jpg' }],
			is_draft: mode === 'development',
		});
		for (const item of [review, gallery, page(mode, 'movie', '/review/movie/minimal'), page(mode, 'photography', '/photography/minimal')]) {
			expect(item.title).not.toContain('PRIVATE_HEADING');
			expect(item.description).not.toContain('PRIVATE_PARAGRAPH');
			expect(item.meta).not.toHaveProperty('excerpt');
			expect(JSON.stringify(item.sitemap)).not.toContain('/private-body.png');
		}
		expect(page(mode, 'movie', '/review/movie/minimal').description).toBe('');
		expect(page(mode, 'photography', '/photography/minimal').description).toBe('');
		expect(gallery.sitemap?.loc).toBe('/photography/draft');
		expect(page(mode, 'photography', '/photography/custom').sitemap).toMatchObject({
			loc: '/custom-gallery',
			images: [{ loc: '/public-custom.jpg' }],
		});
	});

	it('keeps preview text in development but removes it from production and search', () => {
		for (const collection of ['movie', 'photography']) {
			expect(JSON.stringify(results.development!.search[collection])).toContain('PRIVATE_PARAGRAPH');
			expect(JSON.stringify(results.production!.pages[collection])).not.toContain('PRIVATE_');
			expect(JSON.stringify(results.production!.search[collection])).not.toContain('PRIVATE_');
		}
		expect(page('development', 'show', '/review/show/empty')).toMatchObject({ kind: 'rating', is_draft: false });
		expect(page('development', 'photography', '/photography/empty').is_draft).toBe(false);
		expect(page('production', 'movie', '/review/movie/draft').sitemap).toBeNull();
	});

	it.each(['development', 'production'] as const)('keeps normal published parsing unchanged in %s', (mode) => {
		expect(page(mode, 'show', '/review/show/published')).toMatchObject({
			title: 'Public show title',
			description: 'Public show description.',
			kind: 'review',
			is_draft: false,
		});
		const gallery = page(mode, 'photography', '/photography/published');
		expect(gallery).toMatchObject({ title: 'Published gallery', description: 'Public gallery text.' });
		expect(JSON.stringify(gallery.sitemap)).toContain('/public-body.png');
	});
});
