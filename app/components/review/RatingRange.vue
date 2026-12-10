<template>
	<span
		v-if="isFullRatingRange(range)"
		class="truncate"
	>{{ t('filter.any') }}</span>
	<span
		v-else
		class="inline-flex items-center gap-0.5"
	>
		<ReviewStarRating
			:value="range[0]"
			:size="14"
			compact
		/>
		<template v-if="range[1] !== range[0]">
			<span v-if="range[1] === RATING_MAX">+</span>
			<template v-else>
				<span>–</span>
				<ReviewStarRating
					:value="range[1]"
					:size="14"
					compact
				/>
			</template>
		</template>
	</span>
</template>

<script setup lang="ts">
import { isFullRatingRange, RATING_MAX, type RatingRange } from '~/composables/useReviewFilters';

defineProps<{
	range: RatingRange;
}>();

const { t } = useI18n();
</script>
