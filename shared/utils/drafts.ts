/**
 * Draft files (`_`-prefixed) are visible in dev for previewing but excluded
 * from production builds. `NUXT_INCLUDE_DRAFTS=true` includes them in a prod build.
 */
export function draftsExcluded(): boolean {
	if (process.env.NUXT_INCLUDE_DRAFTS === 'true') return false;
	return process.env.NODE_ENV === 'production';
}

export const DRAFT_GLOB = '**/_*.md';

export function isDraftFile(path: string): boolean {
	const basename = path.split(/[\\/]/).pop() ?? '';
	return basename.startsWith('_');
}
