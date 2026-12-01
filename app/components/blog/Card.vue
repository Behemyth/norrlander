<template>
	<BaseContentCard
		:title="post.title"
		:description="post.description"
		:to="post.path"
		:draft="post.is_draft"
	/>
</template>

<script setup lang="ts">
defineProps<{
	post: {
		title: string;
		description: string;
		path: string;
		is_draft?: boolean;
	};
}>();
</script>
