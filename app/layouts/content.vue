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
import { parseReviewListPath, reviewListPath } from '#shared/utils/reviewListRoutes';

const { t } = useI18n();
const route = useRoute();
const { data: navigation } = useContentNavigation();

const breadcrumb = computed(() => {
	const list = parseReviewListPath(route.path);
	const items = findBreadcrumb(navigation?.value, list ? reviewListPath(list.category, 'review') : route.path, t);
	if (list && list.type !== 'review') {
		items.push({ label: t(`review.tabs.${list.type}`), to: reviewListPath(list.category, list.type) });
	}
	if (list && list.page > 1) {
		items.push({ label: t('review.page', { page: list.page }) });
	}
	return items;
});
</script>
