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

### Content drafts

Prefix a Markdown filename with `_` to preview a draft in development. Blog,
portfolio, and other page drafts are excluded from production.

For reviews and photography, the rating or gallery remains published, but the
write-up is held back. An empty write-up has no Draft badge. Remove `_` to
publish the write-up without changing its URL. Frontmatter is public for
ratings and galleries, so keep private text in the Markdown body.

Feeds include published blog posts and written reviews. Photography feeds also
include galleries with a held-back write-up, using their public metadata.

Production builds must use a clean, separate environment rather than the
development content cache. After changing content-processing hooks, stop the
development server and remove `.data/content/contents.sqlite` and its SQLite
sidecars if present before restarting it.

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

### Credits

<img height="50px" src="./public/images/tmdb.svg">

Data provided by [The Movie Database](https://www.themoviedb.org).

This project uses the TMDB API but is not endorsed or certified by TMDB.
