<template>
	<UPageSection
		:title="t('review.allReviews', { type: collectionTitle })"
		:description="sectionDescription"
	/>
</template>

<script setup lang="ts">
const { t } = useI18n();

const props = defineProps<{
	collection: 'movie' | 'show';
}>();

// Review/rating counts for this collection
const { data: counts } = await useAsyncData(`review-header-${props.collection}`, async () => {
	const [reviews, ratings] = await Promise.all([
		queryCollection(props.collection).where('kind', '=', 'review').count(),
		queryCollection(props.collection).where('kind', '=', 'rating').count(),
	]);
	return { reviews, ratings };
});

// Compute the collection title based on the collection type
const collectionTitle = computed(() => {
	return props.collection.charAt(0).toUpperCase() + props.collection.slice(1);
});

const sectionDescription = computed(() => {
	const reviews = t('review.publishedReview', counts.value?.reviews ?? 0);
	const ratings = counts.value?.ratings ?? 0;
	return ratings > 0 ? `${reviews} · ${t('review.publishedRating', ratings)}` : reviews;
});
</script>
