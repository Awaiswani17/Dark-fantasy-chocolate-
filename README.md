# Dark Fantasy Chocolate

Scroll-driven 19-frame chocolate swirl showcase and interactive product catalog.

## Local Development

```bash
npm run dev
```

Then open http://localhost:4173/.

## Deploying to Vercel

This repository is pre-configured for zero-build static deployment on Vercel via `vercel.json`:

1. Import `Awaiswani17/Dark-fantasy-chocolate-` in the Vercel dashboard (or run `vercel`).
2. Keep the default settings (`Framework Preset: Other`, `Root Directory: ./`).
3. Deploy — `index.html`, `styles.css`, `app.js`, `assets/`, and `frames/` are served directly from Vercel's edge network, while `server.js` is excluded via `.vercelignore`.
