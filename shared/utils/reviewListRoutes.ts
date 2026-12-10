import type { ReviewKind } from '../types/content';

export type ReviewListType = ReviewKind | 'all';
export type ReviewCategory = 'movie' | 'show';

export const DEFAULT_REVIEW_LIST_TYPE: ReviewListType = 'all';
export const REVIEW_TYPES: readonly ReviewListType[] = ['all', 'review', 'rating'];

const REVIEW_LIST_PATH_PATTERN = new RegExp(
	'^/review/(movie|show)(?:/page/([1-9]\\d*))?/?$',
);

export interface ReviewListRoute {
	category: ReviewCategory;
	page: number;
}

export function parseReviewListPath(path: string): ReviewListRoute | undefined {
	const match = REVIEW_LIST_PATH_PATTERN.exec(path);
	if (!match) return undefined;

	const category = match[1];
	if (category !== 'movie' && category !== 'show') return undefined;
	const page = match[2] ? Number(match[2]) : 1;
	if (!Number.isSafeInteger(page)) return undefined;

	return {
		category,
		page,
	};
}

export function parseReviewListType(value: unknown): ReviewListType {
	const type = Array.isArray(value) ? value[0] : value;
	return type === 'review' || type === 'rating' ? type : DEFAULT_REVIEW_LIST_TYPE;
}

export function reviewCategoryPath(category: ReviewCategory): string {
	return `/review/${category}`;
}

export function reviewListPath(category: ReviewCategory, page = 1): string {
	if (!Number.isSafeInteger(page) || page < 1) {
		throw new Error(`Invalid review list page: ${page}`);
	}

	return `${reviewCategoryPath(category)}${page > 1 ? `/page/${page}` : ''}`;
}
