const notes = require("./recipe-notes");

// Publish a usable example in HTML and hydrate the controls from the same formulas.
module.exports = function calculator({ recipes, recipe, ingredients, slugs, esc, note, origin, route }) {
  const url = origin + route;
  const schema = {
    "@context": "https://schema.org", "@type": "WebApplication",
    name: "PitBlend BBQ Rub Calculator", url, description: note.intro,
    applicationCategory: "LifestyleApplication", operatingSystem: "Web browser",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }
  };
  const head = `<link rel="stylesheet" href="/assets/rub-calculator.css">
<meta property="og:title" content="${esc(note.title)} | PitBlend">
<meta property="og:description" content="${esc(note.intro)}">
<meta property="og:url" content="${url}">
<meta property="og:type" content="website">
<meta property="og:image" content="${origin}/assets/recipes/all-purpose-dry-rub.jpg">
<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>`;
  const blends = recipes.map(({ id, items }) => ({
    id, name: notes[id].name, slug: notes[id].slug,
    rows: Object.entries(items).map(([key, pct]) => ({ name: ingredients[key].name, slug: slugs[key], pct }))
  }));
  const initial = blends.find(b => b.id === recipe.id);
  const options = blends.map(b =>
    `<option value="${b.id}"${b === initial ? " selected" : ""}>${esc(b.name)}</option>`
  ).join("\n");
  const body = `<section class="planner" aria-label="Calculate your rub">
  <div class="choices">
    <div class="pick">
      <img id="dish" src="/assets/recipes/${initial.slug}.jpg" alt="" width="76" height="76">
      <div><small>BASE RECIPE</small><h2><a id="method" href="/recipes/${initial.slug}/"><span id="chosen">${esc(initial.name)}</span> ↗</a></h2></div>
    </div>
    <div id="controls" hidden>
      <label for="blend">Choose a seasoning</label>
      <select id="blend">${options}</select>
      <fieldset><legend>Calculate by</legend>
        <label><input type="radio" name="mode" value="batch" checked>Batch size</label>
        <label><input type="radio" name="mode" value="meat">Meat weight</label>
      </fieldset>
      <div id="batch-panel">
        <label for="grams">How much rub do you want?</label>
        <div class="amount"><input id="grams" type="number" value="50" min="0" step="any" inputmode="decimal">
          <select id="batch-unit" aria-label="Batch unit"><option value="g">grams</option><option value="oz">ounces</option></select>
        </div>
      </div>
      <div id="meat-panel" hidden>
        <label for="meat">How much meat are you cooking?</label>
        <div class="amount"><input id="meat" type="number" value="8" min="0" step="any" inputmode="decimal">
          <select id="meat-unit" aria-label="Meat unit"><option value="lb">pounds</option><option value="kg">kilograms</option></select>
        </div>
        <label id="rate-label" for="rate">Rub per pound (g)</label>
        <input id="rate" type="number" value="4" min="0" step="any" inputmode="decimal" aria-describedby="rate-help">
        <p id="rate-help">This is an example. Use the amount you like for this cut. <a href="#coating">Find your rate ↓</a></p>
      </div>
    </div>
    <noscript>Here’s a 50 g example. Enable JavaScript to change the blend or batch size.</noscript>
  </div>
  <div class="weights">
    <small>YOUR DRY RUB</small>
    <h2 id="result" role="status">50 g batch</h2>
    <div id="equivalent">1.764 oz by weight</div>
    <table aria-label="Spice weights"><thead><tr><th>Ingredient</th><th>Share</th><th>Grams</th><th>Oz</th></tr></thead>
      <tbody>${initial.rows.map(row => `<tr><td><a href="/ingredients/${row.slug}/">${esc(row.name)}</a></td><td>${row.pct}%</td><td data-pct="${row.pct}">${row.pct / 2}</td><td>${+(row.pct / 2 / 28.349523125).toFixed(3)}</td></tr>`).join("\n")}</tbody>
    </table>
    <a class="cta" data-recipe="${recipe.id}" data-placement="rub_calculator" href="/?recipe=${recipe.id}&amp;grams=50#builder">Customize 50 g in PitBlend →</a>
    <p>Change the ratio, check the flavor profile or print a recipe card in the builder. Each weight is rounded separately.</p>
  </div>
</section>
<script type="application/json" id="formulas">${JSON.stringify(blends).replaceAll("<", "\\u003c")}</script>
<div class="explain">
  <h2 id="coating">How much dry rub do I need per pound?</h2>
  <p>Weigh your shaker before and after seasoning. If you use 12 g on 3 lb of ribs, that’s 4 g per pound. At that rate, 8 lb takes 32 g of rub. A rack of ribs has more surface to cover than a compact roast of the same weight, so measure again when you switch cuts.</p>
  <p>Try that example with <a href="/recipes/sweet-rib-rub/">Sweet Rib Rub</a>. Brown sugar makes up 30% of the blend, so you’ll need 9.6 g of it. The kosher salt accounts for another 4.8 g. If the meat is already seasoned, you can lower the salt in the builder.</p>
  <h2>How do I scale a BBQ rub recipe?</h2>
  <p>Multiply the batch weight by each ingredient’s percentage and divide by 100. In <a href="/recipes/texas-brisket-rub/">Texas Brisket Rub</a>, black pepper is 40% of the blend. For a 75 g batch, weigh 30 g of pepper. Doubling the batch to 150 g takes 60 g of pepper.</p>
  <h2>${note.step}</h2><p>${note.a}</p>
  <h2>${note.next}</h2><p>${note.b}</p>
  <h2>More ways to plan your cook</h2>
  <p><a href="/guides/rub-per-pound/">Measure rub per pound</a> · <a href="/guides/scale-a-rub/">Fill multiple jars</a> · <a href="/guides/spice-scales/">Choose a scale</a></p>
  <aside>As an Amazon Associate I earn from qualifying purchases.<br><a href="${esc(ingredients[note.key].affiliateLink)}" data-item="${note.key}" data-placement="field_guide" rel="sponsored nofollow noopener" target="_blank">See sea salt on Amazon (paid link) ↗</a></aside>
</div>`;
  return { head, body };
};
