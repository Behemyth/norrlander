<template>
	<div class="flex flex-col">
		<div class="flex flex-col sm:flex-row sm:items-center gap-6">
			<!-- Ratings have no write-up, so the poster sits beside the title instead of a backdrop. -->
			<NuxtImg
				v-if="isRating && content.tmdbData?.poster_path"
				:src="content.tmdbData.poster_path"
				alt=""
				:placeholder="img(content.tmdbData.poster_path, { height: 10, blur: 2, quality: 50 })"
				:width="400"
				:height="600"
				class="aspect-[2/3] w-40 sm:w-48 h-auto shrink-0 mx-auto sm:mx-0 mt-8 sm:mt-0 rounded-md"
				:style="{ viewTransitionName: `review-poster${content.path.replaceAll('/', '-')}` }"
				sizes="192px"
				:preload="{ fetchPriority: 'high' }"
				loading="eager"
				fetchpriority="high"
			/>
			<UPageHeader
				:title="displayTitle"
				class="flex-1 min-w-0"
				:ui="{ root: isRating ? 'border-b-0 pb-4' : 'pb-4' }"
			>
				<template #title>
					<div class="flex flex-col gap-2">
						<ProseH1 class="mb-0! text-3xl font-bold">
							{{ displayTitle }}
						</ProseH1>
						<div class="flex flex-row items-center flex-wrap gap-x-2">
							<ReviewStarRating
								:value="Number(content.rating)"
								:size="24"
							/>
							<DraftBadge
								v-if="content.is_draft"
							/>
							<span
								v-if="releaseYear"
								class="text-lg text-muted"
							>
								{{ releaseYear }}
							</span>
							<!-- Movie: show runtime -->
							<template v-if="isMovie && formattedRuntime">
								<span class="text-muted text-xs">•</span>
								<span class="text-lg text-muted">{{ formattedRuntime }}</span>
							</template>
							<!-- Show (non-seasonal): display seasons/episodes -->
							<template v-if="isShow && !isSeason && (numberOfSeasons || numberOfEpisodes)">
								<span class="text-muted text-xs">•</span>
								<span class="text-lg text-muted">
									<template v-if="numberOfSeasons">
										{{ numberOfSeasons }} {{ numberOfSeasons === 1 ? 'Season' : 'Seasons' }}
									</template>
									<template v-if="numberOfSeasons && numberOfEpisodes">
										<span class="text-xs"> • </span>
									</template>
									<template v-if="numberOfEpisodes">
										{{ numberOfEpisodes }} Episodes
									</template>
								</span>
							</template>
							<!-- Show (seasonal): display season number and episode count for this season only -->
							<template v-if="isSeason && seasonNumber">
								<span class="text-muted text-xs">•</span>
								<span class="text-lg text-muted">
									{{ $t('review.season', 1) }} {{ seasonNumber }}
								</span>
							</template>
							<template v-if="isSeason && seasonEpisodeCount">
								<span class="text-muted text-xs">•</span>
								<span class="text-lg text-muted">
									{{ seasonEpisodeCount }} {{ $t('review.episodes') }}
								</span>
							</template>
						</div>
						<div
							v-if="genres.length > 0"
							class="flex flex-wrap gap-1.5"
						>
							<UBadge
								v-for="genre in genres"
								:key="genre.id"
								variant="subtle"
								size="sm"
							>
								{{ genre.name }}
							</UBadge>
						</div>
						<!-- Season switcher for multi-season shows -->
						<div
							v-if="hasMultipleSeasons"
							class="flex flex-wrap gap-1 mt-1"
						>
							<UButton
								v-for="season in seasonLinks"
								:key="season.path"
								:to="season.path"
								:variant="season.isCurrent ? 'solid' : 'outline'"
								size="xs"
							>
								{{ season.label }}
							</UButton>
						</div>
					</div>
				</template>

				<template #description>
					<div class="flex flex-row flex-wrap items-center gap-x-2 mt-2">
						<span class="text-base">Asher Norland</span>
						<template v-if="formattedPublishedDate">
							<span class="text-muted text-xs">•</span>
							<span class="text-base text-muted">{{ formattedPublishedDate }}</span>
						</template>
					</div>
				</template>
			</UPageHeader>
		</div>

		<div
			v-if="!isRating && content.tmdbData?.backdrop_path"
			class="aspect-12/5 w-full overflow-hidden"
		>
			<!-- Workaround for nuxt/image#1433: bare vw sizes produce 1w/2w srcsets, so
				every vw entry must carry a breakpoint prefix. -->
			<NuxtImg
				:src="content.tmdbData.backdrop_path"
				:alt="content.title"
				:placeholder="img(content.tmdbData.backdrop_path, { height: 10, blur: 2, quality: 50 })"
				:sizes="backdropSizes"
				:preload="{ fetchPriority: 'high' }"
				loading="eager"
				fetchpriority="high"
				class="object-cover w-full h-full"
			/>
		</div>
	</div>
</template>

<script setup lang="ts">
import type { MovieCollectionItem, ShowCollectionItem } from '@nuxt/content';
import { useReviewMetadata, isShowReview } from '~/composables/useReviewMetadata';
import { useRelatedSeasons } from '~/composables/useRelatedSeasons';

const img = useImage();

const props = defineProps<{
	content: MovieCollectionItem | ShowCollectionItem;
}>();

// Container is max-w-4xl (896px); full-bleed below lg.
const backdropSizes = 'sm:100vw md:100vw lg:896px';

const {
	isMovie,
	isShow,
	isSeason,
	displayTitle,
	seasonNumber,
	releaseYear,
	genres,
	formattedRuntime,
	numberOfSeasons,
	numberOfEpisodes,
	seasonEpisodeCount,
	formattedPublishedDate,
} = useReviewMetadata(props.content);

const isRating = computed(() => props.content.kind === 'rating');

// Season navigation for shows
const { seasonLinks, hasMultipleSeasons } = isShowReview(props.content)
	? await useRelatedSeasons(props.content)
	: { seasonLinks: ref([]), hasMultipleSeasons: ref(false) };
</script>
