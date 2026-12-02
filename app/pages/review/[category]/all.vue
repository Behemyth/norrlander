<template>
	<ReviewListPage />
</template>

<script setup lang="ts">
import { parseReviewListPath } from '#shared/utils/reviewListRoutes';

definePageMeta({
	robots: 'noindex, follow',
	validate: route => Boolean(parseReviewListPath(route.path)),
});
</script>
