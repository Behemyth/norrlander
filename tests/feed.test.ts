import type { H3Event } from 'h3';
import { afterEach, describe, it, expect, vi } from 'vitest';
import {
	createFeed,
	addFeedItem,
	getFeedResponse,
	parseFeedFormat,
	getDefaultAuthor,
	getItemImage,
	getItemTags,
	type FeedConfig,
	type FeedItemData,
} from '../server/utils/feed';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.doUnmock('@nuxt/content/server');
	vi.resetModules();
});

const TEST_SITE_URL = 'https://example.com';
const TEST_AUTHOR = getDefaultAuthor(TEST_SITE_URL);
const TEST_CONFIG: FeedConfig = {
	title: 'Test Blog',
	description: 'A test blog feed',
	feedPath: '/feed/blog',
	homePath: '/blog',
};

function createTestFeed(config = TEST_CONFIG) {
	return createFeed(config, TEST_SITE_URL, TEST_AUTHOR);
}

function createTestItem(overrides: Partial<FeedItemData> = {}): FeedItemData {
	return {
		id: 'post-1',
		path: '/blog/my-post',
		title: 'My First Post',
		description: 'This is my first blog post',
		date_published: new Date('2024-01-15'),
		date_modified: new Date('2024-01-16'),
		...overrides,
	};
}

describe('feed utilities', () => {
	describe('parseFeedFormat', () => {
		it.each([
			['feed.json', 'json'],
			['feed.xml', 'xml'],
			['feed.atom', 'atom'],
		])('parses %s as %s', (input, format) => {
			expect(parseFeedFormat(input)).toEqual({ format });
		});

		it('serves only published feed entries in JSON, RSS, and Atom', async () => {
			const entry = (path: string, title: string, extra: Record<string, unknown> = {}) => ({
				id: path,
				path,
				title,
				description: `Public description for ${title}`,
				date_published: '2024-01-15',
				date_modified: '2024-01-16',
				...extra,
			});
			const collections: Record<string, Record<string, unknown>[]> = {
				blog: [
					entry('/blog/published', 'Published blog', { is_draft: false }),
					entry('/blog/draft', 'Private blog draft', { is_draft: true }),
				],
				movie: [
					entry('/review/movie/published', 'Published movie review', { kind: 'review', is_draft: false }),
					entry('/review/movie/draft', 'Private movie draft', { kind: 'review', is_draft: true }),
					entry('/review/movie/rating', 'Movie rating', { kind: 'rating', is_draft: false }),
				],
				show: [
					entry('/review/show/published', 'Published show review', { kind: 'review', is_draft: false }),
					entry('/review/show/draft', 'Private show draft', { kind: 'review', is_draft: true }),
					entry('/review/show/rating', 'Show rating', { kind: 'rating', is_draft: false }),
				],
				photography: [
					entry('/photography/gallery', 'Published gallery', {
						is_draft: true,
						body: 'Private gallery write-up',
						images: [{ src: '/public.jpg' }],
					}),
				],
			};
			vi.doMock('@nuxt/content/server', () => ({
				queryCollection: (_event: H3Event, collection: string) => {
					let rows = collections[collection]!;
					const query = {
						where(field: string, _operator: string, value: unknown) {
							rows = rows.filter(row => row[field] === value);
							return query;
						},
						order: () => query,
						all: () => Promise.resolve(rows),
					};
					return query;
				},
			}));

			let slug = '';
			vi.stubGlobal('defineCachedEventHandler', (handler: unknown) => handler);
			vi.stubGlobal('getRouterParam', () => slug);
			vi.stubGlobal('getSiteConfig', () => ({ url: TEST_SITE_URL }));
			vi.stubGlobal('setResponseHeader', () => {});
			vi.stubGlobal('parseFeedFormat', parseFeedFormat);
			vi.stubGlobal('getDefaultAuthor', getDefaultAuthor);
			vi.stubGlobal('createFeed', createFeed);
			vi.stubGlobal('getItemImage', getItemImage);
			vi.stubGlobal('getItemTags', getItemTags);
			vi.stubGlobal('addFeedItem', addFeedItem);
			vi.stubGlobal('getFeedResponse', getFeedResponse);

			const handler = (await import('../server/routes/feed/[...slug]')).default;
			const event = {} as H3Event;
			for (const format of ['json', 'xml', 'atom']) {
				for (const [key, visible, hidden] of [
					['blog', 'Published blog', 'Private blog draft'],
					['review/movie', 'Published movie review', 'Private movie draft'],
					['review/show', 'Published show review', 'Private show draft'],
					['photography', 'Published gallery', 'Private gallery write-up'],
				]) {
					slug = `${key}.${format}`;
					const output = await handler(event);
					expect(output).toContain(visible);
					expect(output).not.toContain(hidden);
					if (key.startsWith('review/')) expect(output).not.toContain('rating');
					if (key === 'photography') {
						expect(output).toContain('Public description for Published gallery');
						expect(output).toContain('https://example.com/public.jpg');
					}
				}
			}
		});

		it('returns null for invalid formats', () => {
			expect(parseFeedFormat('feed.txt')).toBeNull();
			expect(parseFeedFormat('feed')).toBeNull();
			expect(parseFeedFormat('')).toBeNull();
		});
	});

	describe('getDefaultAuthor', () => {
		it('returns author with correct URLs', () => {
			expect(TEST_AUTHOR).toMatchObject({
				name: 'Asher Norland',
				link: 'https://example.com/contact',
				avatar: 'https://example.com/images/asher-face.jpg',
			});
		});
	});

	describe('createFeed', () => {
		it('creates a feed with correct metadata', () => {
			const json = JSON.parse(createTestFeed().json1());

			expect(json.title).toBe('Test Blog');
			expect(json.description).toBe('A test blog feed');
			expect(json.home_page_url).toBe('https://example.com/blog');
			expect(json.feed_url).toBe('https://example.com/feed/blog.json');
			expect(json.author.name).toBe('Asher Norland');
		});
	});

	describe('addFeedItem', () => {
		it('adds an item with tags and image', () => {
			const feed = createTestFeed();
			addFeedItem(feed, createTestItem({
				tags: ['javascript', 'testing'],
				image: 'https://example.com/images/photo.jpg',
			}), TEST_SITE_URL, TEST_AUTHOR);

			const json = JSON.parse(feed.json1());
			expect(json.items).toHaveLength(1);
			expect(json.items[0].url).toBe('https://example.com/blog/my-post');
			expect(json.items[0].tags).toEqual(['javascript', 'testing']);
			expect(json.items[0].image).toBe('https://example.com/images/photo.jpg');
		});

		it('handles items without optional fields', () => {
			const feed = createTestFeed();
			addFeedItem(feed, createTestItem(), TEST_SITE_URL, TEST_AUTHOR);

			const json = JSON.parse(feed.json1());
			expect(json.items).toHaveLength(1);
			expect(json.items[0].title).toBe('My First Post');
		});
	});

	describe('getFeedResponse', () => {
		it.each([
			['json', 'application/feed+json', '"version"'],
			['xml', 'application/rss+xml', '<rss'],
			['atom', 'application/atom+xml', '<feed'],
		] as const)('returns %s feed with correct content type', (format, contentType, marker) => {
			const response = getFeedResponse(createTestFeed(), format);
			expect(response.contentType).toBe(contentType);
			expect(response.content).toContain(marker);
		});
	});

	describe('getItemImage', () => {
		it('returns TMDB poster URL for review items', () => {
			expect(getItemImage({ poster_path: 'tmdb/abc.jpg' }))
				.toBe('https://image.tmdb.org/t/p/w500/abc.jpg');
		});

		it('resolves relative image path to absolute URL with siteUrl', () => {
			const page = { images: [{ src: '/images/mold/Mold.png' }] };
			expect(getItemImage(page)).toBe('/images/mold/Mold.png');
			expect(getItemImage(page, TEST_SITE_URL)).toBe('https://example.com/images/mold/Mold.png');
		});

		it('returns undefined when no image data exists', () => {
			expect(getItemImage({})).toBeUndefined();
		});
	});

	describe('photography feed RSS/Atom with resolved images', () => {
		it('generates valid RSS/Atom without throwing on image URLs', () => {
			const feed = createTestFeed({
				title: 'Photography',
				description: 'Photography feed',
				feedPath: '/feed/photography',
				homePath: '/photography',
			});

			addFeedItem(feed, createTestItem({
				id: 'photo-1',
				path: '/photography/mold-i',
				title: 'Mold I',
				image: getItemImage({ images: [{ src: '/images/mold/Mold.png' }] }, TEST_SITE_URL),
			}), TEST_SITE_URL, TEST_AUTHOR);

			expect(() => getFeedResponse(feed, 'xml')).not.toThrow();
			expect(() => getFeedResponse(feed, 'atom')).not.toThrow();
			expect(getFeedResponse(feed, 'xml').content).toContain('https://example.com/images/mold/Mold.png');
		});
	});
});
