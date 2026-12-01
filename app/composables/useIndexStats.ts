import { queryPublishedContent } from '../utils/contentQuery';
import { filterContentQuery } from '../../shared/utils/contentQueries';

/**
 * Shared composable for homepage content counts. The single `index-stats` key
 * lets the homepage and the `Stats` component reuse one fetch.
 */
export const useIndexStats = () =>
	useAsyncData('index-stats', async () => {
		const [blog, photography, project, movie, show] = await Promise.all([
			queryPublishedContent('blog').count(),
			queryCollection('photography').count(),
			queryPublishedContent('project').count(),
			filterContentQuery(queryCollection('movie'), { published: true, kind: 'review' }).count(),
			filterContentQuery(queryCollection('show'), { published: true, kind: 'review' }).count(),
		]);
		return { blog, photography, project, reviews: movie + show };
	});
