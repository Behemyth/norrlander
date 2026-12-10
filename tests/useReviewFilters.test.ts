import { describe, it, expect, vi } from 'vitest';
import { computed, effectScope, nextTick, ref, watch } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import type { FilterableReview } from '../app/composables/useReviewFilters';
import { buildReviewIndex, filterReviewIds, sortReviews, queryValues, scopeReviewsByType, useReviewFilters } from '../app/composables/useReviewFilters';
import { parseReviewListPath, parseReviewListType, reviewListPath } from '../shared/utils/reviewListRoutes';

// Test the pure filter-engine functions which don't need Nuxt context

function makeReview(overrides: Partial<FilterableReview> & { id: string }): FilterableReview {
	return {
		title: overrides.id,
		path: `/review/movie/${overrides.id}`,
		rating: 6,
		date_published: '2024-01-01',
		genres: [],
		people: [],
		kind: 'review',
		...overrides,
	};
}

const reviews: FilterableReview[] = [
	makeReview({ id: 'beau', title: 'Beau Is Afraid', rating: 8, genres: ['Horror', 'Comedy'], people: ['Ari Aster', 'Joaquin Phoenix'], release_year: 2023 }),
	makeReview({ id: 'hereditary', title: 'Hereditary', rating: 7, genres: ['Horror'], people: ['Ari Aster', 'Toni Collette'], release_year: 2018 }),
	makeReview({ id: 'her', title: 'Her', rating: 6, genres: ['Romance', 'Science Fiction'], people: ['Spike Jonze', 'Joaquin Phoenix'], release_year: 2013 }),
];

const index = buildReviewIndex(reviews);

function visibleIds(selections: Partial<Parameters<typeof filterReviewIds>[2]>) {
	return filterReviewIds(reviews, index, {
		genres: [],
		years: [],
		people: [],
		...selections,
	});
}

describe('filterReviewIds', () => {
	it('matches everything with no selections', () => {
		expect(visibleIds({})).toEqual(new Set(['beau', 'hereditary', 'her']));
	});

	it('is additive (OR) within the person facet', () => {
		expect(visibleIds({ people: ['Ari Aster', 'Spike Jonze'] }))
			.toEqual(new Set(['beau', 'hereditary', 'her']));
	});

	it('intersects (AND) across facets', () => {
		expect(visibleIds({ people: ['Joaquin Phoenix'], genres: ['Horror'] }))
			.toEqual(new Set(['beau']));
	});

	it('filters by year and minimum rating', () => {
		expect(visibleIds({ years: ['2018', '2013'] })).toEqual(new Set(['hereditary', 'her']));
		expect(visibleIds({ ratingRange: [7, 8] })).toEqual(new Set(['beau', 'hereditary']));
	});

	it('returns an empty set for an unknown person', () => {
		expect(visibleIds({ people: ['Typo Aster'] })).toEqual(new Set());
	});
});

describe('sortReviews', () => {
	it('returns the same array instance for the default date sort', () => {
		expect(sortReviews(reviews, 'date', index)).toBe(reviews);
	});

	it('sorts by rating, title and release year without mutating input', () => {
		expect(sortReviews(reviews, 'rating', index).map(r => r.id)).toEqual(['beau', 'hereditary', 'her']);
		expect(sortReviews(reviews, 'title', index).map(r => r.id)).toEqual(['beau', 'her', 'hereditary']);
		expect(sortReviews(reviews, 'year', index).map(r => r.id)).toEqual(['beau', 'hereditary', 'her']);
		expect(reviews.map(r => r.id)).toEqual(['beau', 'hereditary', 'her']);
	});
});

describe('review type tabs', () => {
	const mixed = [
		makeReview({ id: 'beau', kind: 'review' }),
		makeReview({ id: 'heartland', kind: 'rating' }),
	];

	it('scopes items to the selected kind, or keeps all', () => {
		expect(scopeReviewsByType(mixed, 'review').map(r => r.id)).toEqual(['beau']);
		expect(scopeReviewsByType(mixed, 'rating').map(r => r.id)).toEqual(['heartland']);
		expect(scopeReviewsByType(mixed, 'all')).toBe(mixed);
	});
});

describe('queryValues', () => {
	it('normalizes scalar, array and missing query values', () => {
		expect(queryValues('ari-aster')).toEqual(['ari-aster']);
		expect(queryValues(['a', 'b'])).toEqual(['a', 'b']);
		expect(queryValues(undefined)).toEqual([]);
		expect(queryValues(['a', '', null])).toEqual(['a']);
	});
});

describe('review list URLs', () => {
	it('keeps type in the query and maps category pages', () => {
		expect(reviewListPath('movie', 2)).toBe('/review/movie/page/2');
		expect(reviewListPath('show')).toBe('/review/show');
		expect(parseReviewListPath('/review/show/page/2')).toEqual({ category: 'show', page: 2 });
		expect(parseReviewListType('rating')).toBe('rating');
		expect(parseReviewListType('review')).toBe('review');
		expect(parseReviewListType(['invalid', 'rating'])).toBe('all');
		for (const path of ['/review/movie/unknown/page/2', '/review/movie/ratings/page/2', '/review/movie/page/0']) {
			expect(parseReviewListPath(path)).toBeUndefined();
		}
	});

	it('keeps filters and pages in sync across hydration, changes, and browser history', async () => {
		const router = createRouter({
			history: createMemoryHistory(),
			routes: [{ path: '/:pathMatch(.*)*', component: {} }],
		});
		await router.push({
			path: reviewListPath('movie', 2),
			query: { type: 'review', person: 'ada-example', sort: 'title', extra: 'keep' },
			hash: '#results',
		});
		const route = new Proxy({}, { get: (_, key) => Reflect.get(router.currentRoute.value, key) });
		let mount: () => void = () => {
			throw new Error('Review filters did not register a mount callback');
		};
		vi.stubGlobal('computed', computed);
		vi.stubGlobal('ref', ref);
		vi.stubGlobal('watch', watch);
		vi.stubGlobal('onMounted', (callback: () => void) => {
			mount = callback;
		});
		vi.stubGlobal('useRoute', () => route);
		vi.stubGlobal('useRouter', () => router);
		const scope = effectScope();

		try {
			const reviews = [
				...Array.from({ length: 31 }, (_, index) =>
					makeReview({ id: `review-${index}`, genres: ['Drama'], people: ['Ada Example'] })),
				...Array.from({ length: 31 }, (_, index) =>
					makeReview({ id: `rating-${index}`, kind: 'rating', genres: ['Drama'], people: ['Ada Example'] })),
			];
			const filters = scope.run(() => useReviewFilters(ref(reviews), 'movie'));
			if (!filters) throw new Error('Review filter scope did not start');
			expect(filters.selectedType.value).toBe('all');
			expect(filters.selectedPeople.value).toEqual([]);
			mount();
			await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/review/movie/page/2'));
			expect(filters.selectedType.value).toBe('review');
			expect(filters.selectedPeople.value).toEqual(['Ada Example']);

			filters.selectedGenres.value = ['Drama'];
			await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/review/movie'));
			expect(router.currentRoute.value.query).toMatchObject({ type: 'review', genre: ['Drama'], person: 'ada-example', sort: 'title', extra: 'keep' });
			expect(router.currentRoute.value.hash).toBe('#results');

			await router.push({
				path: '/review/movie/page/2',
				query: { ...router.currentRoute.value.query, type: 'rating' },
				hash: '#results',
			});
			expect(filters.selectedType.value).toBe('rating');
			expect(filters.requestedPage.value).toBe(2);
			router.back();
			await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/review/movie'));
			expect(filters.selectedType.value).toBe('review');
			expect(filters.selectedGenres.value).toEqual(['Drama']);
			router.forward();
			await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/review/movie/page/2'));
			await nextTick();
			expect(filters.requestedPage.value).toBe(2);
			expect(filters.selectedType.value).toBe('rating');

			await router.push({ path: '/review/movie/page/99', query: { person: 'ada-example' }, hash: '#results' });
			await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/review/movie/page/3'));
			expect(router.currentRoute.value.query).toEqual({ person: 'ada-example' });
			expect(router.currentRoute.value.hash).toBe('#results');

			await router.push({ path: '/review/movie', query: { type: 'rating', person: 'ada-example', extra: 'keep' } });
			expect(filters.hasActiveFilters.value).toBe(true);
			filters.clearFilters();
			await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/review/movie'));
			await vi.waitFor(() => expect(router.currentRoute.value.query).toEqual({ extra: 'keep' }));
		}
		finally {
			scope.stop();
			vi.unstubAllGlobals();
		}
	});
});
