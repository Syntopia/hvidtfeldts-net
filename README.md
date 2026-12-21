# Hvidtfeldts.net

An immersive three.js portfolio: a jungle pool where a metal sphere unfolds into twelve project spheres, each opening into its own world.

## Develop

```bash
npm install
npm run dev
```

`?still=1` skips the intro; `#/<project-id>` (e.g. `#/mandelbulb`) opens a project directly.

## Build

```bash
npm run build
```

The result is a static site in `dist/`. All paths in it are relative, so it can be served from any folder or domain.

## Publish (GitHub Pages)

`.github/workflows/pages.yml` builds the site and publishes it on every push to `main`.

One-time setup in the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

The site is then at `https://syntopia.github.io/hvidtfeldts-net/`. For a custom domain, set it under Settings → Pages.
