# Portfolio

Plain HTML, CSS and JavaScript. There is nothing to install or build.

- Preview: `python3 -m http.server` in this folder, then open http://localhost:8000
- Headline figures: `data/stats.json`, written by the counting script
- Review chart: `data/reviews.json`, read by hand from the review files in itsLilR/routines
- The small breakdown text under each figure is in `index.html`; update it when the figures change
- Publishing: every push to `main` runs `.github/workflows/deploy.yml`. Set Settings > Pages > Source to "GitHub Actions" once.
