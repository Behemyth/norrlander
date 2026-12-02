<template>
	<ULink
		:to="personLink"
		class="font-medium text-highlighted hover:text-primary transition-colors"
	>
		<slot>{{ name }}</slot>
	</ULink>
</template>

<script setup lang="ts">
import { reviewListPath } from '#shared/utils/reviewListRoutes';

const props = defineProps<{
	name: string;
	category?: 'movie' | 'show';
}>();

const route = useRoute();

const reviewCategory = computed(() => {
	if (props.category) return props.category;
	return route.path.startsWith('/review/show') ? 'show' : 'movie';
});

const personLink = computed(() => ({
	path: reviewListPath(reviewCategory.value, 'all'),
	query: { person: personFilterValue(props.name) },
}));
</script>
