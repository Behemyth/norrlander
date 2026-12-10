/**
 * Shared composables for querying latest content across collections.
 */
import type { ReviewKind } from '~~/shared/types/content';
import { queryPublishedContent } from '../utils/contentQuery';
import { filterContentQuery } from '../../shared/utils/contentQueries';

// `published` skips drafts that dev builds include.
export const useLatestBlog = (limit?: number, { published = false } = {}) =>
	useAsyncData(`blog-latest-${limit ?? 'all'}-${published}`, () => {
		const base = (published ? queryPublishedContent('blog') : queryCollection('blog'))
			.select('title', 'description', 'path', 'date_published', 'is_draft')
			.order('date_published', 'DESC');
		return (limit ? base.limit(limit) : base).all();
	});

export const useLatestPhotography = (limit?: number) =>
	useAsyncData(`photography-latest-${limit ?? 'all'}`, () => {
		const query = queryCollection('photography')
			.order('date_published', 'DESC');
		return (limit ? query.limit(limit) : query).all();
	});

export const useLatestProjects = (limit?: number, { published = false } = {}) =>
	useAsyncData(`project-latest-${limit ?? 'all'}-${published}`, () => {
		const query = (published ? queryPublishedContent('project') : queryCollection('project'))
			.select('title', 'description', 'path', 'link', 'image', 'date_published', 'is_draft')
			.order('date_published', 'DESC');
		return (limit ? query.limit(limit) : query).all();
	});

export const useLatestReviews = (limit: number, { collection, kind, published = false }: { collection?: 'movie' | 'show'; kind?: ReviewKind; published?: boolean } = {}) =>
	useAsyncData(`review-latest-${limit}-${collection ?? 'all'}-${kind ?? 'any'}-${published}`, async () => {
		const movieQuery = (n: number) => {
			const base = queryCollection('movie')
				.select('id', 'title', 'path', 'rating', 'date_published', 'poster_path', 'backdrop_path', 'description', 'kind', 'is_draft')
				.order('date_published', 'DESC')
				.limit(n);
			return filterContentQuery(base, { published, kind });
		};

		const showQuery = (n: number) => {
			const base = queryCollection('show')
				.select('id', 'title', 'path', 'rating', 'date_published', 'poster_path', 'backdrop_path', 'season_number', 'description', 'kind', 'is_draft')
				.order('date_published', 'DESC')
				.limit(n);
			return filterContentQuery(base, { published, kind });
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
	isDraft?: boolean;
	to: string;
	icon?: string;
	kind?: string;
	date?: string | Date;
	count?: number;
	image?: string;
	imageAspect?: 'landscape' | 'poster';
}
