const fs = require("fs");
const path = require("path");
const navigation = require("./site-header");

const SITE_URL = "https://pitblend.com";
const ROOT = path.resolve(__dirname, "..");
const INGREDIENTS_PATH = path.join(ROOT, "ingredients.json");
const RECIPES_INDEX_PATH = path.join(ROOT, "recipes", "index.json");
const ARTICLES_INDEX_PATH = path.join(ROOT, "articles", "index.json");
const PRODUCTS_PATH = path.join(ROOT, "products.json");
const INGREDIENTS_DIR = path.join(ROOT, "ingredients");
const PRODUCTS_DIR = path.join(ROOT, "products");
const SITEMAP_PATH = path.join(ROOT, "sitemap.xml");

const FLAVOR_LABELS = {
  salt: "Salt",
  sweet: "Sweet",
  heat: "Heat",
  pepper: "Pepper",
  garlic: "Garlic",
  smoke: "Smoke",
  savory: "Savory",
  herb: "Herb",
  earthy: "Earthy",
  bark: "Bark",
  color: "Color"
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function normalizeNewlines(value) {
  return String(value).replace(/\r\n/g, "\n");
}

function writeFileIfChanged(filePath, content) {
  if (fs.existsSync(filePath)) {
    const current = fs.readFileSync(filePath, "utf8");
    if (normalizeNewlines(current) === normalizeNewlines(content)) return;
  }
  fs.writeFileSync(filePath, content, "utf8");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  }[ch]));
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#96;");
}

function slugify(value) {
  return String(value || "")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function sentence(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  return /[.!?]$/.test(text) ? text : text + ".";
}

function recipeSlug(recipe) {
  return slugify(recipe.name || recipe.id || "recipe");
}

function loadRecipes() {
  if (!fs.existsSync(RECIPES_INDEX_PATH)) return [];
  const filenames = readJson(RECIPES_INDEX_PATH);
  return filenames
    .map(filename => {
      try {
        return readJson(path.join(ROOT, "recipes", filename));
      } catch (error) {
        return null;
      }
    })
    .filter(recipe => recipe && recipe.name && recipe.items);
}

function loadArticles() {
  if (!fs.existsSync(ARTICLES_INDEX_PATH)) return [];
  const entries = readJson(ARTICLES_INDEX_PATH);
  if (!Array.isArray(entries)) return [];

  return entries
    .map(entry => {
      if (typeof entry === "string") return { path: entry };
      if (entry && typeof entry === "object") return entry;
      return null;
    })
    .filter(entry => entry && typeof entry.path === "string" && entry.path.startsWith("/"))
    .map(entry => ({
      path: entry.path.endsWith("/") ? entry.path : `${entry.path}/`,
      recipe: entry.recipe,
      changefreq: entry.changefreq || "monthly",
      priority: entry.priority || "0.6"
    }));
}

function loadProducts() {
  if (!fs.existsSync(PRODUCTS_PATH)) return [];
  const entries = readJson(PRODUCTS_PATH);
  if (!Array.isArray(entries)) return [];

  return entries
    .filter(product => product && product.title && product.affiliateUrl)
    .map(product => {
      const categories = Array.isArray(product.categories) && product.categories.length
        ? product.categories
        : [product.category || "Grill Gear"];
      return {
        ...product,
        slug: product.slug || slugify(product.title),
        categories,
        category: categories[0],
        description: product.description || "Recommended outdoor cooking gear for BBQ and seasoning prep.",
        imageUrl: product.imageUrl || null,
        changefreq: product.changefreq || "monthly",
        priority: product.priority || "0.5"
      };
    })
    .filter(product => product.slug);
}

function buildSlugMap(ingredients) {
  const used = new Set();
  const map = {};
  Object.entries(ingredients).forEach(([key, ingredient]) => {
    let baseSlug = slugify(ingredient.name || key);
    if (!baseSlug) baseSlug = slugify(key);
    let slug = baseSlug;
    if (used.has(slug)) slug = `${baseSlug}-${slugify(key)}`;
    used.add(slug);
    map[key] = slug;
  });
  return map;
}

function dominantFlavorText(flavor = {}) {
  const top = Object.entries(flavor)
    .filter(([key]) => key in FLAVOR_LABELS && key !== "bark" && key !== "color")
    .sort((a, b) => Number(b[1] || 0) - Number(a[1] || 0))
    .slice(0, 3)
    .filter(([, value]) => Number(value) > 0)
    .map(([key]) => FLAVOR_LABELS[key].toLowerCase());

  if (top.length === 0) return "It is mostly neutral in the flavor model.";
  if (top.length === 1) return `It mainly contributes ${top[0]}.`;
  return `It mainly contributes ${top.slice(0, -1).join(", ")} and ${top[top.length - 1]}.`;
}

// Keep the guide's initial recipe useful without JS and in sync with the builder.
function updateGuideRecipe(article, recipe, ingredients) {
  const file = path.join(ROOT, article.path, "index.html");
  const source = fs.readFileSync(file, "utf8");
  const block = /<!-- guide-recipe -->[\s\S]*?<!-- end guide-recipe -->/;
  if (!recipe || !block.test(source)) throw new Error(`Missing recipe or card in ${file}`);
  const rows = Object.entries(recipe.items).map(([key, percent]) => {
    const { name, affiliateLink } = ingredients[key];
    const shop = affiliateLink
      ? `<a href="${escapeAttr(affiliateLink)}" aria-label="Shop ${escapeAttr(name)} on Amazon" data-item="${escapeAttr(key)}" data-placement="guide" target="_blank" rel="noopener sponsored nofollow">Amazon (paid link) ↗</a>`
      : "<span></span>";
    return `        <li><span>${escapeHtml(name)}</span><span data-percent="${percent}">${percent / 2} g</span>${shop}</li>`;
  });
  const id = escapeAttr(recipe.id);
  const card = `<!-- guide-recipe -->
    <section class="guide-recipe" aria-labelledby="rub-heading">
      <p class="eyebrow">Mix your own rub</p>
      <h2 id="rub-heading">${escapeHtml(recipe.name)}</h2>
      <div class="portions" role="group" aria-label="Rub batch size" hidden>
        <span>Batch size</span>
        <button type="button" data-grams="25" aria-pressed="false">25 g</button>
        <button type="button" data-grams="50" aria-pressed="true">50 g</button>
        <button type="button" data-grams="100" aria-pressed="false">100 g</button>
      </div>
      <ul aria-live="polite">
${rows.join("\n")}
      </ul>
      <small>As an Amazon Associate I earn from qualifying purchases.</small>
      <a class="btn" data-placement="guide" data-recipe="${id}" href="/?recipe=${id}&amp;grams=50#builder">Customize this rub →</a>
    </section>
    <!-- end guide-recipe -->`;
  writeFileIfChanged(file, source.replace(block, () => card));
}


function pageShell({ title, description, canonicalPath, body, extraStyles = "" }) {
  const canonical = `${SITE_URL}${canonicalPath}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeAttr(description)}">
<link rel="canonical" href="${canonical}">
<link rel="icon" type="image/png" sizes="512x512" href="/assets/pitblend-icon.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<style>
:root{color-scheme:dark;--bg:#121212;--panel:#1a1a1a;--panel2:#202020;--line:#35312d;--text:#f2eee9;--muted:#b8aaa0;--faint:#8f8278;--accent:#f05a28;--good:#d7b06a}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font-family:Inter,Arial,sans-serif;line-height:1.5}
a{color:inherit}
.wrap{width:min(1040px,calc(100% - 32px));margin:0 auto}
main{padding:42px 0 56px}
.eyebrow{color:var(--accent);text-transform:uppercase;letter-spacing:.12em;font-size:.74rem;font-weight:800;margin:0 0 10px}
h1{font-family:Georgia,serif;font-size:clamp(2.1rem,5vw,4rem);line-height:.98;margin:0 0 14px}
.lead{font-size:1.1rem;color:var(--muted);max-width:760px;margin:0 0 28px}
.grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(280px,.8fr);gap:22px;align-items:start}
@media(max-width:820px){.grid{grid-template-columns:1fr}.grid aside{grid-row:1}}
.card{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:22px}
.card h2{font-size:1rem;text-transform:uppercase;letter-spacing:.08em;margin:0 0 14px;color:var(--good)}
.meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:22px}
@media(max-width:560px){.meta{grid-template-columns:1fr}}
.meta div{background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:12px}
.label{display:block;color:var(--faint);font-size:.72rem;text-transform:uppercase;letter-spacing:.08em;font-weight:800;margin-bottom:2px}
.bars{display:grid;gap:10px}
.bar{display:grid;grid-template-columns:78px 1fr 28px;gap:10px;align-items:center;color:var(--muted);font-size:.88rem}
.track{height:9px;border-radius:999px;background:#2d2a27;overflow:hidden}
.fill{height:100%;background:linear-gradient(90deg,#c7451b,var(--accent))}
.recipes{display:flex;flex-wrap:wrap;gap:8px}
.pill{display:inline-flex;border:1px solid var(--line);background:var(--panel2);border-radius:999px;padding:7px 10px;color:var(--muted);font-size:.84rem;text-decoration:none}
.btn{display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--accent);background:var(--accent);color:#170d08;text-decoration:none;border-radius:6px;padding:10px 13px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;font-size:.78rem}
.muted{color:var(--muted)}
.recipes a:hover,.recipes a:focus-visible{color:var(--text);border-color:var(--accent)}
.disclosure{color:var(--muted);font-size:.78rem;margin-top:12px}
.list{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}
.ingredient-link{display:block;text-decoration:none;background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:14px}
.ingredient-link strong{display:block;margin-bottom:3px}
.ingredient-link span{color:var(--muted);font-size:.86rem}
</style>${extraStyles}
${navigation.styles}
<script defer src="/assets/analytics.js"></script>
</head>
<body>
${navigation.header}
${body}
</body>
</html>
`;
}

function ingredientPage(key, ingredient, slug, recipesUsingIngredient) {
  const productUrl = ingredient.affiliateLink || "";
  const example = recipesUsingIngredient[0];
  const usage = example
    ? `Try ${example.items[key]} g per 100 g in ${example.name} and adjust the recipe by weight.`
    : "See its flavor profile and estimated grams per tablespoon for homemade rubs.";
  const description = `${ingredient.name} in spice blends. ${sentence(ingredient.desc)} ${usage}`;
  const flavorRows = Object.entries(FLAVOR_LABELS).map(([keyName, label]) => {
    const value = Math.max(0, Math.min(10, Number(ingredient.flavor?.[keyName] || 0)));
    return `<div class="bar"><span>${escapeHtml(label)}</span><div class="track"><div class="fill" style="width:${value * 10}%"></div></div><strong>${value}</strong></div>`;
  }).join("\n");
  const recipeLinks = recipesUsingIngredient.length
    ? recipesUsingIngredient.map(recipe => `<a class="pill" data-placement="ingredient" data-recipe="${escapeAttr(recipe.id)}" href="/?recipe=${encodeURIComponent(recipe.id)}#builder">${escapeHtml(recipe.name)} · ${recipe.items[key]}% →</a>`).join("\n")
    : `<p class="muted"><a href="/#builder">Build your own seasoning blend →</a></p>`;
  const productLink = productUrl
    ? `<a class="btn" data-placement="ingredient" data-item="${escapeAttr(key)}" href="${escapeAttr(productUrl)}" target="_blank" rel="noopener sponsored nofollow">View on Amazon (paid link) ↗</a><p class="disclosure">As an Amazon Associate I earn from qualifying purchases.</p>`
    : `<p class="muted"><a href="/ingredients/">Explore more seasonings →</a></p>`;

  const body = `<main class="wrap">
  <p class="eyebrow">${escapeHtml(ingredient.category || "Ingredient")}</p>
  <h1>${escapeHtml(ingredient.name)}</h1>
  <p class="lead">${escapeHtml(sentence(ingredient.desc))} ${escapeHtml(dominantFlavorText(ingredient.flavor))}</p>
  <div class="grid">
    <section class="card">
      <h2>Flavor Profile</h2>
      <div class="bars">${flavorRows}</div>
    </section>
    <aside class="card">
      <h2>Ingredient Details</h2>
      <div class="meta">
        <div><span class="label">Category</span>${escapeHtml(ingredient.category || "Ingredient")}</div>
        <div><span class="label">Density</span>${escapeHtml(ingredient.density || "1")} g/tbsp</div>
      </div>
      ${productLink}
    </aside>
    <section class="card">
      <h2>Customize a Recipe</h2>
${recipesUsingIngredient.length ? `      <p class="muted">Each percentage shows how much ${escapeHtml(ingredient.name.toLowerCase())} the recipe uses by weight.</p>` : ""}
      <div class="recipes">${recipeLinks}</div>
    </section>
  </div>
</main>`;

  return pageShell({
    title: `${ingredient.name} in Spice Blends – Flavor and Uses | PitBlend`,
    description,
    canonicalPath: `/ingredients/${slug}/`,
    body
  });
}

function ingredientIndexPage(ingredients, slugMap) {
  const links = Object.entries(ingredients)
    .sort((a, b) => a[1].name.localeCompare(b[1].name))
    .map(([key, ingredient]) => `<a class="ingredient-link" href="/ingredients/${slugMap[key]}/"><strong>${escapeHtml(ingredient.name)}</strong><span>${escapeHtml(ingredient.category || "Ingredient")} - ${escapeHtml(ingredient.desc || "")}</span></a>`)
    .join("\n");
  const body = `<main class="wrap">
  <p class="eyebrow">Ingredient Library</p>
  <h1>Seasoning Ingredient Flavor Profiles</h1>
  <p class="lead">Compare flavors and estimated weights per tablespoon. Pick a spice to see how much to use in a blend.</p>
  <section class="list">${links}</section>
</main>`;

  return pageShell({
    title: "Seasoning Ingredient Flavor Profiles | PitBlend",
    description: "Browse seasoning ingredients by flavor profile, category, description, and product links for building better BBQ rubs and spice blends.",
    canonicalPath: "/ingredients/",
    body
  });
}

function productPage(product) {
  const image = product.imageUrl
    ? `<img src="${escapeAttr(product.imageUrl)}" alt="${escapeAttr(product.imageAlt || product.title)}" style="display:block;max-width:100%;height:auto;border-radius:8px">`
    : "";
  const features = Array.isArray(product.features) && product.features.length
    ? `<ul>${product.features.map(feature => `<li>${escapeHtml(feature)}</li>`).join("\n")}</ul>`
    : "";
  const body = `<main class="wrap">
  <p class="eyebrow">${escapeHtml(product.category)}</p>
  <h1>${escapeHtml(product.title)}</h1>
  <p class="lead">${escapeHtml(sentence(product.description))}</p>
  <div class="grid">
${image ? `    <section class="card">${image}</section>` : ""}
    <aside class="card">
      <h2>Product Details</h2>
      <div class="meta">
        <div><span class="label">Category</span>${escapeHtml(product.category)}</div>
        <div><span class="label">Type</span>${escapeHtml(product.productType || "Gear")}</div>
      </div>
      <div class="recipes" style="margin-bottom:18px">${product.categories.map(category => `<span class="pill">${escapeHtml(category)}</span>`).join("\n")}</div>
      ${product.pendingReview ? "<p>We’re checking this listing. Browse the equipment guide instead.</p>" : `<a class="btn" data-placement="product" data-item="${escapeAttr(product.slug)}" href="${escapeAttr(product.affiliateUrl)}" target="_blank" rel="noopener sponsored nofollow">View on Amazon ↗</a>
      <p class="disclosure">As an Amazon Associate I earn from qualifying purchases.</p>`}
    </aside>
${features ? `    <section class="card"><h2>What to consider</h2>${features}</section>` : ""}
  </div>
</main>`;

  return pageShell({
    title: `${product.title} | PitBlend Gear Picks`,
    description: `${product.title}. ${sentence(product.description)} Browse PitBlend BBQ, grilling, smoker, and seasoning gear picks.`,
    canonicalPath: `/products/${product.slug}/`,
    body
  });
}

function productIndexPage(products) {
  const links = products.filter(p => !p.pendingReview)
    .sort((a, b) => a.title.localeCompare(b.title))
    .map(product => {
      const photo = product.cardImageUrl || product.imageUrl;
      return `<a class="gear-card" href="/products/${product.slug}/">
      ${photo ? `<img src="${escapeAttr(photo)}" alt="${escapeAttr(product.imageAlt || product.title)}">` : ""}
      <span class="eyebrow">${escapeHtml(product.category)}</span>
      <h2>${escapeHtml(product.title)}</h2>
      <p>${escapeHtml(product.cardDescription || product.description)}</p>
      <strong>View details →</strong>
    </a>`;
    })
    .join("\n");
  const body = `<main class="wrap">
  <p class="eyebrow">Gear Picks</p>
  <h1>Backyard BBQ gear picks</h1>
  <p class="lead">From a quick Tuesday burger to an all-day smoke, here’s what we’d put to work.</p>
  <section class="hank-feature">
    <img src="/assets/hank-pepper-backyard.webp" width="116" height="116" alt="">
    <div>
      <span class="eyebrow">The Weekly Smoke · Special Edition</span>
      <h2>Hank’s backyard setup</h2>
      <p>Take a look at Hank’s natural gas Weber, his trusty Pit Boss pellet smoker and the seasoning he reaches for when dinner can’t wait.</p>
      <a class="hank-tour" href="/weekly-smoke/hanks-backyard-grilling-setup/">Take the backyard tour →</a>
    </div>
    <div class="hank-gear">
      <strong>Shop Hank’s gear on Amazon ↗</strong>
      <small>As an Amazon Associate I earn from qualifying purchases.</small>
      <a href="https://link.amazon/A080j0X2U" data-item="weber-spirit-e-425-natural-gas" data-placement="product" target="_blank" rel="noopener sponsored nofollow" aria-label="Shop Weber Spirit E-425 Natural Gas Grill on Amazon (opens in a new tab)" title="Shop Weber Spirit E-425 Natural Gas Grill on Amazon">
        <img src="/assets/products/weber-spirit-e425-natural-gas.png" alt="Weber Spirit E-425 Natural Gas Grill">
      </a>
      <a href="https://link.amazon/A0ewu17Ie" data-item="pit-boss-700fb2" data-placement="product" target="_blank" rel="noopener sponsored nofollow" aria-label="Shop Pit Boss 700FB2 on Amazon (opens in a new tab)" title="Shop Pit Boss 700FB2 on Amazon">
        <img src="/assets/products/pit-boss-700fb2.jpg" alt="Pit Boss 700FB2">
      </a>
      <a href="https://link.amazon/B0aLxxSA0" data-item="kinders-organic-the-blend" data-placement="ingredient" target="_blank" rel="noopener sponsored nofollow" aria-label="Shop Kinder’s Organic The Blend on Amazon (opens in a new tab)" title="Shop Kinder’s Organic The Blend on Amazon">
        <img src="/assets/products/kinders-organic-the-blend.jpg" alt="Kinder’s Organic The Blend">
      </a>
    </div>
  </section>
  <section class="list" aria-label="Browse gear">${links}</section>
  ${require("./guides.js").gear}
</main>`;

  return pageShell({
    title: "BBQ and Grilling Product Picks | PitBlend",
    description: "Compare grills and smokers for your next cook and find spice jars for homemade seasoning blends.",
    canonicalPath: "/products/",
    extraStyles: '\n<link rel="stylesheet" href="/assets/gear-picks.css">',
    body
  });
}

function writeSitemap(slugMap, articles, products, ingredients, recipes) {
  const ingredientUrls = Object.values(slugMap)
    .sort()
    .map(slug => `  <url>
    <loc>${SITE_URL}/ingredients/${slug}/</loc>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`)
    .join("\n");

  const articleUrls = articles
    .map(article => `  <url>
    <loc>${SITE_URL}${article.path}</loc>
    <changefreq>${article.changefreq}</changefreq>
    <priority>${article.priority}</priority>
  </url>`)
    .join("\n");

  const productIndexUrl = products.length ? `  <url>
    <loc>${SITE_URL}/products/</loc>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>` : "";

  const productUrls = products
    .map(product => `  <url>
    <loc>${SITE_URL}/products/${product.slug}/</loc>
    <changefreq>${product.changefreq}</changefreq>
    <priority>${product.priority}</priority>
  </url>`)
    .join("\n");

  const extra = require("./guides.js")(ingredients, recipes, products, slugMap);
  extra.push(...require("./recipe-pages.js")({
    root: ROOT, site: SITE_URL, recipes, ingredients, slugs: slugMap,
    write: writeFileIfChanged, esc: escapeHtml
  }));
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${SITE_URL}/ingredients/</loc>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
${extra.map(route => `  <url><loc>${SITE_URL}${route}</loc></url>`).join("\n")}
${ingredientUrls}
${articleUrls ? "\n" + articleUrls : ""}
${productIndexUrl ? "\n" + productIndexUrl : ""}
${productUrls ? "\n" + productUrls : ""}
</urlset>
`;
  writeFileIfChanged(SITEMAP_PATH, sitemap);
}

// Keep the standalone builder and hosted version on identical ingredient
// scores, densities, affiliate destinations and recipe percentages.
function updateBuilderSeeds(ingredients, recipes) {
  const file = path.join(ROOT, "index.html");
  const source = normalizeNewlines(fs.readFileSync(file, "utf8"));
  const inline = value => JSON.stringify(value).replace(/</g, "\\u003c");
  const library = Object.entries(ingredients).map(([key, ing]) => "  " + inline(key) + ": " + inline(ing));
  const presets = recipes.map(recipe => "  " + inline(recipe));
  const updated = source
    .replace(/const SEED_INGREDIENTS = \{[\s\S]*?\n\};/, () => "const SEED_INGREDIENTS = {\n" + library.join(",\n") + "\n};")
    .replace(/const SEED_BASE_RECIPES = \[[\s\S]*?\n\];/, () => "const SEED_BASE_RECIPES = [\n" + presets.join(",\n") + "\n];");
  writeFileIfChanged(file, updated);
}


// Keep the handwritten pages and archived columns in sync with the generated ones.
function refreshHeader(route) {
  const file = path.join(ROOT, route, "index.html");
  const source = normalizeNewlines(fs.readFileSync(file, "utf8"));
  const block = /<header class="pb-header">[\s\S]*?<\/header>/;
  if (!block.test(source)) throw Error("Missing site header in " + route);
  writeFileIfChanged(file, source.replace(block, () => navigation.header));
}

function main() {
  const ingredients = readJson(INGREDIENTS_PATH);
  const recipes = loadRecipes();
  const articles = loadArticles();
  const products = loadProducts();
  for(const url of [...Object.values(ingredients).map(i=>i.affiliateLink), ...products.map(p=>p.affiliateUrl)]){
    if(url && !/^https:\/\/amzn\.to\/[a-zA-Z0-9]+$/.test(url)) throw new Error("Review unexpected affiliate destination");
  }
  const slugMap = buildSlugMap(ingredients);
  updateBuilderSeeds(ingredients, recipes);
  refreshHeader("/");
  refreshHeader("/facebook-privacy/");

  fs.mkdirSync(INGREDIENTS_DIR, { recursive: true });
  writeFileIfChanged(path.join(INGREDIENTS_DIR, "index.html"), ingredientIndexPage(ingredients, slugMap));

  Object.entries(ingredients).forEach(([key, ingredient]) => {
    const slug = slugMap[key];
    const dir = path.join(INGREDIENTS_DIR, slug);
    const recipesUsingIngredient = recipes.filter(recipe => Object.prototype.hasOwnProperty.call(recipe.items, key));
    fs.mkdirSync(dir, { recursive: true });
    writeFileIfChanged(path.join(dir, "index.html"), ingredientPage(key, ingredient, slug, recipesUsingIngredient));
  });

  if (products.length) {
    fs.mkdirSync(PRODUCTS_DIR, { recursive: true });
    writeFileIfChanged(path.join(PRODUCTS_DIR, "index.html"), productIndexPage(products));
    products.forEach(product => {
      const dir = path.join(PRODUCTS_DIR, product.slug);
      fs.mkdirSync(dir, { recursive: true });
      writeFileIfChanged(path.join(dir, "index.html"), productPage(product));
    });
  }

  for (const article of articles) {
    refreshHeader(article.path);
    if (article.recipe) {
      updateGuideRecipe(article, recipes.find(recipe => recipe.id === article.recipe), ingredients);
    }
  }
  writeSitemap(slugMap, articles, products, ingredients, recipes);
  console.log(`Generated ${recipes.length} recipes, ${Object.keys(ingredients).length} ingredient pages, ${products.length} product pages and sitemap.xml`);
}

main();
