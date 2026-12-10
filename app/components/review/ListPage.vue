<template>
	<AppContentPage :path="categoryPath" />
</template>

<script setup lang="ts">
import { parseReviewListPath, reviewCategoryPath } from '#shared/utils/reviewListRoutes';

const route = useRoute();
const categoryPath = computed(() => {
	const list = parseReviewListPath(route.path);
	if (!list) throw createError({ statusCode: 404, statusMessage: 'Invalid review list', fatal: true });
	return reviewCategoryPath(list.category);
});

if (import.meta.client) {
	useHead(() => ({
		meta: typeof route.meta.robots === 'string'
			? [{ name: 'robots', content: route.meta.robots }]
			: [],
	}));
}
</script>
