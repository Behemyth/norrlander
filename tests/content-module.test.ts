import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fileURLToPath } from 'node:url';
import { $fetch } from 'ofetch';
import { peopleFromTmdb, personMentionsFromBody, unknownPersonMentions, resolvePhotographyImages, prepareDraftWriteup, resolveDraftContent } from '../modules/content';

// We test the TMDB module's core logic by simulating what the hook does
// Since the module has a skip guard for test environments, we test the logic directly

vi.mock('ofetch', () => ({
	$fetch: vi.fn(),
}));

const mockedFetch = vi.mocked($fetch);

interface ContentCtx {
	collection: { name: string };
	content: Record<string, any>;
}

/**
 * Extracted from modules/content.ts — the hook logic applied per collection
 */
async function processContent(ctx: ContentCtx, apiBase: string, apiSecret: string) {
	switch (ctx.collection.name) {
		case 'movie':
		{
			const tmdbData = await $fetch(`/movie/${ctx.content.TMDB_ID}`, {
				baseURL: apiBase,
				params: { language: 'en-US', append_to_response: 'credits' },
				headers: { Authorization: `Bearer ${apiSecret}` },
			});

			ctx.content.title = (tmdbData as any).title;
			ctx.content.tmdbData = tmdbData;
			break;
		}
		case 'show':
		{
			const [tmdbData, seasonTmdbData] = await Promise.all([
				$fetch(`/tv/${ctx.content.TMDB_ID}`, {
					baseURL: apiBase,
					params: { language: 'en-US', append_to_response: 'credits' },
					headers: { Authorization: `Bearer ${apiSecret}` },
				}),
				ctx.content.season_number !== undefined
					? $fetch(
							`/tv/${ctx.content.TMDB_ID}/season/${ctx.content.season_number}`,
							{
								baseURL: apiBase,
								params: { language: 'en-US' },
								headers: { Authorization: `Bearer ${apiSecret}` },
							},
						)
					: Promise.resolve(undefined),
			]);

			ctx.content.title = (tmdbData as any).name;
			ctx.content.tmdbData = tmdbData;

			if (seasonTmdbData) {
				ctx.content.seasonTmdbData = seasonTmdbData;
				ctx.content.title = `${(tmdbData as any).name}: Season ${ctx.content.season_number}`;
			}
			break;
		}
	}
}

const API_BASE = 'https://api.themoviedb.org/3';
const API_SECRET = 'test-token';

describe('photography image metadata', () => {
	const publicDir = fileURLToPath(new URL('../public/', import.meta.url));

	it('derives landscape and portrait dimensions without frontmatter metadata', async () => {
		const images = [
			{ src: '/images/iceland/river.png', alt: 'River Crossing' },
			{ src: '/images/iceland/canyon.png', alt: 'Canyon' },
		];

		expect(await resolvePhotographyImages(images, publicDir)).toEqual([
			{ ...images[0], width: 5600, height: 4000 },
			{ ...images[1], width: 2000, height: 2800 },
		]);
		expect(images[0]).not.toHaveProperty('width');
	});

	it('leaves remote images unchanged', async () => {
		const image = { src: 'https://example.com/photo.png', alt: 'Remote' };

		expect(await resolvePhotographyImages([image], publicDir)).toEqual([image]);
	});
});

describe('held-back write-ups', () => {
	const writeup = () => ({ type: 'minimark', value: [['p', {}, 'A write-up.']], toc: { links: [] } });
	const empty = () => ({ type: 'minimark', value: [], toc: { links: [] } });
	const source = '---\ntitle: Public title\ndescription: Public description\n---\n\n# Private heading\n\nPrivate text.';
	const resolve = (content: Record<string, unknown>, filePath: string, collection = 'movie', raw = source) =>
		resolveDraftContent(content, { collection, filePath, source: raw });

	it('removes production write-ups before parsing without changing shared parser options', () => {
		const parserOptions = { markdown: { contentHeading: true, compress: true } };
		const draft = { file: { path: 'review/movie/_film.md', body: source }, collection: { name: 'movie' }, parserOptions };
		const published = { file: { path: 'review/movie/film.md', body: source }, collection: { name: 'movie' }, parserOptions };

		prepareDraftWriteup(draft, true);
		prepareDraftWriteup(published, true);

		expect(draft.file.body).toBe('---\ntitle: Public title\ndescription: Public description\n---');
		expect(draft.parserOptions.markdown.contentHeading).toBe(false);
		expect(published.file.body).toBe(source);
		expect(parserOptions.markdown.contentHeading).toBe(true);
	});

	it('classifies empty bodies as ratings and bodies with text as reviews', () => {
		expect(resolve({ body: empty() }, 'review/movie/heartland.md')).toMatchObject({
			kind: 'rating',
			is_draft: false,
			robots: false,
			sitemap: null,
		});
		const content = resolve({ body: writeup(), description: 'A write-up.' }, 'review/movie/heartland.md');
		expect(content).toMatchObject({ kind: 'review', is_draft: false, description: 'A write-up.' });
		expect(content).not.toHaveProperty('robots');
	});

	it('allows review slugs that previously overlapped with list routes', () => {
		expect(resolve({ path: '/review/movie/all', body: writeup() }, 'review/movie/all.md').kind)
			.toBe('review');
		expect(resolve({ path: '/review/movie/reviews', body: empty() }, 'review/movie/reviews.md').kind)
			.toBe('rating');
		expect(resolve({ path: '/review/show/ratings', body: writeup() }, 'review/show/ratings.md', 'show').kind)
			.toBe('review');
		expect(resolve({ path: '/review/show/ratings-history', body: writeup() }, 'review/show/ratings-history.md', 'show').kind)
			.toBe('review');
	});

	it('preserves explicit public metadata for an underscored rating at the unprefixed path', () => {
		const raw = '---\ntitle: Review title\ndescription: Public description\nexcerpt: Public excerpt\nseo:\n  description: Public SEO description\n---';
		const content = resolve({
			path: '/review/movie/_heartland',
			body: empty(),
			description: 'Public description',
			seo: { title: 'Review title', description: 'Public SEO description' },
			meta: { excerpt: 'Public excerpt' },
		}, 'review/movie/_heartland.md', 'movie', raw);
		expect(content).toMatchObject({
			path: '/review/movie/heartland',
			kind: 'rating',
			is_draft: false,
			description: 'Public description',
			seo: { title: 'Review title', description: 'Public SEO description' },
			meta: { excerpt: 'Public excerpt' },
			body: empty(),
			robots: false,
		});
	});

	it('marks photography previews and removes metadata derived from their bodies', () => {
		const content = resolve({
			path: '/photography/_iceland',
			body: writeup(),
			meta: { excerpt: 'Private excerpt' },
			sitemap: { loc: '/photography/_iceland', images: [{ loc: '/private.jpg' }] },
		}, 'photography/_iceland.md', 'photography');
		expect(content).toMatchObject({
			path: '/photography/iceland',
			description: '',
			is_draft: true,
			meta: {},
			sitemap: { loc: '/photography/iceland' },
		});
		expect(content.meta).not.toHaveProperty('excerpt');
		expect(content.sitemap).not.toHaveProperty('images');
	});

	it('marks whole-page drafts, including generic pages, at their unprefixed paths', () => {
		expect(resolve({ path: '/_about', body: empty() }, '_about.md', 'content'))
			.toMatchObject({ path: '/about', is_draft: true });
		expect(resolve({ path: '/photography/_empty', body: empty() }, 'photography/_empty.md', 'photography'))
			.toMatchObject({ path: '/photography/empty', is_draft: false });
	});
});

describe('TMDB content module', () => {
	beforeEach(() => {
		vi.resetAllMocks();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	describe('skip guard', () => {
		it('module checks for test environment', () => {
			// The module itself checks NODE_ENV and VITEST env vars
			// In test env both are set, so the hook is never registered
			expect(process.env.NODE_ENV).toBe('test');
		});
	});

	describe('movie processing', () => {
		it('fetches movie data and sets title + tmdbData', async () => {
			const movieData = {
				id: 603,
				title: 'The Matrix',
				genres: [{ id: 28, name: 'Action' }],
				poster_path: '/poster.jpg',
				backdrop_path: '/backdrop.jpg',
				runtime: 136,
				release_date: '1999-03-31',
			};

			mockedFetch.mockResolvedValueOnce(movieData);

			const ctx: ContentCtx = {
				collection: { name: 'movie' },
				content: { TMDB_ID: 603 },
			};

			await processContent(ctx, API_BASE, API_SECRET);

			expect(mockedFetch).toHaveBeenCalledWith('/movie/603', {
				baseURL: API_BASE,
				params: { language: 'en-US', append_to_response: 'credits' },
				headers: { Authorization: `Bearer ${API_SECRET}` },
			});
			expect(ctx.content.title).toBe('The Matrix');
			expect(ctx.content.tmdbData).toBe(movieData);
		});
	});

	describe('people extraction', () => {
		it('dedupes movie cast and crew names in display order', () => {
			expect(peopleFromTmdb({
				id: 1,
				title: 'Test Movie',
				genres: [],
				poster_path: '',
				backdrop_path: '',
				credits: {
					cast: [
						{ id: 10, name: 'Joaquin Phoenix', character: 'Beau', order: 0 },
						{ id: 11, name: 'Patti LuPone', character: 'Mona', order: 1 },
					],
					crew: [
						{ id: 12, name: 'Ari Aster', job: 'Director', department: 'Directing' },
						{ id: 12, name: 'Ari Aster', job: 'Writer', department: 'Writing' },
					],
				},
			})).toEqual(['Joaquin Phoenix', 'Patti LuPone', 'Ari Aster']);
		});

		it('includes show creators after cast and crew', () => {
			expect(peopleFromTmdb({
				id: 1,
				name: 'Test Show',
				genres: [],
				poster_path: '',
				backdrop_path: '',
				credits: {
					cast: [{ id: 10, name: 'Lead Actor', character: 'Lead', order: 0 }],
					crew: [{ id: 11, name: 'Episode Director', job: 'Director', department: 'Directing' }],
				},
				created_by: [{ id: 12, name: 'Series Creator', profile_path: null }],
			})).toEqual(['Lead Actor', 'Episode Director', 'Series Creator']);
		});
	});

	describe('person mention validation', () => {
		it('extracts MDC person mentions from parsed bodies', () => {
			const body = {
				type: 'root',
				children: [
					{
						type: 'paragraph',
						children: [
							// Label syntax — `:person[Ari]{name="Ari Aster"}` — keeps the
							// canonical name in attributes while children carry the label.
							{ type: 'textComponent', name: 'person', attributes: { name: 'Ari Aster' }, children: [{ type: 'text', value: 'Ari' }] },
							{ type: 'textComponent', name: 'person', props: { name: 'Joaquin Phoenix' } },
						],
					},
				],
			};

			expect(personMentionsFromBody(body)).toEqual(['Ari Aster', 'Joaquin Phoenix']);
		});

		it('reports mentions that are not in the known people list', () => {
			const body = {
				type: 'root',
				children: [
					{ type: 'textComponent', name: 'person', attributes: { name: 'Ari Aster' } },
					{ type: 'textComponent', name: 'person', attributes: { name: 'Typo Aster' } },
				],
			};

			expect(unknownPersonMentions(body, ['Ari Aster'])).toEqual(['Typo Aster']);
		});
	});

	describe('show processing', () => {
		it('fetches show data without season', async () => {
			const showData = {
				id: 1396,
				name: 'Breaking Bad',
				genres: [{ id: 18, name: 'Drama' }],
				poster_path: '/poster.jpg',
				backdrop_path: '/backdrop.jpg',
			};

			mockedFetch.mockResolvedValueOnce(showData);

			const ctx: ContentCtx = {
				collection: { name: 'show' },
				content: { TMDB_ID: 1396 },
			};

			await processContent(ctx, API_BASE, API_SECRET);

			expect(mockedFetch).toHaveBeenCalledTimes(1);
			expect(ctx.content.title).toBe('Breaking Bad');
			expect(ctx.content.tmdbData).toBe(showData);
			expect(ctx.content.seasonTmdbData).toBeUndefined();
		});

		it('fetches show + season data for seasonal reviews', async () => {
			const showData = {
				id: 1396,
				name: 'Breaking Bad',
				genres: [{ id: 18, name: 'Drama' }],
				poster_path: '/poster.jpg',
				backdrop_path: '/backdrop.jpg',
			};

			const seasonData = {
				id: 3572,
				name: 'Season 1',
				poster_path: '/season-poster.jpg',
				air_date: '2008-01-20',
				season_number: 1,
				episode_count: 7,
			};

			mockedFetch
				.mockResolvedValueOnce(showData)
				.mockResolvedValueOnce(seasonData);

			const ctx: ContentCtx = {
				collection: { name: 'show' },
				content: { TMDB_ID: 1396, season_number: 1 },
			};

			await processContent(ctx, API_BASE, API_SECRET);

			expect(mockedFetch).toHaveBeenCalledTimes(2);
			expect(mockedFetch).toHaveBeenCalledWith('/tv/1396/season/1', expect.objectContaining({
				baseURL: API_BASE,
				params: { language: 'en-US' },
			}));
			expect(ctx.content.title).toBe('Breaking Bad: Season 1');
			expect(ctx.content.tmdbData).toBe(showData);
			expect(ctx.content.seasonTmdbData).toBe(seasonData);
		});

		it('sets correct title format for seasonal reviews', async () => {
			const showData = { id: 100, name: 'Test Show', genres: [], poster_path: '', backdrop_path: '' };
			const seasonData = { id: 200, name: 'Season 3', poster_path: null, air_date: null, season_number: 3, episode_count: 10 };

			mockedFetch
				.mockResolvedValueOnce(showData)
				.mockResolvedValueOnce(seasonData);

			const ctx: ContentCtx = {
				collection: { name: 'show' },
				content: { TMDB_ID: 100, season_number: 3 },
			};

			await processContent(ctx, API_BASE, API_SECRET);

			expect(ctx.content.title).toBe('Test Show: Season 3');
		});
	});

	describe('unknown collection', () => {
		it('does not modify content for unknown collections', async () => {
			const ctx: ContentCtx = {
				collection: { name: 'blog' },
				content: { title: 'Original Title' },
			};

			await processContent(ctx, API_BASE, API_SECRET);

			expect(mockedFetch).not.toHaveBeenCalled();
			expect(ctx.content.title).toBe('Original Title');
		});
	});
});
