# Sharafat Ali — Amazon Brand Manager portfolio

Static site. No build step, no dependencies, no framework. Just HTML, one CSS file
and two small JS files. Deploys to Vercel in about two minutes.

```
index.html                     Home
case-studies/solskin.html      SOLSKIN
case-studies/lonely-planet.html Lonely Planet
case-studies/health-essent.html Health Essent
case-studies/goat-foods.html   GOAT Foods
assets/styles.css              All styling
assets/charts.js               SVG chart renderer
assets/site.js                 Nav state + scroll reveal
assets/og.png                  Social share image (LinkedIn, WhatsApp, Slack)
vercel.json                    Clean URLs + caching headers
```

## Deploying

### Option A — drag and drop (fastest)

1. Go to https://vercel.com/new
2. Scroll to the bottom and pick the option to deploy a folder, or install the CLI
   below. Vercel's drag-and-drop accepts a zipped folder.
3. No framework preset. No build command. Output directory is the root.

### Option B — Vercel CLI

```bash
npm i -g vercel
cd portfolio-site
vercel          # preview deployment
vercel --prod   # production
```

Answer "no" when asked about a build command and link it to a new project.

### Option C — GitHub (best if you'll keep editing it)

```bash
cd portfolio-site
git init
git add .
git commit -m "Portfolio site"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

Then import the repo at https://vercel.com/new. Framework preset: **Other**.
Every push to `main` redeploys automatically.

### Custom domain

Project → Settings → Domains. `sharafatali.com` or similar reads better on a CV
than a `.vercel.app` subdomain. Vercel handles the SSL certificate.

## Editing

**Change a number.** Open the relevant HTML file and edit it in place. Chart data
lives in a `<script type="application/json">` block inside each chart card — edit
the `values` arrays and the chart redraws. Everything on the page is plain text.

**Change the accent colour.** `assets/styles.css`, the `--accent` variable near the
top. The two chart series colours (`--series-1`, `--series-2`) are chosen to stay
distinguishable for colourblind readers, so change those only if you re-check them.

**Add a case study.** Copy `case-studies/goat-foods.html` as a starting point (it is
the simplest), then add a matching card to the `.cases` grid in `index.html`.

## Notes

- Fonts load from jsDelivr. If they fail, the fallback stack still looks fine.
- Charts have a keyboard-accessible data table behind the "View data table" button,
  and the whole site prints to a readable light layout.
- The footer attribution line covers you on client work delivered through agency
  teams. Keep it.
