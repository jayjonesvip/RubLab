const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=file=>fs.readFileSync(file,'utf8');
const catalog = [
  ...Object.entries(require('../ingredients.json')).map(([id,x])=>[id,x.affiliateLink,false]),
  ...require('../products.json').map(x=>[x.slug,x.affiliateUrl,x.pendingReview])
];
test('affiliate inventory, disclosures and quarantine',()=>{
  const published=new Map();
  for(const [id,url,pending] of catalog){
    if(!url) continue;
    assert.match(url,/^https:\/\/amzn\.to\/[a-zA-Z0-9]+$/);
    if(!pending) published.set(id,url);
  }
  const seen=new Set();
  for(const [,path] of read('sitemap.xml').matchAll(/<loc>https:\/\/pitblend.com(.*?)<\/loc>/g)){
    const html=read('.'+path+'index.html');
    for(const [tag] of html.matchAll(/<a [^>]*href="https:\/\/amzn.to[^>]+>/g)){
      const key=tag.match(/data-item="([^"]+)"/)[1];
      assert.equal(tag.match(/href="([^"]+)"/)[1],published.get(key),path);
      assert.match(tag,/sponsored/);
      assert.match(html,/As an Amazon Associate I earn from qualifying purchases/);
      seen.add(key);
    }
  }
  assert.deepEqual(seen,new Set(published.keys()));
});
test('the backyard special keeps its three tracked Amazon links and photos outside weekly numbering',()=>{
  const path='/weekly-smoke/hanks-backyard-grilling-setup/';
  const html=read('.'+path+'index.html');
  assert.ok(read('weekly-smoke/index.html').includes(path));
  assert.ok(!read('weekly-smoke/issues.json').includes(path));
  assert.ok(read('sitemap.xml').includes(path));
  const links=[...html.matchAll(/<a [^>]*href="https:\/\/link\.amazon\/([^"]+)"[^>]*>/g)];
  assert.deepEqual(links.map(m=>m[1]),['B0aLxxSA0','B0aLxxSA0','A080j0X2U','A080j0X2U','A0ewu17Ie','A0ewu17Ie']);
  assert.ok(html.indexOf('As an Amazon Associate I earn from qualifying purchases')>=0);
  assert.ok(html.indexOf('As an Amazon Associate')<links[0].index);
  for(const [i,[tag]] of links.entries()){
    assert.match(tag,/sponsored/);
    assert.match(tag,/data-item="[^"]+"/);
    assert.ok(tag.includes('data-placement="'+(i<2?'ingredient':'product')+'"'));
  }
  const photos=[...html.matchAll(/<img src="(\/assets\/products\/[^"]+)"/g)];
  assert.equal(photos.length,3);
  for(const [,src] of photos)assert.ok(fs.statSync('.'+src).size>0);
});
test('Hank’s photos on both pages lead directly to the matching sponsored destinations',()=>{
  const expected={
    'weber-spirit-e425-natural-gas.png':['A080j0X2U','weber-spirit-e-425-natural-gas','product'],
    'pit-boss-700fb2.jpg':['A0ewu17Ie','pit-boss-700fb2','product'],
    'kinders-organic-the-blend.jpg':['B0aLxxSA0','kinders-organic-the-blend','ingredient']
  };
  for(const file of ['products/index.html','weekly-smoke/hanks-backyard-grilling-setup/index.html']){
    const html=read(file);
    const links=[...html.matchAll(/(<a [^>]*href="https:\/\/link\.amazon\/([^"]+)"[^>]*>)\s*<img src="\/assets\/products\/([^"]+)"[^>]*>\s*<\/a>/g)];
    assert.deepEqual(links.map(m=>m[3]).sort(),Object.keys(expected).sort());
    const disclosure=html.indexOf('As an Amazon Associate I earn from qualifying purchases');
    assert.ok(disclosure>=0 && disclosure<links[0].index);
    for(const [,tag,id,photo] of links){
      const [code,item,placement]=expected[photo];
      assert.equal(id,code);
      assert.ok(tag.includes('data-item="'+item+'"') && tag.includes('data-placement="'+placement+'"'));
      assert.match(tag,/rel="noopener sponsored nofollow"/);
      assert.match(tag,/target="_blank"/);
    }
  }
});
test('Gear Picks is outside the homepage drawers and features Hank before the catalog',()=>{
  const nav=read('index.html').match(/<nav aria-label="Main">[\s\S]*?<\/nav>/)[0];
  assert.match(nav.replace(/<details\b[\s\S]*?<\/details>/g,''),/href="\/products\/">Gear Picks/);
  const gear=read('products/index.html');
  const feature=gear.indexOf('href="/weekly-smoke/hanks-backyard-grilling-setup/"');
  assert.ok(feature>0 && feature<gear.indexOf('class="list"'));
  assert.ok(gear.includes('id="grinding"'));
  for(const [,path] of read('sitemap.xml').matchAll(/<loc>https:\/\/pitblend.com(\/weekly-smoke\/[^<]*)<\/loc>/g)){
    assert.match(read('.'+path+'index.html'),/<nav aria-label="Main">[\s\S]*?href="\/products\/">Gear Picks<\/a>/,path);
  }
});
test('Gear Picks shows each published product with its own local photo',()=>{
  const gear=read('products/index.html');
  const cards=new Map([...gear.matchAll(/<a class="gear-card" href="([^"]+)">([\s\S]*?)<\/a>/g)]
    .map(([,href,body])=>[href,body]));
  for(const product of require('../products.json')){
    const href='/products/'+product.slug+'/';
    assert.equal(cards.has(href),!product.pendingReview,href);
    if(product.pendingReview) continue;
    const photo=product.cardImageUrl || product.imageUrl;
    assert.ok(photo && fs.existsSync('.'+photo),href);
    assert.ok(cards.get(href).includes('src="'+photo+'"'),href);
    assert.match(cards.get(href),/<img [^>]*alt="[^"]+"/);
  }
});
test('unique guide destinations, calculator totals and visible breadcrumbs',()=>{
  const dirs=fs.readdirSync('guides',{withFileTypes:true}).filter(x=>x.isDirectory());
  assert.ok(dirs.length>=15);
  for(const dir of dirs){
    const path='/guides/'+dir.name+'/';
    const html=read('.'+path+'index.html');
    assert.ok(read('guides/index.html').includes(path));
    assert.ok(read('sitemap.xml').includes(path));
    const schema=JSON.parse(html.match(/ld\+json">(.*?)<\/script>/)[1]);
    assert.equal(schema.itemListElement.at(-1).item,'https://pitblend.com'+path);
    const rows=[...html.matchAll(/data-pct="([.\d]+)">([.\d]+)/g)];
    const grams=Number(html.match(/role="status">([\d.]+) g/)[1]);
    assert.ok(Math.abs(rows.reduce((sum,[,,v])=>sum+Number(v),0)-grams)<.001,path);
  }
});
test('one outbound event plus one category event, no accidental sale or signup',()=>{
  const listeners={},window={addEventListener:(name,fn)=>listeners[name]=fn};
  const document={...window,querySelector:()=>null,createElement:()=>({}),head:{appendChild(){}}};
  vm.runInNewContext(read('assets/analytics.js'),{window,document,location:{hostname:'pitblend.com',pathname:'/'}});
  for(const placement of ['product','ingredient']){
    const target={closest:()=>({relList:{contains:()=>true},dataset:{item:'test',placement}})};
    listeners.click({target,type:'click'});
    listeners.auxclick({target,type:'auxclick',button:2});
  }
  assert.deepEqual(Array.from(window.dataLayer.slice(2),x=>x[1]),['affiliate_click','equipment_purchase_click','affiliate_click','ingredient_purchase_click']);
});
test('calculated batch is preserved on handoff, invalid input clears output',()=>{
  const fields=[{valueAsNumber:10},{valueAsNumber:4}],cell={dataset:{pct:'25'}},link={dataset:{recipe:'base_sweet_rib'}};
  const document={querySelectorAll:q=>q==='[data-pct]'?[cell]:fields,querySelector:q=>q==='.cta'?link:{}};
  for(const input of fields) input.addEventListener=(_,fn)=>input.change=fn;
  vm.runInNewContext(read('assets/field.js'),{document});
  fields[0].change();
  assert.equal(cell.textContent,10);
  assert.equal(link.href,'/?recipe=base_sweet_rib&grams=40#builder');
  fields[1].valueAsNumber=NaN;
  fields[1].change();
  assert.equal(cell.textContent,'—');
});
