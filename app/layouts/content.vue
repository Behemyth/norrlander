<template>
	<UContainer>
		<UBreadcrumb
			:items="breadcrumb"
			class="mb-6"
		/>
		<AppContentLanguageAlert />
		<slot />
	</UContainer>
</template>

<script setup lang="ts">
import { parseReviewListPath, reviewCategoryPath } from '#shared/utils/reviewListRoutes';

const { t } = useI18n();
const route = useRoute();
const { data: navigation } = useContentNavigation();

const breadcrumb = computed(() => {
	const list = parseReviewListPath(route.path);
	const items = findBreadcrumb(navigation?.value, list ? reviewCategoryPath(list.category) : route.path, t);
	if (list && list.page > 1) {
		items.push({ label: t('review.page', { page: list.page }) });
	}
	return items;
});
</script>
