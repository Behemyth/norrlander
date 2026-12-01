import { defineContentConfig, defineCollection } from '@nuxt/content';

import { defineRobotsSchema } from '@nuxtjs/robots/content';
import { defineSitemapSchema } from '@nuxtjs/sitemap/content';
import {
	ReviewMovieSchema,
	ReviewShowSchema,
	PhotographySchema,
	BlogSchema,
	AcademicSchema,
	ProjectSchema,
	JobSchema,
	ContentSchema,
	ContactSchema,
	SocialSchema,
	CommunitySchema,
	LocationSchema,
} from './shared/types/content';

const SeoFields = { robots: defineRobotsSchema(), sitemap: defineSitemapSchema() };

// `_name.md` holds back a write-up. Collections whose page is the write-up skip
// these files. Reviews and photography keep them, and the content module
// removes only the text.
const excludeDrafts = process.env.NODE_ENV === 'production';
const draftExclude = excludeDrafts ? ['**/_*.md'] : [];

// Collection definitions

export default defineContentConfig({
	collections: {
		contact: defineCollection({
			type: 'data',
			source: 'data/contact/*.json',
			schema: ContactSchema,
		}),
		socials: defineCollection({
			type: 'data',
			source: 'data/socials/*.json',
			schema: SocialSchema,
		}),
		locations: defineCollection({
			type: 'data',
			source: 'data/locations/*.json',
			schema: LocationSchema,
		}),
		communities: defineCollection({
			type: 'data',
			source: 'data/community/*.json',
			schema: CommunitySchema,
		}),
		blog: defineCollection({
			type: 'page',
			source: { include: 'blog/*.md', exclude: draftExclude },
			schema: BlogSchema.extend(SeoFields),
		}),
		photography: defineCollection({
			type: 'page',
			source: 'photography/*.md',
			schema: PhotographySchema.extend(SeoFields),
		}),
		academic: defineCollection({
			type: 'page',
			source: { include: 'portfolio/academic/*.md', exclude: draftExclude },
			schema: AcademicSchema.extend(SeoFields),
		}),
		career: defineCollection({
			type: 'page',
			source: { include: 'portfolio/career/*.md', exclude: draftExclude },
			schema: JobSchema.extend(SeoFields),
		}),
		project: defineCollection({
			type: 'page',
			source: { include: 'portfolio/project/*.md', exclude: draftExclude },
			schema: ProjectSchema.extend(SeoFields),
		}),
		movie: defineCollection({
			type: 'page',
			source: 'review/movie/*.md',
			schema: ReviewMovieSchema.extend(SeoFields),
		}),
		show: defineCollection({
			type: 'page',
			source: 'review/show/*.md',
			schema: ReviewShowSchema.extend(SeoFields),
		}),
		content: defineCollection({
			type: 'page',
			source:
			{
				include: '**/*.md',
				exclude: [
					'data/**',
					'blog/*.md',
					'photography/*.md',
					'portfolio/academic/*.md',
					'portfolio/career/*.md',
					'portfolio/project/*.md',
					'review/movie/*.md',
					'review/show/*.md',
					...draftExclude,
				],
			},
			schema: ContentSchema.extend(SeoFields),
		}),
	},
});
