# Portfolio

Plain HTML, CSS and JavaScript. There is nothing to install or build.

- Preview: `python3 -m http.server` in this folder, then open http://localhost:8000
- Versions and figures: updated by `.github/workflows/update-figures.yml`, which looks for new releases every 30 minutes. To recount by hand: `python3 .github/scripts/update_site.py --force`
- Descriptions: written by hand in `index.html`. Edit them there
- Review chart: `data/reviews.json`, read by hand from the review files in itsLilR/routines
- Publishing: GitHub Pages deploys every push to `main` by itself (Settings > Pages > Deploy from a branch).
