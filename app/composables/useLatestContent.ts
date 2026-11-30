/**
 * Shared composables for querying latest content across collections.
 */
import type { ReviewKind } from '~~/shared/types/content';

export const useLatestBlog = (limit?: number) =>
	useAsyncData(`blog-latest-${limit ?? 'all'}`, () => {
		const query = queryCollection('blog')
			.select('title', 'description', 'path', 'date_published')
			.order('date_published', 'DESC');
		return (limit ? query.limit(limit) : query).all();
	});

export const useLatestPhotography = (limit?: number) =>
	useAsyncData(`photography-latest-${limit ?? 'all'}`, () => {
		const query = queryCollection('photography')
			.order('date_published', 'DESC');
		return (limit ? query.limit(limit) : query).all();
	});

export const useLatestProjects = (limit?: number) =>
	useAsyncData(`project-latest-${limit ?? 'all'}`, () => {
		const query = queryCollection('project')
			.select('title', 'description', 'path', 'link', 'image', 'date_published')
			.order('date_published', 'DESC');
		return (limit ? query.limit(limit) : query).all();
	});

export interface LatestReviewsOptions {
	collection?: 'movie' | 'show';
	kind?: ReviewKind;
}

export const useLatestReviews = (limit: number, { collection, kind }: LatestReviewsOptions = {}) =>
	useAsyncData(`review-latest-${limit}-${collection ?? 'all'}-${kind ?? 'any'}`, async () => {
		const movieQuery = (n: number) => {
			const query = queryCollection('movie')
				.select('id', 'title', 'path', 'rating', 'date_published', 'poster_path', 'backdrop_path', 'description', 'kind', 'is_draft')
				.order('date_published', 'DESC')
				.limit(n);
			return kind ? query.where('kind', '=', kind) : query;
		};

		const showQuery = (n: number) => {
			const query = queryCollection('show')
				.select('id', 'title', 'path', 'rating', 'date_published', 'poster_path', 'backdrop_path', 'season_number', 'description', 'kind', 'is_draft')
				.order('date_published', 'DESC')
				.limit(n);
			return kind ? query.where('kind', '=', kind) : query;
		};

		if (collection === 'movie') {
			return movieQuery(limit).all();
		}
		if (collection === 'show') {
			return showQuery(limit).all();
		}

		const [movies, shows] = await Promise.all([
			movieQuery(limit).all(),
			showQuery(limit).all(),
		]);

		return [...movies, ...shows]
			.sort((a, b) => new Date(b.date_published).getTime() - new Date(a.date_published).getTime())
			.slice(0, limit);
	});

export interface ContentCardProps {
	title: string;
	description?: string;
	to: string;
	icon?: string;
	kind?: string;
	date?: string | Date;
	count?: number;
	image?: string;
	imageAspect?: 'landscape' | 'poster';
}
