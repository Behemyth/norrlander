import type { PageCollections } from '@nuxt/content';
import { toValue, type MaybeRefOrGetter } from 'vue';

interface ContentPageOptions<T extends keyof PageCollections> {
	/** Optional list of fields to `.select()` — reduces payload size for pages that don't need full TMDB/body data. */
	select?: Array<keyof PageCollections[T] & string>;
	path?: MaybeRefOrGetter<string | undefined>;
}

/**
 * Composable for fetching content pages.
 * Handles useAsyncData with collection-scoped route-based caching.
 *
 * @param collection - The content collection to query
 * @param options - Optional configuration
 * @returns The page data ref
 *
 * @example
 * const { page } = await useContentPage('blog');
 * useSeoMeta({ title: page.value?.title, description: page.value?.description });
 */
export const useContentPage = async <T extends keyof PageCollections>(
	collection: T,
	options: ContentPageOptions<T> = {},
): Promise<{ page: Ref<PageCollections[T] | null> }> => {
	const route = useRoute();
	const { select } = options;
	const path = computed(() => toValue(options.path) ?? route.path);

	const { data: page } = await useAsyncData(() => `${collection}:${path.value}`, () => {
		let query = queryCollection(collection).path(path.value);
		if (select && select.length > 0) {
			query = (query as unknown as { select: (...fields: string[]) => typeof query }).select(...select);
		}
		return query.first();
	});

	return { page: page as Ref<PageCollections[T] | null> };
};
