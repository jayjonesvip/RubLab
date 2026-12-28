// Run from the repository root with Node 22+. No browser or external requests.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const ingredients = require("../ingredients.json");
const presets = require("../recipes/index.json").map(file => require("../recipes/" + file));
const read = file => fs.readFileSync(file, "utf8");

const site = "https://pitblend.com";
// Check the archive list directly, even before the draft job rebuilds the sitemap.
for(const {path} of require("../articles/index.json").filter(a=>a.path.startsWith("/weekly-smoke/"))){
  const html=read("."+path+"index.html");
  const image=site+path+"share.jpg";
  for(const field of ['property="og:image"', 'name="twitter:image"']){
    assert.equal(html.split(field).length,2,path);
    assert.ok(html.includes('<meta '+field+' content="'+image+'">'),path);
  }
  assert.ok(html.includes('name="twitter:card" content="summary_large_image"'),path);
  if(path!=="/weekly-smoke/"){
    const article=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal([article.image].flat()[0],image,path);
  }
  const jpg=fs.readFileSync("."+path+"share.jpg");
  const frame=jpg.indexOf(Buffer.from([0xff,0xc0]));
  assert.ok(jpg.readUInt16BE(0)===0xffd8 && frame>0 && jpg.readUInt16BE(jpg.length-2)===0xffd9,path);
  assert.equal(jpg.readUInt16BE(frame+5),630,path);
  assert.equal(jpg.readUInt16BE(frame+7),1200,path);
}
const pages = [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
// Check the public recipe catalog against the same JSON the builder loads.
const graph = html => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
const catalog = read("recipes/index.html");
const list = graph(catalog).find(node => node["@type"] === "ItemList");
assert.equal(list.itemListElement.length, presets.length);
assert.ok(read("index.html").includes('href="/recipes/"'));
assert.equal(pages.filter(url => url === site + "/recipes/").length, 1);
const notes = require("./recipe-notes");
const calculatorPath = "/guides/bbq-rub-calculator/";
const calculator = read("." + calculatorPath + "index.html");
const formulas = JSON.parse(calculator.match(/<script type="application\/json" id="formulas">([\s\S]+?)<\/script>/)[1]);
assert.equal(formulas.length, presets.length);
assert.ok(read("index.html").includes(`href="${calculatorPath}"`));
assert.ok(calculator.includes('<h1>BBQ Rub Calculator</h1>'));
for (const { id, items } of presets) {
  const formula = formulas.find(f => f.id === id);
  assert.equal(formula?.slug, notes[id].slug, id);
  assert.deepEqual(formula.rows.map(r => [r.name, r.pct]),
    Object.entries(items).map(([k, pct]) => [ingredients[k].name, pct]), id);
  assert.ok(formula.rows.every(r => fs.existsSync("./ingredients/" + r.slug + "/index.html")), id);
  const recipe = read("recipes/" + formula.slug + "/index.html");
  assert.ok(recipe.includes(`href="${calculatorPath}#recipe=${id}&amp;grams=100"`), id);
}
// A column links to both recipes even when the featured swap only borrows
// one ingredient. Preserve its original pairing as the rotation changes.
const issues = require("../weekly-smoke/issues.json");
const specials = require("../articles/index.json").filter(a => a.specialEdition && a.path.startsWith("/weekly-smoke/"));
const smokeArchive = read("weekly-smoke/index.html");
const homepageFeature = read("index.html").split("<!-- smoke -->")[1].split("<!-- end smoke -->")[0];
assert.ok(homepageFeature.includes(`href="${issues[0].path}"`), "Latest Weekly Smoke on the homepage");
const related = new Map(presets.map(r => [r.id, []]));
for (const story of [...issues, ...specials]) {
  assert.ok(smokeArchive.includes(`href="${story.path}"`), "Archive link to " + story.path);
  const article = read("." + story.path + "index.html");
  const ids = story.specialEdition ? [story.recipeId, ...(story.relatedRecipes || [])].filter(Boolean) : [story.recipeId, story.inspirationId];
  assert.equal(new Set(ids).size, ids.length, story.path);
  for (const id of ids) {
    assert.ok(related.has(id), story.path + " missing recipe " + id);
    assert.ok(article.includes(`href="/recipes/${notes[id].slug}/"`), story.path + " → " + id);
    if (!story.relatedRecipes?.includes(id)) {
      assert.ok(article.includes(`href="/?recipe=${id}&amp;grams=${story.batchGrams || 100}#builder"`), story.path + " → builder");
    }
    related.get(id).push(story.path);
  }
}
const descriptions = new Set();
for (const {id, items} of presets) {
  const route = "/recipes/" + notes[id].slug + "/";
  const url = site + route;
  assert.equal(pages.filter(page => page === url).length, 1, id);
  assert.ok(catalog.includes(`href="${route}"`), id);
  assert.ok(list.itemListElement.some(entry => entry.url === url), id);
  const html = read("." + route + "index.html");
  const linksToHank = [...html.matchAll(/<a class="story" href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(linksToHank.sort(), related.get(id).sort(), id);
  const schema = graph(html).find(node => node["@type"] === "Recipe");
  assert.equal(schema.url, url);
  assert.equal(schema.recipeYield, "100 g");
  assert.ok(!descriptions.has(schema.description), id);
  descriptions.add(schema.description);
  assert.ok(fs.existsSync("." + new URL(schema.image).pathname), id);
  const steps = schema.recipeInstructions;
  assert.ok(steps.length && steps.every(step => step["@type"] === "HowToStep" && step.text.trim()), id);
  const rows = [...html.matchAll(/<th scope="row"><a [^>]+>([^<]+)<\/a><\/th><td data-pct="([\d.]+)">([\d.]+) g<\/td>/g)];
  assert.deepEqual(rows.map(([,name,pct,g]) => {
    assert.equal(pct, g, id);
    return g + " g " + name;
  }), schema.recipeIngredient, id);
  const expected = Object.entries(items).map(([key,pct]) => pct + " g " + ingredients[key].name);
  assert.deepEqual([...schema.recipeIngredient].sort(), expected.sort(), id);
  const links = html.match(/<a class="customize"[^>]*>/g);
  assert.ok(links?.length && links.every(tag => tag.includes(`href="/?recipe=${id}&amp;grams=100#builder"`)), id);
}
const titles = new Set();
const navigation = require("./site-header");
for (const route of ["/", calculatorPath, "/recipes/", "/ingredients/", "/guides/", "/weekly-smoke/", "/products/", "/#builder"]) {
  assert.ok(navigation.header.includes(`href="${route}"`), "Navigation link to " + route);
}
for (const url of [...new Set([...pages, site + "/facebook-privacy/"])]) {
  const html = read("." + new URL(url).pathname + "index.html").replace(/\r\n/g, "\n");
  assert.equal(html.split(navigation.header).length, 2, "Shared header on " + url);
  assert.equal(html.split(navigation.styles).length, 2, "Header styles on " + url);
}
for (const url of pages) {
  const file = "." + new URL(url).pathname + "index.html";
  const html = read(file);
  assert.ok(html.includes(`rel="canonical" href="${url}"`), file);
  assert.equal(html.match(/src="\/?assets\/analytics.js"/g)?.length, 1, file);
  const title = html.match(/<title>(.+?)<\/title>/)?.[1];
  assert.ok(title && !titles.has(title), file);
  titles.add(title);
  assert.match(html, /<meta name="description" content="[^"]+"/, file);
  for (const [,data] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    JSON.parse(data);
  }
  for (const [tag, href] of html.split("<script>")[0].matchAll(/<a\b[^>]*?href="([^"]+)"[^>]*>/g)) {
    const target = new URL(href.replaceAll("&amp;", "&"), url);
    if (target.origin === site) {
      const local = "." + target.pathname + (target.pathname.endsWith("/") ? "index.html" : "");
      assert.ok(fs.existsSync(local), file + " → " + href);
      const id = target.searchParams.get("recipe");
      if (id) {
        assert.ok(presets.some(recipe => recipe.id === id), href);
        assert.ok(tag.includes(`data-recipe="${id}"`), href);
      }
    } else if (target.hostname === "amzn.to" || target.hostname === "link.amazon") {
      assert.ok(tag.includes("sponsored") && tag.includes("data-item=") && tag.includes("data-placement="), tag);
    }
  }
}

// Execute the actual inline app in isolation. Skip DOM initialization and
// provide only the registration methods used by its top-level listeners.
const app = read("index.html").split("<script>").at(-1).split("</script>")[0];
const stub = { addEventListener() {} };
const context = vm.createContext({
  URLSearchParams,
  document: { ...stub, getElementById: () => stub, querySelector: () => stub },
  ingredients
});
vm.runInContext(app.replace(/\ninit\(\);/, `
  INGREDIENTS = normalizeIngredientLibrary(ingredients);
  globalThis.inspectMix = (items, balance) => {
    blend = normalizeBlendPercentages(items, balance);
    const profile = computeFlavorProfile();
    const scores = computeMeatScores(profile);
    return JSON.stringify({blend, total: totalPercent(), profile, summary: generateSummary(profile),
      style: computeStyleMatch(profile).label,
      pairs: Object.keys(scores).sort((a,b) => scores[b] - scores[a]).slice(0,3)});
  };
  globalThis.fallback = JSON.stringify(SEED_BASE_RECIPES);
  globalThis.library = JSON.stringify(SEED_INGREDIENTS);
  globalThis.share = makeBlendLink;
  globalThis.openShared = hash => JSON.stringify(parseBlendLink(hash));
`), context);
const snapshot = {name:"Jay’s #1 & 🔥", grams:134.7, unit:"volume", items:{paprika:33.3,kosherSalt:40.1,cumin:0}};
const shared = new URL(context.share({...snapshot,notes:"private",author:"private",pantry:"private",id:"private"}));
assert.equal(shared.origin,site);
assert.equal(shared.search,"");
assert.ok(!shared.href.includes("private"));
assert.deepEqual(JSON.parse(context.openShared(shared.hash)),snapshot);
for(const mix of ["","paprika:0","__proto__:5","paprika:100.1","cumin:1,cumin:2","unknown:10","thyme:NaN","thyme:-1","thyme:0.01"]){
  assert.equal(context.openShared("#blend=1&g=100&mix="+mix),"null",mix);
}
assert.equal(context.openShared("#blend=1&g=Infinity&mix=cumin:10"),"null");
assert.equal(context.openShared("#blend=2&g=100&mix=cumin:10"),"null");
const inspect = (items, balance = false) => JSON.parse(context.inspectMix(items, balance));
const fallback = JSON.parse(context.fallback);
assert.deepEqual(JSON.parse(context.library), ingredients);
const expected = {
  base_texas_brisket: "brisket", base_sweet_rib: "porkRibs", base_spicy_chicken: "chicken",
  base_seafood_spice: "seafood", base_poultry_seasoning: "turkey", base_lemon_pepper_seasoning: "seafood"
};
for (const recipe of presets) {
  const {id, items} = recipe;
  const copy = {name:recipe.name, items, grams:113.4, unit:"grams"};
  assert.deepEqual(JSON.parse(context.openShared(new URL(context.share(copy)).hash)),copy,id);
  const result = inspect(items, true);
  assert.deepEqual(fallback.find(r => r.id === id)?.items, items, id);
  assert.deepEqual(result.blend, items, id);
  assert.equal(result.total, 100, id);
  for (const [dim, score] of Object.entries(result.profile)) {
    const sum = Object.entries(items).reduce((n,[key,pct]) => n + pct * ingredients[key].flavor[dim], 0);
    assert.equal(score, Math.round(sum / 10 + 1e-9) / 10, id + " " + dim);
  }
  if (expected[id]) assert.ok(result.pairs.includes(expected[id]), id + " " + result.pairs);
  assert.doesNotMatch(result.summary, /undefined|NaN|Balance to/);
  console.log(id, result.style, result.pairs.join(", "));
}
for (const [key, ingredient] of Object.entries(ingredients)) {
  assert.deepEqual(inspect({[key]:100}).profile, ingredient.flavor, key);
}
assert.deepEqual(inspect({kosherSalt:25, blackPepper:25}).profile, inspect({kosherSalt:50, blackPepper:50}).profile);
assert.equal(inspect({blackPepper:49.9, paprika:40.6, thyme:5.3}, true).total, 100);
assert.equal(inspect({}).total, 0);
assert.match(inspect({carolinaReaperPowder:0.1, paprika:99.9}).summary, /Reaper/);
console.log(`Checked ${pages.length} pages, ${presets.length} recipes and ${Object.keys(ingredients).length} ingredients.`);
