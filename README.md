# PitBlend

## The Weekly Smoke

Hank Pepper publishes a side-by-side seasoning experiment on Thursdays. The scheduled GitHub Actions job uses the stored voice in [Hank’s prompt](prompts/hank-pepper.md). Each issue compares a preset and an experimental swap, links to the original and inspiration recipes, and joins the homepage, archive and sitemap. Recipe weights, the comparison table and the builder links come from code. Copilot writes only the prose. Runs check the article shape, text, batch weights and links. The previous edition remains online if checks fail. A manual workflow run drafts only when the week has no published issue and never publishes.

For local checks run `node --test scripts/edition.test.mjs` and `node scripts/check-site.js`. The archive lives at [The Weekly Smoke](https://pitblend.com/weekly-smoke/).

Each post has a 1200 × 630 `share.jpg` beside its HTML. Run `npm ci --prefix scripts/social --ignore-scripts` before applying a draft locally. The publisher combines the headline, issue number, Hank’s portrait and a recipe-specific photo from the generated artwork in `scripts/social/topics.png`. No image service is called during publication. Run `node scripts/social/render.mjs` to fill in missing covers or add `--force` to rebuild them all. For hand-written special editions, set `shareTitle` and `shareTopic` in `articles/index.json` and point the social tags and first Article image at the post’s own `share.jpg`.

### PitBlend Facebook Page

The scheduled Thursday job shares the new weekly issue after its article and preview are live. Copilot supplies the teaser with the column. If that field is missing or invalid, the job uses the headline and a short invitation. Special editions and manual draft runs do not post.

Keep the long-lived PitBlend Page token in the repository Actions secret `PITBLEND_PAGE_TOKEN`. Never put credentials in files, workflow inputs or logs. Run **Verify PitBlend Facebook access** to confirm Page identity and read access without publishing. If a post fails, inspect the Page before rerunning the failed Facebook job that Thursday. It checks recent Page posts for the issue marker before submitting. To disconnect, remove the secret and revoke the app’s access in Meta.

## Builder

A free, browser-based BBQ rub builder. Design custom dry rubs by ingredient
percentage and get live flavor profile scoring, meat pairings, BBQ style
matching, batch weight calculations, and a printable recipe card - no
backend, no build step, no account required.

## Project structure

```text
pitblend/
|-- index.html          # the entire app (HTML, CSS, and JS in one file)
|-- ingredients.json    # ingredient library, flavor scores, densities, affiliate URLs
|-- ingredients/        # generated SEO pages for each ingredient
|-- recipes/            # base recipe library, as real JSON files
|   |-- index.json      # list of recipe files for the app to fetch
|   |-- base_starter.json
|   |-- base_texas_brisket.json
|   |-- base_sweet_rib.json
|   |-- base_spicy_chicken.json
|   |-- base_carolina_bbq.json
|   |-- base_salt_free_all_purpose.json
|   |-- base_salt_pepper_garlic.json
|   |-- base_seafood_spice.json
|   |-- base_slap_ya_mama_salt_free.json
|   |-- base_lemon_pepper_seasoning.json
|   |-- base_italian_seasoning.json
|   |-- base_greek_seasoning.json
|   `-- base_pizza_seasoning.json
|-- scripts/
|   `-- generate-ingredient-pages.js
|-- sitemap.xml
`-- README.md
```

## How the ingredient loading works

`index.html` tries to `fetch('ingredients.json')` before the app renders.
That file is the source of truth for ingredient names, categories,
descriptions, density estimates, flavor scores, and affiliate fields.

Each ingredient has two affiliate fields:

```json
{
  "affiliateLink": null,
  "affiliateAddToCartLink": null
}
```

Only affiliateLink is published. Leave the legacy cart field null. Use an approved HTTPS amzn.to link.

If fetch is not available, the app falls back to the embedded ingredient seed
inside `index.html` so opening the file directly still works.

## Generating ingredient SEO pages

`ingredients.json` is also the source for static ingredient pages at clean
URLs such as `/ingredients/black-pepper/`. These pages include each
ingredient's category, description, flavor profile, product link, and base
recipes that use it. The generator also updates `sitemap.xml`.

After adding or changing ingredients, run:

```bash
node scripts/generate-ingredient-pages.js
```

Then commit the regenerated pages, including the embedded builder data and any guide recipes. This keeps
GitHub Pages fully static while avoiding hand-written HTML for each
ingredient.

## How the recipe loading works

`index.html` tries to `fetch('recipes/index.json')` and then each file it
lists. On a real HTTP host (GitHub Pages, Netlify, any static server) this
succeeds, and those JSON files become the source of truth for the base
recipe library - edit or add a `.json` file here and it shows up in the app,
no code changes needed. Just add the new file's name to `recipes/index.json`
too.

If fetch is not available - e.g. the file is opened directly from disk
(`file://`), or it is running inside a sandboxed preview - the app silently
falls back to a small built-in copy of the same recipes embedded in
`index.html`, so it still works standalone.

User-submitted "Community Recipes" and private "Saved Blends" are stored at
runtime (via the Storage API when available, otherwise `localStorage`) - they
are not files in this repo.

## Running locally

Just open `index.html` in a browser. For `ingredients.json` and the `/recipes`
JSON files to load instead of falling back to the built-in copy, serve the
folder over HTTP rather than opening the file directly, e.g.:

```bash
python3 -m http.server 8000
```

then visit `http://localhost:8000/`.

## Deploying to GitHub Pages

1. Push this folder to a GitHub repository.
2. In the repo settings, enable **GitHub Pages** for the branch/folder you pushed to.
3. Your app will be live at `https://<your-username>.github.io/<repo-name>/`.

## Guided recipes and analytics

Run `node scripts/generate-ingredient-pages.js` and `node scripts/check-site.js` after changing ingredients, recipes, articles or gear. The generator updates both offline data sets in index.html and the recipe cards marked in the brisket and binder guides. Public preset links accept a base recipe ID and an optional batch size of 1 to 100,000 grams, e.g. `/?recipe=base_texas_brisket&grams=50#builder`. Opening a link previews a preset. Editing the mix replaces the current draft.

The profile is an estimate. Each 0–10 value is a weight-adjusted average of the ingredient ratings, rounded to one decimal. The radar, bars, preview and recipe summary share those values. Totals other than 100% still show the relative flavor profile, while weights reflect the entered percentages. Auto Balance allocates tenths by largest remainder. Pairings use ingredient-based style matches first and flavor affinity second. The numbers are suggestions, not probabilities.

The shared tag loads only on pitblend.com and www.pitblend.com. Use `affiliate_click` as the primary signal of shopping intent. Mark it as a key event in the PitBlend GA4 property. The event includes `item_id`, `placement` and `link_domain`. Neither orders nor revenue can be inferred from a click. Compare sales separately in Amazon Associates.

Secondary events include `recipe_click`, `batch_select` (article cards), `guided_recipe_complete`, `shopping_list_click`, `recipe_print` (opens print dialog) and `recipe_export`. Compare search clicks and impressions by landing page in Search Console, then compare affiliate clicks per landing session in Analytics. Page tracking outside the builder begins with this release, so earlier Analytics traffic is incomplete.

## Adding a new base recipe

Add a new file to `recipes/`, e.g. `base_carolina_mustard.json`:

```json
{
  "id": "base_carolina_mustard",
  "name": "Carolina Mustard",
  "base": true,
  "author": "PitBlend",
  "notes": "",
  "createdAt": 4,
  "items": {
    "mustardPowder": 20,
    "kosherSalt": 20,
    "brownSugar": 15,
    "blackPepper": 15,
    "cayennePepper": 10,
    "paprika": 20
  }
}
```

Then add `"base_carolina_mustard.json"` to `recipes/index.json`.

## Field guides and revenue checks

Edit scripts/field-notes.txt (pipe-separated guide rows) and scripts/guides.js, then run the existing generator, node scripts/check-site.js and node --test scripts/edition.test.mjs scripts/revenue.test.cjs. Review AFFILIATE-AUDIT.md when the catalog changes. Mark ambiguous products pendingReview in products.json. The equipment guide and archive signup placeholder are generated. Leave signupUrl empty until an approved provider is available. See REVENUE-DASHBOARD.md for event definitions.
