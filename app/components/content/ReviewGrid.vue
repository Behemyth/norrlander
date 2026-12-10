<template>
	<div class="grid grid-flow-row gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
		<LazyReviewCard
			v-for="review in items"
			:key="review.id"
			:title="review.title"
			:path="review.path"
			:rating="Number(review.rating)"
			:poster-path="review.poster_path ?? ''"
			:season-number="getSeasonNumber(review)"
			:is-draft="review.is_draft"
			:is-reviewed="review.kind === 'review'"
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

function getSeasonNumber(review: object): number | string | undefined {
	const value = 'season_number' in review ? review.season_number : undefined;
	return typeof value === 'number' || typeof value === 'string' ? value : undefined;
}
</script>
