<template>
	<NuxtLink
		:to="path"
		:aria-label="isRating ? ratingLabel : undefined"
		class="group flex flex-col gap-2"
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
				:alt="isRating ? displayTitle : ''"
				:placeholder="img(posterPath, { height: 10, blur: 2, quality: 50 })"
				sizes="sm:50vw md:33vw lg:16vw"
				class="h-full w-full object-cover"
				loading="lazy"
			/>
			<div class="absolute inset-0 bg-white/0 transition-colors duration-300 group-hover:bg-white/10" />

			<UBadge
				v-if="isDraft"
				color="secondary"
				variant="solid"
				size="sm"
				class="absolute top-1.5 left-1.5"
			>
				{{ $t('review.draft') }}
			</UBadge>

			<!-- Ratings are compact: no title row, stars chip over the poster. -->
			<div
				v-if="isRating"
				class="absolute bottom-1.5 left-1.5 flex items-center gap-1.5 rounded-sm bg-default/85 px-1.5 py-0.5 backdrop-blur-sm"
			>
				<ReviewStarRating
					:value="rating"
					:size="14"
				/>
				<span
					v-if="seasonNumber"
					class="text-xs font-semibold text-highlighted"
				>
					S{{ seasonNumber }}
				</span>
			</div>
		</div>

		<div
			v-if="!isRating"
			class="flex flex-col gap-1"
		>
			<p class="line-clamp-2 text-sm font-semibold text-highlighted">
				{{ displayTitle }}
			</p>
			<div class="flex items-center gap-1.5">
				<ReviewStarRating
					:value="rating"
					:size="14"
				/>
				<UBadge
					v-if="seasonNumber"
					color="neutral"
					variant="subtle"
					size="sm"
				>
					S{{ seasonNumber }}
				</UBadge>
			</div>
		</div>
	</NuxtLink>
</template>

<script setup lang="ts">
import type { ReviewKind } from '~~/shared/types/content';

const img = useImage();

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
		type: Number,
		default: undefined,
	},
	kind: {
		type: String as PropType<ReviewKind>,
		default: 'review',
	},
	isDraft: {
		type: Boolean,
		default: false,
	},
});

const isRating = computed(() => props.kind === 'rating');

// The content module bakes seasons into the stored title ("<Show>: Season <n>")
// for SEO/feeds; cards strip that suffix and show the season on its own line.
const displayTitle = computed(() => {
	if (props.seasonNumber == null) return props.title;
	const suffix = `: Season ${props.seasonNumber}`;
	return props.title.endsWith(suffix) ? props.title.slice(0, -suffix.length) : props.title;
});

// Compact rating cards have no visible title, so the link carries it.
const ratingLabel = computed(() => `${props.title} (${props.rating / 2}/4)`);
</script>
