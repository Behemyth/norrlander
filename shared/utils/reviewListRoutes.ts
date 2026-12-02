import type { ReviewKind } from '../types/content';

const REVIEW_LIST_SEGMENTS = {
	review: '',
	rating: 'ratings',
	all: 'all',
} as const satisfies Record<ReviewKind | 'all', string>;

export type ReviewListType = keyof typeof REVIEW_LIST_SEGMENTS;
export type ReviewCategory = 'movie' | 'show';

export const REVIEW_TYPES: readonly ReviewListType[] = Object.keys(REVIEW_LIST_SEGMENTS) as ReviewListType[];
export const RESERVED_REVIEW_SLUGS = Object.values(REVIEW_LIST_SEGMENTS)
	.filter((segment): segment is Exclude<typeof segment, ''> => segment !== '');

const REVIEW_TYPE_BY_SEGMENT: Record<string, ReviewListType> = {
	[REVIEW_LIST_SEGMENTS.rating]: 'rating',
	[REVIEW_LIST_SEGMENTS.all]: 'all',
};
const VIEW_SEGMENTS_PATTERN = RESERVED_REVIEW_SLUGS.join('|');
const REVIEW_LIST_PATH_PATTERN = new RegExp(
	`^/review/(movie|show)(?:/(${VIEW_SEGMENTS_PATTERN}))?(?:/page/([1-9]\\d*))?/?$`,
);

export interface ReviewListRoute {
	category: ReviewCategory;
	type: ReviewListType;
	page: number;
}

export function parseReviewListPath(path: string): ReviewListRoute | undefined {
	const match = REVIEW_LIST_PATH_PATTERN.exec(path);
	if (!match) return undefined;

	const category = match[1];
	if (category !== 'movie' && category !== 'show') return undefined;
	const page = match[3] ? Number(match[3]) : 1;
	if (!Number.isSafeInteger(page)) return undefined;
	const type = match[2] ? REVIEW_TYPE_BY_SEGMENT[match[2]] : 'review';
	if (!type) return undefined;

	return {
		category,
		type,
		page,
	};
}

export function reviewListPath(category: ReviewCategory, type: ReviewListType, page = 1): string {
	if (!Number.isSafeInteger(page) || page < 1) {
		throw new Error(`Invalid review list page: ${page}`);
	}

	const segment = REVIEW_LIST_SEGMENTS[type];
	const view = segment ? `/${segment}` : '';
	return `/review/${category}${view}${page > 1 ? `/page/${page}` : ''}`;
}

export function isReservedReviewSlug(path: string): boolean {
	const slug = path.split('/').pop()?.toLowerCase();
	return RESERVED_REVIEW_SLUGS.some(reserved => reserved === slug);
}
