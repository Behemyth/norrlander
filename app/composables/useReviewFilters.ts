import type { ReviewKind } from '~~/shared/types/content';
import type { LocationQuery, LocationQueryRaw, RouteLocationRaw } from 'vue-router';
import { DEFAULT_REVIEW_LIST_TYPE, parseReviewListPath, parseReviewListType, reviewListPath, type ReviewCategory, type ReviewListType } from '../../shared/utils/reviewListRoutes';
import { personFilterValue } from '../utils/personFilters';
import { DEFAULT_PAGE_SIZE, getPageState } from './usePagination';

export { REVIEW_TYPES } from '../../shared/utils/reviewListRoutes';

export const RATING_MIN = 1;
export const RATING_MAX = 8;

export type RatingRange = [number, number];

export function isFullRatingRange(range: readonly number[]): boolean {
	return range[0] === RATING_MIN && range[1] === RATING_MAX;
}

/**
 * Structural type for a review row after `.select()` narrowing. Only the
 * scalar fields used by the filter UI — `genres`, `people` and `release_year`
 * are denormalized at build time in `modules/content.ts` so we never have to
 * ship the full `tmdbData` / `seasonTmdbData` objects to the client.
 */
export type FilterableReview = {
	id: string;
	title: string;
	path: string;
	rating: number;
	poster_path?: string | null;
	date_published: string | Date;
	season_number?: number | string;
	genres: string[];
	people: string[];
	release_year?: number;
	kind: ReviewKind;
	is_draft?: boolean;
};

export function scopeReviewsByType(items: FilterableReview[], type: ReviewListType): FilterableReview[] {
	if (type === 'all') return items;
	return items.filter(item => item.kind === type);
}

/**
 * Pre-indexed lookup structures built once per dataset so filtering doesn't
 * rebuild set/year lookups on every selection change.
 */
export type ReviewIndex = {
	genreSet: Map<string, Set<string>>; // id -> Set<genreName>
	personSet: Map<string, Set<string>>; // id -> Set<personName>
	yearById: Map<string, number | null>;
};

export type ReviewFilterSelections = {
	genres: readonly string[];
	years: readonly string[];
	people: readonly string[];
	ratingRange?: readonly [number, number];
};

export function buildReviewIndex(items: readonly FilterableReview[]): ReviewIndex {
	const genreSet = new Map<string, Set<string>>();
	const personSet = new Map<string, Set<string>>();
	const yearById = new Map<string, number | null>();
	for (const item of items) {
		genreSet.set(item.id, new Set(item.genres ?? []));
		personSet.set(item.id, new Set(item.people ?? []));
		yearById.set(item.id, item.release_year ?? null);
	}
	return { genreSet, personSet, yearById };
}

/**
 * Resolve the set of review ids matching the current selections. Matching is
 * additive (OR) within a facet and intersects (AND) across facets.
 */
export function filterReviewIds(
	items: readonly FilterableReview[],
	index: ReviewIndex,
	selections: ReviewFilterSelections,
): Set<string> {
	const ids = new Set<string>();
	const yearSet = new Set(selections.years);

	for (const item of items) {
		if (selections.genres.length > 0) {
			const itemGenres = index.genreSet.get(item.id);
			if (!itemGenres || !selections.genres.some(g => itemGenres.has(g))) continue;
		}

		if (selections.people.length > 0) {
			const itemPeople = index.personSet.get(item.id);
			if (!itemPeople || !selections.people.some(name => itemPeople.has(name))) continue;
		}

		if (yearSet.size > 0) {
			const year = index.yearById.get(item.id);
			if (!year || !yearSet.has(String(year))) continue;
		}

		if (selections.ratingRange) {
			const [min, max] = selections.ratingRange;
			if (item.rating < min || item.rating > max) continue;
		}

		ids.add(item.id);
	}

	return ids;
}

/**
 * Order reviews for display. Returns the input array untouched for the
 * default date sort so `v-for` node identity stays stable.
 */
export function sortReviews(
	items: FilterableReview[],
	sortBy: string,
	index: ReviewIndex,
): FilterableReview[] {
	if (sortBy === 'date') return items; // already ordered by query

	return [...items].sort((a, b) => {
		switch (sortBy) {
			case 'rating':
				return b.rating - a.rating;
			case 'title':
				return a.title.localeCompare(b.title);
			case 'year': {
				const ya = index.yearById.get(a.id) ?? 0;
				const yb = index.yearById.get(b.id) ?? 0;
				return yb - ya;
			}
			default:
				return 0;
		}
	});
}

/**
 * Normalize a route query value (string | string[] | undefined) to a clean
 * string array.
 */
export function queryValues(value: unknown): string[] {
	if (Array.isArray(value)) {
		return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
	}
	return typeof value === 'string' && value.length > 0 ? [value] : [];
}

function firstQueryValue(value: unknown): string {
	return queryValues(value)[0] ?? '';
}

function parseRatingRange(value: string): RatingRange {
	const parts = value.split('-');
	if (parts.length > 2 || parts.some(part => !/^\d+$/.test(part))) return [RATING_MIN, RATING_MAX];

	const min = Number(parts[0]);
	const max = parts[1] ? Number(parts[1]) : RATING_MAX;
	return min >= RATING_MIN && max <= RATING_MAX && min <= max
		? [min, max]
		: [RATING_MIN, RATING_MAX];
}

export function useReviewFilters(items: Ref<FilterableReview[] | null | undefined>, category: ReviewCategory) {
	const route = useRoute();
	const router = useRouter();
	const hydrated = ref(false);
	const list = computed(() => parseReviewListPath(route.path));
	const activeQuery = computed<LocationQuery>(() => hydrated.value ? route.query : {});
	const selectedType = computed(() => parseReviewListType(activeQuery.value.type));
	const requestedPage = computed(() => list.value?.page ?? 1);

	function toList(type: ReviewListType, page = 1): RouteLocationRaw {
		const query = { ...activeQuery.value, type: type === DEFAULT_REVIEW_LIST_TYPE ? undefined : type };
		return { path: reviewListPath(category, page), query, hash: hydrated.value ? route.hash : '' };
	}

	function toPage(page: number): RouteLocationRaw {
		return toList(selectedType.value, page);
	}

	function updateFilters(changes: LocationQueryRaw) {
		const current = parseReviewListPath(route.path);
		if (!current || current.category !== category) {
			throw new Error(`Cannot update review filters for ${route.path}`);
		}

		const query: LocationQueryRaw = { ...route.query };
		for (const [key, value] of Object.entries(changes)) {
			query[key] = Array.isArray(value) && value.length === 0 ? undefined : value;
		}

		const next = { path: reviewListPath(category), query, hash: route.hash };
		if (router.resolve(next).fullPath !== route.fullPath) void router.replace(next);
	}

	onMounted(() => {
		hydrated.value = true;
	});

	const typeCounts = computed(() => {
		const counts: Record<ReviewListType, number> = { review: 0, rating: 0, all: 0 };
		for (const item of items.value ?? []) {
			counts[item.kind]++;
			counts.all++;
		}
		return counts;
	});

	const scopedItems = computed(() => scopeReviewsByType(items.value ?? [], selectedType.value));

	// --- Pre-indexed filter structures ---

	const reviewIndex = computed(() => buildReviewIndex(scopedItems.value));

	// --- Filter options derived from data ---

	const availableGenres = computed(() => {
		const genres = new Set<string>();
		for (const item of scopedItems.value) {
			for (const name of item.genres ?? []) {
				genres.add(name);
			}
		}
		return [...genres].sort();
	});

	const availableYears = computed(() => {
		const years = new Set<string>();
		for (const item of scopedItems.value) {
			if (item.release_year) years.add(String(item.release_year));
		}
		return [...years].sort().reverse();
	});

	const availablePeople = computed(() => {
		const people = new Set<string>();
		for (const item of scopedItems.value) {
			for (const name of item.people ?? []) {
				people.add(name);
			}
		}
		return [...people].sort();
	});

	// Maps URL slugs (and exact names) back to display names so deep links
	// like `?person=ari-aster` select "Ari Aster".
	const personByFilterValue = computed(() => {
		const people = new Map<string, string>();
		for (const name of availablePeople.value) {
			people.set(personFilterValue(name), name);
			people.set(name, name);
		}
		return people;
	});

	// --- Filter state ---

	const selectedGenres = computed({
		get: () => queryValues(activeQuery.value.genre),
		set: (values: string[]) => updateFilters({ genre: values }),
	});
	const selectedYears = computed({
		get: () => queryValues(activeQuery.value.year),
		set: (values: string[]) => updateFilters({ year: values }),
	});
	const selectedPeople = computed({
		get: () => queryValues(activeQuery.value.person).map(value => personByFilterValue.value.get(value) ?? value),
		set: (values: string[]) => updateFilters({ person: values.map(personFilterValue) }),
	});
	const selectedRatingRange = computed({
		get: () => parseRatingRange(firstQueryValue(activeQuery.value.rating)),
		set: (value: RatingRange) => {
			const min = Math.min(...value);
			const max = Math.max(...value);
			const rating = isFullRatingRange([min, max])
				? undefined
				: max === RATING_MAX ? String(min) : `${min}-${max}`;
			updateFilters({ rating });
		},
	});
	const sortBy = computed({
		get: () => firstQueryValue(activeQuery.value.sort) || 'date',
		set: (value: string) => updateFilters({ sort: value === 'date' ? undefined : value }),
	});

	const hasActiveFilters = computed(() =>
		selectedType.value !== DEFAULT_REVIEW_LIST_TYPE
		|| selectedGenres.value.length > 0
		|| selectedYears.value.length > 0
		|| selectedPeople.value.length > 0
		|| !isFullRatingRange(selectedRatingRange.value),
	);

	function clearFilters() {
		updateFilters({ type: undefined, genre: undefined, year: undefined, person: undefined, rating: undefined, sort: undefined });
	}

	// --- Filtered + sorted items ---

	// Sorting and filtering stay separate so the grid can preserve sort order
	// while selecting only the matching ids for the current page.
	const sortedItems = computed(() => sortReviews(scopedItems.value, sortBy.value, reviewIndex.value));

	const hasRatingRange = computed(() => !isFullRatingRange(selectedRatingRange.value));
	const visibleIds = computed(() => filterReviewIds(scopedItems.value, reviewIndex.value, {
		genres: selectedGenres.value,
		years: selectedYears.value,
		people: selectedPeople.value,
		ratingRange: hasRatingRange.value ? selectedRatingRange.value : undefined,
	}));

	const visibleCount = computed(() => visibleIds.value.size);
	const filteredReviews = computed(() => sortedItems.value.filter(review => visibleIds.value.has(review.id)));
	const total = computed(() => filteredReviews.value.length);
	const pageState = computed(() => getPageState(total.value, requestedPage.value));
	const reviews = computed(() => filteredReviews.value.slice(
		pageState.value.offset,
		pageState.value.offset + DEFAULT_PAGE_SIZE,
	));

	watch([requestedPage, () => pageState.value.totalPages, hydrated], ([requested, lastPage, ready]) => {
		if (ready && requested > lastPage) void router.replace(toPage(lastPage));
	}, { immediate: true });

	return {
		selectedType,
		requestedPage,
		hydrated,
		toList,
		typeCounts,
		scopedItems,
		selectedGenres,
		selectedYears,
		selectedPeople,
		selectedRatingRange,
		sortBy,
		availableGenres,
		availableYears,
		availablePeople,
		hasActiveFilters,
		clearFilters,
		sortedItems,
		visibleIds,
		visibleCount,
		reviews,
		page: computed(() => pageState.value.page),
		total,
		totalPages: computed(() => pageState.value.totalPages),
		pageSize: DEFAULT_PAGE_SIZE,
		to: toPage,
	};
}
