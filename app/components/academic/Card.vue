<template>
	<BaseContentCard
		:title="academic.title"
		:description="academic.degree"
		:to="academic.path"
		:draft="academic.is_draft"
	>
		<UPageFeature
			icon="i-mdi-map-marker"
			:description="academic.location"
		/>
	</BaseContentCard>
</template>

<script setup lang="ts">
interface Props {
	academic: {
		title: string;
		degree: string;
		path: string;
		location?: string;
		is_draft?: boolean;
	};
}

const { academic } = defineProps<Props>();
</script>
