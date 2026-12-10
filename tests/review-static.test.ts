import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, rmdir, symlink, unlink, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { ELEMENT_NODE, parse, walkSync, type ElementNode } from 'ultrahtml';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const execFileAsync = promisify(execFile);
const projectRoot = fileURLToPath(new URL('../', import.meta.url));
let fixture: string | undefined;
let api: Server | undefined;

async function writeFixture(path: string, contents: string) {
	const destination = join(fixture!, path);
	await mkdir(dirname(destination), { recursive: true });
	await writeFile(destination, contents);
}

function elements(html: string, name: string): ElementNode[] {
	const result: ElementNode[] = [];
	walkSync(parse(html), (node) => {
		if (node.type === ELEMENT_NODE && node.name === name) result.push(node);
	});
	return result;
}

function responseData(id: number) {
	const group = Math.floor(id / 1000);
	const category = group <= 2 ? 'movie' : 'show';
	const kind = group % 2 ? 'written' : 'rating';
	const poster = id % 1000 === 0 ? `${category}-${kind}-later.png` : 'shared.png';
	const title = `${category} ${kind} ${id % 1000}`;
	return {
		id,
		title,
		name: title,
		poster_path: `/posters/${poster}`,
		backdrop_path: '/posters/shared.png',
		genres: [{ id: 1, name: 'Drama' }],
		credits: { cast: [{ id: 1, name: 'Ada Example', character: 'Lead', order: 0 }], crew: [] },
		release_date: '2024-01-01',
		first_air_date: '2024-01-01',
	};
}

async function startApi(): Promise<number> {
	api = createServer((request, response) => {
		const match = /^\/(?:movie|tv)\/(\d+)(?:\?|$)/.exec(request.url ?? '');
		if (!match) {
			response.writeHead(404);
			response.end();
			return;
		}
		response.writeHead(200, { 'content-type': 'application/json' });
		response.end(JSON.stringify(responseData(Number(match[1]))));
	});
	await new Promise<void>((resolve, reject) => {
		api!.once('error', reject);
		api!.listen(0, '127.0.0.1', resolve);
	});
	const address = api.address();
	if (!address || typeof address === 'string') throw new Error('Local fixture API did not start');
	return address.port;
}

async function createFixture() {
	fixture = await mkdtemp(join(dirname(projectRoot), '.norrlander-review-static-'));
	await symlink(join(projectRoot, 'node_modules'), join(fixture, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
	await Promise.all([
		...['app', 'modules', 'shared', 'server', 'i18n'].map(name =>
			cp(join(projectRoot, name), join(fixture!, name), { recursive: true })),
		...['package.json', 'content.config.ts', 'nuxt.config.ts', 'tsconfig.json'].map(name =>
			cp(join(projectRoot, name), join(fixture!, name))),
		cp(join(projectRoot, 'content', 'data'), join(fixture, 'content', 'data'), { recursive: true }),
	]);

	for (const name of ['about', 'blog', 'photography', 'portfolio', 'review']) {
		await cp(join(projectRoot, 'content', `${name}.md`), join(fixture, 'content', `${name}.md`));
	}
	await mkdir(join(fixture, 'content', 'review'), { recursive: true });
	for (const category of ['movie', 'show'] as const) {
		await cp(join(projectRoot, 'content', 'review', `${category}.md`), join(fixture, 'content', 'review', `${category}.md`));
		for (const [kind, group] of [['written', category === 'movie' ? 1 : 3], ['rating', category === 'movie' ? 2 : 4]] as const) {
			for (let index = 0; index < 31; index++) {
				const date = new Date(Date.UTC(2024, 0, index + 1)).toISOString().slice(0, 10);
				const body = kind === 'written' ? `\n\nWritten ${category} ${index}.` : '';
				await writeFixture(`content/review/${category}/${kind}-${String(index).padStart(2, '0')}.md`,
					`---\ntitle: Fixture ${index}\ndescription: Fixture description\nintRating: 4\nentRating: 4\nrating: 4\nTMDB_ID: ${group * 1000 + index}\ndate_published: ${date}\ndate_modified: ${date}\n---${body}\n`);
			}
		}
	}

	await mkdir(join(fixture, 'public', 'images', 'posters'), { recursive: true });
	for (const name of ['asher-breath.png', 'asher-face.jpg', 'asher-og-cover.png', 'placeholder-backdrop.svg', 'placeholder-poster.svg', 'tmdb.svg']) {
		await cp(join(projectRoot, 'public', 'images', name), join(fixture, 'public', 'images', name));
	}
	await cp(join(projectRoot, 'public', 'favicon.ico'), join(fixture, 'public', 'favicon.ico'));
	for (const name of ['shared', 'movie-written-later', 'movie-rating-later', 'show-written-later', 'show-rating-later']) {
		const source = name.includes('rating') ? 'rcos-red.png' : 'roc-logo.png';
		await cp(join(projectRoot, 'public', 'images', source), join(fixture, 'public', 'images', 'posters', `${name}.png`));
	}

	const configPath = join(fixture, 'nuxt.config.ts');
	const config = await readFile(configPath, 'utf8');
	const replacement = config.replace('tmdb: \'https://image.tmdb.org/t/p/original\'', 'tmdb: \'/images\'');
	if (replacement === config) throw new Error('Could not configure local fixture posters');
	await writeFile(configPath, replacement);
}

async function buildFixture(port: number) {
	const windows = process.platform === 'win32';
	const command = windows ? process.env.ComSpec ?? 'cmd.exe' : 'npm';
	const args = windows ? ['/d', '/s', '/c', 'npm run build'] : ['run', 'build'];
	await execFileAsync(command, args, {
		cwd: fixture,
		env: {
			...process.env,
			CI: 'true',
			NODE_ENV: 'production',
			NITRO_PRESET: 'github_pages',
			NUXT_API_SECRET: 'local-fixture',
			NUXT_PUBLIC_API_BASE: `http://127.0.0.1:${port}`,
			NUXT_TELEMETRY_DISABLED: '1',
			VITEST: 'false',
		},
		timeout: 600_000,
		maxBuffer: 20 * 1024 * 1024,
	});
}

async function output(path: string): Promise<string> {
	return readFile(join(fixture!, '.output', 'public', path), 'utf8');
}

async function exists(path: string): Promise<boolean> {
	try {
		await readFile(join(fixture!, '.output', 'public', path));
		return true;
	}
	catch (error) {
		if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return false;
		throw error;
	}
}

describe('static review lists', () => {
	beforeAll(async () => {
		const port = await startApi();
		await createFixture();
		await buildFixture(port);
	}, 660_000);

	afterAll(async () => {
		if (api) await new Promise<void>((resolve, reject) => api!.close(error => error ? reject(error) : resolve()));
		if (fixture) {
			const modules = join(fixture, 'node_modules');
			if (process.platform === 'win32') await rmdir(modules);
			else await unlink(modules);
			await rm(resolve(fixture), { recursive: true, force: true });
		}
	});

	it('crawls the combined review list and later pages with its posters and correct SEO', async () => {
		const sitemap = await output('sitemap.xml');
		const robots = await output('robots.txt');
		const generatedImages = await readdir(join(fixture!, '.output', 'public', '_ipx'), { recursive: true });

		for (const category of ['movie', 'show']) {
			const base = `review/${category}`;
			const html = await output(`${base}.html`);
			const links = elements(html, 'a').map(node => node.attributes.href);
			expect(links).toContain(`/${base}?type=review`);
			expect(links).toContain(`/${base}?type=rating`);
			expect(links).toContain(`/${base}/page/2`);
			expect(await exists(`${base}.md`)).toBe(true);
			expect(elements(html, 'link').some(node => node.attributes.type === 'text/markdown')).toBe(true);
			expect(sitemap).toContain(`<loc>https://norrlander.com/${base}</loc>`);
			expect(sitemap).toContain(`<loc>https://norrlander.com/${base}/written-00</loc>`);

			const laterPath = `${base}/page/2`;
			const laterHtml = await output(`${laterPath}.html`);
			const lastHtml = await output(`${base}/page/3.html`);
			const laterLinks = elements(laterHtml, 'a').map(node => node.attributes.href);
			expect(laterLinks).toContain(`/${base}/page/3`);
			expect(elements(lastHtml, 'a').map(node => node.attributes.href)).toContain(`/${base}/rating-00`);
			expect(elements(lastHtml, 'a').map(node => node.attributes.href)).toContain(`/${base}/written-00`);
			for (const kind of ['written', 'rating']) {
				expect(lastHtml).toContain(`${category}-${kind}-later.png`);
				const imageFiles = generatedImages.filter(file => file.endsWith(`${category}-${kind}-later.png`));
				expect(imageFiles.length).toBeGreaterThan(1);
				expect(imageFiles.some(file => file.includes('blur_2'))).toBe(true);
			}

			expect(elements(laterHtml, 'meta').some(node =>
				node.attributes.name === 'robots' && node.attributes.content === 'noindex, follow')).toBe(true);
			expect(elements(laterHtml, 'link').some(node =>
				node.attributes.rel === 'canonical' && node.attributes.href === `https://norrlander.com/${laterPath}`)).toBe(true);
			expect(elements(laterHtml, 'link').some(node => node.attributes.type === 'text/markdown')).toBe(false);
			expect(await exists(`${laterPath}.md`)).toBe(false);
			expect(sitemap).not.toContain(`https://norrlander.com/${laterPath}`);

			expect(await exists(`${base}/reviews.html`)).toBe(false);
			expect(await exists(`${base}/ratings.html`)).toBe(false);
			expect(await exists(`${base}/page/2.html`)).toBe(true);
			expect(await exists(`${base}/page/3.html`)).toBe(true);
			expect(await exists(`${base}/written-00.md`)).toBe(true);
			expect(await exists(`${base}/rating-00.md`)).toBe(false);
		}
		expect(robots).not.toMatch(/^Disallow:[ \t]*\/(?:review(?:\/|$)|[ \t]*$)/m);
	});
});
