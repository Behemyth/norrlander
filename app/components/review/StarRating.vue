<template>
	<span
		v-if="compact"
		class="inline-flex shrink-0 items-center"
		:role="ariaLabel ? 'img' : undefined"
		:aria-label="ariaLabel"
		:aria-hidden="ariaLabel ? undefined : 'true'"
	>
		<UIcon
			v-for="n in Math.floor(value / 2)"
			:key="n"
			name="i-mdi-star"
			class="shrink-0"
			:class="iconSize"
		/>
		<span
			v-if="value % 2"
			class="relative inline-block shrink-0 overflow-hidden"
			:class="iconSize"
			aria-hidden="true"
		>
			<UIcon
				name="i-mdi-star-outline"
				class="absolute inset-0 size-full"
			/>
			<UIcon
				name="i-mdi-star"
				class="absolute inset-0 size-full [clip-path:inset(0_50%_0_0)]"
			/>
		</span>
	</span>

	<UInputRating
		v-else
		:model-value="value / 2"
		:length="4"
		:step="0.5"
		:size="size === 24 ? 'lg' : 'sm'"
		icon="i-mdi-star"
		empty-icon="i-mdi-star-outline"
		color="neutral"
		readonly
		:ui="ratingUi"
	/>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
	value?: number;
	size: number;
	compact?: boolean;
	ariaLabel?: string;
}>(), {
	value: 0,
	compact: false,
});

const ratingUi = computed(() => ({
	root: 'gap-0',
	...(props.size === 14 && {
		item: 'size-[14px]',
		icon: 'size-[14px]',
		emptyIcon: 'size-[14px]',
	}),
}));

const iconSize = computed(() => props.size === 24 ? 'size-6' : 'size-[14px]');
</script>
