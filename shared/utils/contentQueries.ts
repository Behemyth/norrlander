import type { ReviewKind } from '../types/content';

type ContentQuery<Query> = {
	where(field: 'is_draft', operator: '=', value: boolean): Query;
	where(field: 'kind', operator: '=', value: ReviewKind): Query;
};

interface ContentQueryFilters {
	published?: boolean;
	kind?: ReviewKind;
}

export function filterContentQuery<Query extends ContentQuery<Query>>(
	query: Query,
	filters: ContentQueryFilters = {},
): Query {
	let filtered = query;
	if (filters.published) filtered = filtered.where('is_draft', '=', false);
	if (filters.kind) filtered = filtered.where('kind', '=', filters.kind);
	return filtered;
}
