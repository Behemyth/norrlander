<template>
	<UPageCard
		:title="title"
		:description="description"
		:to="to"
		:variant="variant"
	>
		<template
			v-if="draft"
			#leading
		>
			<DraftBadge />
		</template>

		<template
			v-if="$slots.description"
			#description
		>
			<slot name="description" />
		</template>

		<UTheme
			v-if="!!$slots.default"
			:ui="{ pageFeature: featureUi }"
		>
			<UPageList>
				<slot />
			</UPageList>
		</UTheme>
	</UPageCard>
</template>

<script setup lang="ts">
import type { PageCardProps } from '@nuxt/ui';

/**
 * Collection-specific cards wrap this and supply their own feature rows.
 */
withDefaults(
	defineProps<{
		title: string;
		description?: string;
		to: string;
		draft?: boolean;
		variant?: PageCardProps['variant'];
		featureUi?: Record<string, string>;
	}>(),
	{
		variant: 'ghost',
		featureUi: () => ({ root: 'flex items-center gap-2.5', description: 'text-sm' }),
	},
);
</script>
