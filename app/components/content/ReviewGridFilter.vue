<template>
	<div class="flex flex-col gap-6">
		<UPageSection
			:title="t('review.allReviews', { type: collectionTitle })"
			:description="sectionDescription"
		/>

		<div class="flex flex-wrap items-end gap-x-3 gap-y-4 border-b border-default pb-5">
			<UFormField :label="$t('filter.type')">
				<UFieldGroup>
					<UButton
						v-for="type in REVIEW_TYPES"
						:key="type"
						:to="toList(type)"
						:active="selectedType === type"
						:aria-current="selectedType === type ? 'page' : undefined"
						color="neutral"
						variant="outline"
						active-variant="subtle"
					>
						{{ $t(`review.types.${type}`) }}
						<span class="text-muted tabular-nums">{{ typeCounts[type] }}</span>
					</UButton>
				</UFieldGroup>
			</UFormField>

			<UFormField :label="$t('filter.genre')">
				<USelectMenu
					v-model="selectedGenres"
					:items="availableGenres"
					:placeholder="$t('filter.allGenres')"
					multiple
					:search-input="false"
					class="w-44"
				/>
			</UFormField>

			<UFormField :label="$t('filter.year')">
				<USelectMenu
					v-model="selectedYears"
					:items="availableYears"
					:placeholder="$t('filter.allYears')"
					multiple
					:search-input="false"
					class="w-36"
				/>
			</UFormField>

			<UFormField :label="$t('filter.person')">
				<USelectMenu
					v-model="selectedPeople"
					:items="availablePeople"
					:placeholder="$t('filter.allPeople')"
					multiple
					virtualize
					class="w-52"
				/>
			</UFormField>

			<UFormField :label="$t('filter.rating')">
				<UPopover :content="{ align: 'start' }">
					<UButton
						variant="outline"
						color="neutral"
						trailing-icon="i-mdi-chevron-down"
						class="min-w-32 justify-between"
					>
						<ReviewRatingRange
							:range="selectedRatingRange"
						/>
					</UButton>

					<template #content>
						<div class="w-64 space-y-4 p-4">
							<div class="relative flex min-h-6 items-center justify-center gap-1 text-sm">
								<ReviewRatingRange :range="ratingRangeDraft" />
								<template v-if="!isFullRatingRange(ratingRangeDraft)">
									<UButton
										variant="ghost"
										color="neutral"
										size="xs"
										icon="i-mdi-filter-off"
										class="absolute right-0"
										:aria-label="$t('filter.resetRating')"
										@click="clearRatingRange"
									/>
								</template>
							</div>
							<USlider
								v-model="ratingRangeDraft"
								:min="RATING_MIN"
								:max="RATING_MAX"
								:step="1"
								:aria-label="$t('filter.rating')"
							/>
							<div class="flex justify-between text-muted">
								<ReviewStarRating
									:value="RATING_MIN"
									:size="14"
									compact
									decorative
								/>
								<ReviewStarRating
									:value="RATING_MAX"
									:size="14"
									compact
									decorative
								/>
							</div>
						</div>
					</template>
				</UPopover>
			</UFormField>

			<UFormField :label="$t('filter.sortBy')">
				<USelect
					v-model="sortBy"
					:items="sortOptions"
					class="w-40"
				/>
			</UFormField>

			<UButton
				v-if="hasActiveFilters"
				variant="ghost"
				color="neutral"
				size="sm"
				icon="i-mdi-filter-off"
				@click="clearFilters"
			>
				{{ $t('filter.clearFilters') }}
			</UButton>
		</div>

		<p
			v-if="scopedItems.length"
			class="text-sm text-muted tabular-nums"
		>
			{{ $t('filter.showing', { filtered: visibleCount, total: scopedItems.length }) }}
		</p>

		<div>
			<div
				v-if="reviews.length"
				class="grid grid-flow-row gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-6"
			>
				<div
					v-for="review in reviews"
					:key="review.id"
				>
					<LazyReviewCard
						:title="review.title"
						:path="review.path"
						:rating="Number(review.rating)"
						:poster-path="review.poster_path ?? ''"
						:season-number="'season_number' in review ? review.season_number : undefined"
						:is-draft="review.is_draft"
						:is-reviewed="review.kind === 'review'"
					/>
				</div>
			</div>

			<div
				v-else-if="items?.length && !scopedItems.length"
				class="flex flex-col items-center gap-4 py-12"
			>
				<UIcon
					name="i-mdi-text-box-outline"
					class="text-muted size-12"
				/>
				<p class="text-muted text-center">
					{{ $t(selectedType === 'rating' ? 'review.noRatings' : 'review.noWrittenReviews') }}
				</p>
				<UButton
					v-if="selectedType === 'review' && typeCounts.rating > 0"
					variant="outline"
					size="sm"
					icon="i-mdi-star-outline"
					:to="toList('rating')"
				>
					{{ $t('review.browseRatings') }}
				</UButton>
			</div>

			<div
				v-else-if="scopedItems.length && visibleCount === 0"
				class="flex flex-col items-center gap-4 py-12"
			>
				<UIcon
					name="i-mdi-movie-filter-outline"
					class="text-muted size-12"
				/>
				<p class="text-muted text-center">
					{{ $t('filter.noMatch') }}
				</p>
				<UButton
					v-if="hasActiveFilters"
					variant="outline"
					size="sm"
					icon="i-mdi-filter-off"
					@click="clearFilters"
				>
					{{ $t('filter.clearFilters') }}
				</UButton>
			</div>
		</div>

		<div
			v-if="totalPages > 1"
			class="flex justify-center border-t border-default pt-5"
		>
			<UPagination
				:page="page"
				:total="total"
				:items-per-page="pageSize"
				:sibling-count="1"
				:to="to"
			/>
		</div>
	</div>
</template>

<script setup lang="ts">
import { isFullRatingRange, RATING_MAX, RATING_MIN, REVIEW_TYPES, type FilterableReview, type RatingRange } from '~/composables/useReviewFilters';

const { t } = useI18n();
const props = defineProps<{
	collection: 'movie' | 'show';
}>();

const { polite: announce } = useAnnouncer();

const collectionTitle = computed(() => props.collection.charAt(0).toUpperCase() + props.collection.slice(1));

const { data: items } = await useAsyncData(`review-grid-filter-${props.collection}`, async (): Promise<FilterableReview[]> => {
	if (props.collection === 'show') {
		const rows = await queryCollection('show')
			.select('id', 'title', 'path', 'rating', 'poster_path', 'date_published', 'season_number', 'genres', 'people', 'release_year', 'kind', 'is_draft')
			.order('date_published', 'DESC')
			.all();
		return rows;
	}
	const rows = await queryCollection('movie')
		.select('id', 'title', 'path', 'rating', 'poster_path', 'date_published', 'genres', 'people', 'release_year', 'kind', 'is_draft')
		.order('date_published', 'DESC')
		.all();
	return rows;
});

const {
	selectedType,
	toList,
	typeCounts,
	scopedItems,
	selectedGenres,
	selectedYears,
	selectedPeople,
	selectedRatingRange,
	sortBy,
	availableGenres,
	availableYears,
	availablePeople,
	hasActiveFilters,
	clearFilters,
	visibleCount,
	reviews,
	page,
	total,
	totalPages,
	pageSize,
	to,
} = useReviewFilters(items, props.collection);

const ratingRangeDraft = ref<RatingRange>([selectedRatingRange.value[0], selectedRatingRange.value[1]]);
watch(selectedRatingRange, (range) => {
	ratingRangeDraft.value = [range[0], range[1]];
}, { immediate: true });

// Apply on every slider update instead of `@change`: reka-ui skips its commit
// event when the max thumb is dragged onto the min thumb, so exact ratings
// would never be applied.
watch(ratingRangeDraft, (range) => {
	if (String(range) !== String(selectedRatingRange.value)) selectedRatingRange.value = range;
});

function clearRatingRange() {
	ratingRangeDraft.value = [RATING_MIN, RATING_MAX];
}

const sectionDescription = computed(() => {
	const reviews = t('review.reviewCount', typeCounts.value.review);
	return typeCounts.value.rating > 0
		? `${reviews} · ${t('review.ratingCount', typeCounts.value.rating)}`
		: reviews;
});

const sortOptions = computed(() => [
	{ label: t('filter.dateReviewed'), value: 'date' },
	{ label: t('filter.rating'), value: 'rating' },
	{ label: t('filter.title'), value: 'title' },
	{ label: t('filter.releaseYear'), value: 'year' },
]);

watch(visibleCount, count => announce(t('filter.announcerShowing', { count })));
</script>
