import type { PageCollections } from '@nuxt/content';
import { filterContentQuery } from '../../shared/utils/contentQueries';

type DraftCollection = Exclude<{
	[Collection in keyof PageCollections]: PageCollections[Collection] extends { is_draft: boolean } ? Collection : never
}[keyof PageCollections], 'photography'>;

export const queryPublishedContent = <Collection extends DraftCollection>(collection: Collection) =>
	filterContentQuery(queryCollection(collection), { published: true });
