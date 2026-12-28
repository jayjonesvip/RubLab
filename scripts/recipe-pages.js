const fs = require("node:fs");
const path = require("node:path");
const notes = require("./recipe-notes");
const navigation = require("./site-header");

const hub = "/recipes/";
const route = r => hub + r.slug + "/";
const photo = r => "/assets/recipes/" + r.slug + ".jpg";

module.exports = function generateRecipes({ root, site, recipes, ingredients, slugs, write, esc }) {
  const issues = require("../weekly-smoke/issues.json");
  const specials = require("../articles/index.json").filter(a => a.specialEdition && a.path.startsWith("/weekly-smoke/"));
  const archive = [...issues, ...specials].sort((a, b) => b.slot.localeCompare(a.slot));
  function hankArticles(id) {
    const matches = archive.filter(a => a.recipeId === id || a.inspirationId === id || a.relatedRecipes?.includes(id));
    if (!matches.length) return "";
    const stories = matches.map(a => {
      const role = a.specialEdition ? "Special edition" : a.recipeId === id ? "Hank’s base recipe" : "This blend inspired the swap";
      return `<a class="story" href="${esc(a.path)}">
      <small>${role}</small>
      <h3>${esc(a.headline || a.shortTitle || a.title)}&nbsp;<span aria-hidden="true">→</span></h3>
      <p>${esc(a.description)}</p>
    </a>`;
    });
    return `\n<section class="hank">
    <div class="byline"><img width="66" height="66" loading="lazy" src="/assets/hank-pepper-backyard.webp" alt="">
      <div><small>The Weekly Smoke</small><h2>From Hank Pepper</h2></div>
    </div>
    ${stories.slice(0, 2).join("\n")}${stories.length > 2 ? `<details><summary>More from Hank on this blend (${stories.length - 2})</summary>${stories.slice(2).join("\n")}</details>` : ""}
  </section>`;
  }
  const byId = new Map(recipes.map(r => [r.id, r]));
  const entries = Object.entries(notes).map(([id, copy]) => {
    if (!byId.has(id)) throw Error("Missing base recipe " + id);
    return { ...copy, preset: byId.get(id) };
  });
  for (const { id } of recipes) {
    if (!notes[id]) throw Error("Add recipe notes for " + id);
  }
  const groups = [...new Set(entries.map(r => r.group))];
  const routes = [];
  function page({ url, title, description, cover, schema, body, current }) {
    if (routes.includes(url)) throw Error("Duplicate recipe URL " + url);
    routes.push(url);
    const crumbs = [["PitBlend", "/"], ["Recipes", hub]];
    if (current) crumbs.push([current, url]);
    const breadcrumb = {
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map(([name, link], i) => ({
        "@type": "ListItem", position: i + 1, name, item: site + link
      }))
    };
    const data = JSON.stringify({ "@context": "https://schema.org", "@graph": [schema, breadcrumb] }).replaceAll("<", "\\u003c");
    const dir = path.join(root, url);
    fs.mkdirSync(dir, { recursive: true });
    write(path.join(dir, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | PitBlend</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${site + url}">
<link rel="icon" href="/assets/favicon-32.png">
<meta property="og:type" content="${current ? "article" : "website"}">
<meta property="og:site_name" content="PitBlend">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${site + url}">
<meta property="og:image" content="${site + photo(cover)}">
<meta property="og:image:alt" content="${esc(cover.alt)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:image" content="${site + photo(cover)}">
<link rel="stylesheet" href="/assets/recipes.css">
${navigation.styles}
<script type="application/ld+json">${data}</script>
<script defer src="/assets/analytics.js"></script>
${current ? '<script defer src="/assets/recipe-batch.js"></script>' : ""}
</head>
<body>
${navigation.header}
<main>
<nav class="crumbs" aria-label="Breadcrumb">${crumbs.map(([name, link]) => link === url ? esc(name) : `<a href="${link}">${esc(name)}</a>`).join(' <span aria-hidden="true">/</span> ')}</nav>
${body}
</main>
<footer><a href="/recipes/">All recipes</a><a href="/ingredients/">Ingredients</a><a href="/guides/bbq-rub-calculator/">BBQ rub calculator</a><a href="/weekly-smoke/">The Weekly Smoke</a></footer>
</body>
</html>
`);
  }

  const card = r => `<a class="card" href="${route(r)}">
  <img width="308" height="308" src="${photo(r)}" loading="lazy" alt="">
  <div><small>${Object.keys(r.preset.items).length} ingredients</small><h3>${esc(r.name)} <span aria-hidden="true">→</span></h3></div>
</a>`;
  const groupId = group => group.toLowerCase().replace(/[^a-z]+/g, "-");
  const title = "Dry Rub & Seasoning Recipes";
  const description = "Make your own BBQ rubs and spice blends by weight. Pick a recipe, scale the batch and fine-tune the salt, heat or sweetness in PitBlend.";
  page({
    url: hub, title, description, cover: entries[0],
    schema: {
      "@type": "ItemList", name: title, numberOfItems: entries.length,
      itemListElement: entries.map((r, i) => ({ "@type": "ListItem", position: i + 1, url: site + route(r) }))
    },
    body: `<div class="intro">
  <small>${entries.length} base recipes</small>
  <h1>Dry Rub &amp; Seasoning Recipes</h1>
  <p>${esc(description)}</p>
  <nav class="jump" aria-label="Recipe groups">${groups.map(group => `<a href="#${groupId(group)}">${esc(group)} ↓</a>`).join("")}</nav>
</div>
${groups.map(group => `<section id="${groupId(group)}">
  <h2>${esc(group)}</h2>
  <div class="grid">${entries.filter(r => r.group === group).map(card).join("\n")}</div>
</section>`).join("\n")}`
  });

  for (const r of entries) {
    const { id, items, name } = r.preset;
    const weights = Object.entries(items).sort((a, b) => b[1] - a[1]);
    const steps = [
      ["Weigh the ingredients", "Start with a dry bowl on a digital scale. Weigh each dry ingredient separately, resetting the scale to zero between additions."],
      ["Mix the blend", r.mix],
      ["Put it to work", r.use]
    ];
    const customize = `<a class="customize" data-recipe="${id}" data-placement="recipe_page" href="/?recipe=${id}&amp;grams=100#builder">Customize in PitBlend <span aria-hidden="true">→</span></a>`;
    const related = entries.filter(other => other.group === r.group && other !== r);
    page({
      url: route(r), title: r.name + " Recipe", current: r.name, description: r.intro, cover: r,
      schema: {
        "@type": "Recipe", name: r.name, url: site + route(r), description: r.intro, image: site + photo(r),
        author: { "@type": "Organization", name: "PitBlend", url: site + "/" },
        recipeCategory: "Seasoning", recipeYield: "100 g",
        recipeIngredient: weights.map(([k, pct]) => `${pct} g ${ingredients[k].name}`),
        recipeInstructions: steps.map(([name, text]) => ({ "@type": "HowToStep", name, text }))
      },
      body: `<article>
  <div class="hero">
    <div>
      <small>${esc(r.group)} · ${weights.length} ingredients</small>
      <h1>${esc(r.name)}</h1>
      <p>${esc(r.intro)}</p>
      ${customize}
      <div class="hint">Opens ${esc(name)} · <span data-yield>100 g</span> batch</div>
    </div>
    <img width="308" height="308" fetchpriority="high" src="${photo(r)}" alt="${esc(r.alt)}">
  </div>
  <div class="method">
    <section class="ingredients">
      <h2>Ingredients</h2>
      <div class="sizes" role="group" aria-label="Batch size" hidden>
        ${[50, 100, 200].map(g => `<button type="button" data-grams="${g}" aria-pressed="${g === 100}">${g} g</button>`).join("")}
      </div>
      <table>
        <caption aria-live="polite">Makes <span data-yield>100 g</span> of seasoning</caption>
        <thead><tr><th scope="col">Ingredient</th><th scope="col">Weight</th></tr></thead>
        <tbody>
${weights.map(([k, pct]) => `          <tr><th scope="row"><a href="/ingredients/${slugs[k]}/">${esc(ingredients[k].name)}</a></th><td data-pct="${pct}">${pct} g</td></tr>`).join("\n")}
        </tbody>
      </table>
      <p class="hint"><a id="scale-rub" href="/guides/bbq-rub-calculator/#recipe=${id}&amp;grams=100">Scale this blend by meat weight or jar size →</a></p>
      <p class="hint">For amounts below your scale’s resolution, use a larger batch or a <a href="/guides/spice-scales/">finer scale</a>.</p>
    </section>
    <section>
      <h2>How to make it</h2>
      <ol>${steps.map(([title, text]) => `<li><h3>${esc(title)}</h3>${esc(text)}</li>`).join("\n")}</ol>
      <aside><small>Make it yours</small><p>${esc(r.tip)}</p>${customize}</aside>
    </section>
  </div>
</article>${hankArticles(id)}
<section class="more"><h2>Try another blend</h2>
  <div class="grid">${related.slice(0, 3).map(card).join("\n")}</div>
  <a href="/recipes/">Browse all recipes →</a>
</section>`
    });
  }
  return routes;
};
