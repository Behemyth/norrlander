# The Norrlander

## Setup

Install the dependencies:

```bash
# npm
npm install
```

## Development Server

Start the development server on <http://localhost:3000>

```bash
npm run dev
```

### Static Hosting

Pre-render the website to be deployed on any static hosting:

```bash
npm run generate
```

The `dist/` directory is ready to be deployed (symlink to `.output/public`), [learn more on Nuxt docs](https://v3.nuxtjs.org/guide/deploy/static-hosting).

### Node server

Build the application for production:

```bash
npm run build
```

Start the server in production:

```bash
node .output/server/index.mjs
```

Learn more on [Nuxt docs](https://v3.nuxtjs.org/guide/deploy/node-server) for more information.

## Review States

Each file under `content/review/` is in one of three states:

| State | How to mark it | Production behaviour |
| --- | --- | --- |
| Draft | Prefix the filename with `_` (e.g. `_heartland.md`) | Not published |
| Rating | Published file with frontmatter only (no body text) | Compact card under the **Ratings** tab, slim page, not indexed, not in feeds |
| Review | Published file with a written body | Full card under the **Reviews** tab, indexed, in feeds |

To work on a write-up for an existing rating without publishing it, add `draft: true` to its frontmatter. Production keeps showing it as a rating. Dev (or `NUXT_INCLUDE_DRAFTS=true`) renders the text with a Draft badge.

When you publish the write-up, remove `draft: true` and set `date_published` to the current date, so the review shows up as new in feeds and recent rows.

### Credits

<img height="50px" src="./public/images/tmdb.svg">

Data provided by [The Movie Database](https://www.themoviedb.org).

This project uses the TMDB API but is not endorsed or certified by TMDB.
