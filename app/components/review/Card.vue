<template>
	<NuxtLink
		:to="path"
		class="group @container flex flex-col gap-2"
	>
		<div
			class="relative aspect-2/3 overflow-hidden rounded-sm"
			:style="{ viewTransitionName: `review-poster${path.replaceAll('/', '-')}` }"
		>
			<!-- Workaround for nuxt/image#1433: every vw entry needs a breakpoint prefix
				(no bare values, and no xs: — it's not in the default screens).
				Grid: grid-cols-2 md:grid-cols-3 lg:grid-cols-6. -->
			<NuxtImg
				:src="posterPath"
				alt=""
				:placeholder="img(posterPath, { height: 10, blur: 2, quality: 50 })"
				sizes="sm:50vw md:33vw lg:16vw"
				class="h-full w-full object-cover"
				loading="lazy"
			/>
			<div class="absolute inset-0 bg-white/0 transition-colors duration-300 group-hover:bg-white/10" />

			<DraftBadge
				v-if="isDraft"
				class="absolute top-1.5 left-1.5"
			/>

		</div>

		<div class="flex flex-col gap-1">
			<p class="line-clamp-2 text-sm font-semibold text-highlighted">
				{{ displayTitle }}
			</p>
			<div class="flex items-center gap-1.5">
				<ReviewStarRating
					:value="rating"
					:size="14"
				/>
				<UBadge
					v-if="normalizedSeasonNumber"
					color="neutral"
					variant="subtle"
					size="sm"
				>
					S{{ normalizedSeasonNumber }}
				</UBadge>
				<UBadge
					v-if="isReviewed"
					color="neutral"
					variant="subtle"
					size="sm"
					icon="i-mdi-text-box-outline"
					class="ml-auto min-w-0"
					:title="t('review.reviewed')"
				>
					<span class="sr-only @[11rem]:not-sr-only @[11rem]:truncate">{{ t('review.reviewed') }}</span>
				</UBadge>
			</div>
		</div>
	</NuxtLink>
</template>

<script setup lang="ts">
const img = useImage();
const { t } = useI18n();

const props = defineProps({
	title: {
		type: String,
		required: true,
	},
	path: {
		type: String,
		required: true,
	},
	rating: {
		type: Number,
		required: true,
	},
	posterPath: {
		type: String,
		required: true,
	},
	seasonNumber: {
		type: [Number, String],
		default: undefined,
	},
	isDraft: {
		type: Boolean,
		default: false,
	},
	isReviewed: {
		type: Boolean,
		default: false,
	},
});

const normalizedSeasonNumber = computed(() => {
	if (props.seasonNumber == null) return undefined;
	const seasonNumber = Number(props.seasonNumber);
	return Number.isNaN(seasonNumber) ? undefined : seasonNumber;
});

// The content module bakes seasons into the stored title ("<Show>: Season <n>")
// for SEO/feeds; cards strip that suffix and show the season on its own line.
const displayTitle = computed(() => {
	if (normalizedSeasonNumber.value == null) return props.title;
	const suffix = `: Season ${normalizedSeasonNumber.value}`;
	return props.title.endsWith(suffix) ? props.title.slice(0, -suffix.length) : props.title;
});
</script>
