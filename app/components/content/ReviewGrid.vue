<template>
	<div class="grid grid-flow-row items-start gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
		<LazyReviewCard
			v-for="review in items"
			:key="review.id"
			:title="review.title"
			:path="review.path"
			:rating="Number(review.rating)"
			:poster-path="review.poster_path ?? ''"
			:season-number="getSeasonNumber(review)"
			:kind="review.kind"
			:is-draft="review.is_draft"
		/>
	</div>
</template>

<script setup lang="ts">
import type { ReviewKind } from '~~/shared/types/content';

const props = defineProps<{
	collection?: 'movie' | 'show';
	kind?: ReviewKind;
	count: number;
}>();

const { data: items } = await useLatestReviews(props.count, { collection: props.collection, kind: props.kind });

function getSeasonNumber(review: { season_number?: number } | Record<string, unknown>): number | undefined {
	// The content DB returns scalars as strings (same reason `rating` is wrapped
	// in `Number()` above), so coerce instead of type-checking.
	const value = (review as { season_number?: unknown }).season_number;
	if (value == null) return undefined;
	const num = Number(value);
	return Number.isNaN(num) ? undefined : num;
}
</script>
