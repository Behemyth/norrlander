<template>
	<UPage
		v-if="page"
		:class="{ 'max-w-4xl mx-auto w-full': !page.body?.toc?.links?.length }"
	>
		<template
			v-if="page.body?.toc?.links?.length"
			#left
		>
			<UPageAside>
				<UContentToc
					:title="$t('common.contents')"
					highlight
					:links="page.body.toc.links"
				/>
			</UPageAside>
		</template>
		<UPageHeader
			:title="page.title"
			:description="page.description"
		>
			<template
				v-if="page.is_draft"
				#headline
			>
				<DraftBadge />
			</template>
		</UPageHeader>
		<UPageBody>
			<ContentRenderer :value="page" />
		</UPageBody>
	</UPage>
	<PageNotFound
		v-else
		icon="i-lucide-graduation-cap"
		:title="$t('portfolio.academicNotFound')"
		:description="$t('portfolio.academicNotFoundDescription')"
		:back-label="$t('portfolio.backToPortfolio')"
		back-to="/portfolio"
	/>
</template>

<script lang="ts" setup>
const { page } = await useContentPage('academic');
useSeoMeta({ title: page.value?.title, description: page.value?.description });
</script>
