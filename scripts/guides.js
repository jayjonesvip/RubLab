const fs = require('node:fs');
const recipeNotes = require('./recipe-notes');
const navigation = require('./site-header');
const origin = 'https://pitblend.com';
const esc = text => text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const notes = fs.readFileSync(__dirname+'/field-notes.txt','utf8').trim().split(/\r?\n/).map(line=>{
  const [slug,title,preset,intro,step,a,next,b,related,key] = line.split('|');
  return {slug,title,preset,intro,step,a,next,b,related,key};
});
const link = n => `<a href="/guides/${n.slug}/">${esc(n.title)}</a>`;
function page(route,title,description,body,calculator){
  const crumbs = [['PitBlend','/'],['Field guides','/guides/']];
  const heading = calculator ? 'BBQ Rub Calculator' : title;
  if(route!='/guides/') crumbs.push([heading,route]);
  const schema = {'@context':'https://schema.org','@type':'BreadcrumbList',
    itemListElement:crumbs.map(([name,url],i)=>({'@type':'ListItem',position:i+1,name,item:origin+url}))};
  fs.mkdirSync('.'+route,{recursive:true});
  fs.writeFileSync('.'+route+'index.html',`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | PitBlend</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${origin+route}">
<link rel="icon" href="/assets/favicon-32.png">
<link rel="stylesheet" href="/assets/field.css">
${navigation.styles}
<script type="application/ld+json">${JSON.stringify(schema)}</script>
${calculator ? calculator.head + '\n<script defer src="/assets/rub-calculator.js"></script>' : '<script defer src="/assets/field.js"></script>'}
<script defer src="/assets/analytics.js"></script></head>
<body>
${navigation.header}
<main><nav aria-label="Breadcrumb">${crumbs.map(([name,url])=>url===route?esc(name):`<a href="${url}">${name}</a>`).join(' / ')}</nav>
<header>${calculator ? '' : '<small>PITBLEND &nbsp; / &nbsp; FIELD NOTES</small>'}<h1>${esc(heading)}</h1><p>${esc(calculator ? 'Pick a blend and enter your meat weight or batch size. Get every spice in grams and ounces, free.' : description)}</p></header>
${body}
<footer>${calculator ? '' : '<a href="/guides/bbq-rub-calculator/">BBQ rub calculator</a> · '}<a href="/recipes/">All rub &amp; seasoning recipes</a> · <a href="/assets/pitblend-reference.txt" download>Download seasoning cheat sheet</a> · <a href="/weekly-smoke/">The Weekly Smoke</a> · <a href="/products/">Gear guide</a></footer>
</main></body></html>\n`);
}
module.exports = function(ingredients,recipes,products,slugs){
  const routes=['/guides/'];
  const articles = require('../articles/index.json').filter(a=>a.path.startsWith('/articles/'));
  const reading = articles.map(a=>`<a href="${esc(a.path)}">${esc(a.title)}</a>`).join('');
  page(routes[0],'BBQ rub calculators and field guides','Choose a cut, plan a batch or compare tools. Explore the calculators and read up on seasoning techniques.',
    ['Start with the meat','Mix and measure','Store and share'].map((title,i)=>`<h2>${title}</h2><div class="grid">${notes.filter(n=>(i===0?notes.indexOf(n)<6:i===2?['rub-storage','rub-gifts','spice-jars'].includes(n.slug):notes.indexOf(n)>=6&&!['rub-storage','rub-gifts','spice-jars'].includes(n.slug))).map(link).join('')}</div>`).join('')+
    `<h2>Seasoning tips &amp; techniques</h2><div class="grid">${reading}</div>`);
  for(const n of notes){
    const recipe=recipes.find(r=>r.id==='base_'+n.preset);
    const route='/guides/'+n.slug+'/';
    routes.push(route);
    if(n.slug==='bbq-rub-calculator'){
      const calculator = require('./rub-calculator')({recipes,recipe,ingredients,slugs,esc,note:n,origin,route});
      page(route,n.title,n.intro,calculator.body,calculator);
      continue;
    }
    const ing=ingredients[n.key];
    const jar=['spice-jars','rub-gifts','rub-storage'].includes(n.slug);
    const product=products.find(p=>p.slug==='spice-jars-for-seasoning-blends'&&!p.pendingReview);
    const target=jar&&product?product.affiliateUrl:ing.affiliateLink;
    const byWeight=n.slug==='rub-per-pound';
    page(route,n.title,n.intro,`<h2>${n.step}</h2><p>${n.a}</p>
<section><small>WEIGHT CALCULATOR</small><h2>${esc(recipe.name)}</h2>
<p><a href="/recipes/${recipeNotes[recipe.id].slug}/">See the full recipe and mixing tips →</a></p>
${byWeight?'<label>Meat (lb) <input id="lb" type="number" min="0.01" step="any" value="8"></label> <label>Rub (g/lb) <input id="rate" type="number" min="0.01" step="any" value="4"></label>':'<label>Batch (g) <input id="grams" type="number" min="0.01" step="any" value="50"></label>'}
<p id="result" role="status">${byWeight?32:50} g batch</p>
<table><thead><tr><th>Ingredient</th><th>Share</th><th>Grams</th></tr></thead><tbody>
${Object.entries(recipe.items).map(([k,v])=>`<tr><td><a href="/ingredients/${slugs[k]}/">${esc(ingredients[k].name)}</a></td><td>${v}%</td><td data-pct="${v}">${+(v*(byWeight?32:50)/100).toFixed(3)}</td></tr>`).join('\n')}
</tbody></table>
<a class="cta" data-recipe="${recipe.id}" data-placement="field_guide" href="/?recipe=${recipe.id}&amp;grams=${byWeight?32:50}#builder">Customize ${byWeight?32:50} g in the builder →</a>
<p>The builder accepts batches from 1 g. Opening a preset previews the mix before you edit it.</p></section>
<h2>${n.next}</h2><p>${n.b}</p>
<aside>As an Amazon Associate I earn from qualifying purchases.<br><a href="${esc(target)}" data-item="${jar&&product?product.slug:n.key}" data-placement="${jar&&product?'product':'field_guide'}" rel="sponsored nofollow noopener" target="_blank">See ${jar&&product?'spice jars':esc(ing.name)} on Amazon (paid link) ↗</a></aside>
<p>Read next · ${link(notes.find(r=>r.slug===n.related))}</p>`);
  }
  return routes;
};
module.exports.gear=`<section class="card"><h2>Choose gear by task</h2>
<p>These suggestions use catalog descriptions. We haven’t tested these products. Check the exact model and fuel type before ordering.</p>
<h3>First seasoning kit</h3><p>Start with a dry bowl, a spoon, a scale and a jar you already own. Try a <a href="/guides/make-a-rub/">20 g trial</a> before buying bulk spices.</p>
<h3 id="grinding">Grinding spices</h3><p>For small amounts of pepper, a hand mill lets you adjust coarseness. For larger batches, look for a dedicated grinder with a removable cup to keep spice aromas out of coffee.</p>
<h3>Measuring and weighing</h3><p>Check minimum load, bowl capacity and display increments with the <a href="/guides/spice-scales/">scale guide</a>.</p>
<h3>Mixing and storage</h3><p>Use a wide bowl for folding in herbs. <a href="/guides/spice-jars/">Measure shaker capacity</a> with your blend before ordering matching jars.</p>
<h3>Smoking and grilling</h3><p>Compare a portable pellet cooker for wood smoke with a gas grill for direct heat. For temperature checks, compare an instant-read probe for spot checks with a leave-in thermometer for long cooks.</p>
<h3>Bottling and gifting</h3><p>A wide funnel helps coarse pepper flow. <a href="/guides/rub-gifts/">Plan a three-jar set</a> and label each blend.</p></section>`;
