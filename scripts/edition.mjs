import {readFileSync,writeFileSync,appendFileSync,existsSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {writeCopy,plain} from './column-cli.mjs';
import recipeNotes from './recipe-notes.js';

const read=p=>JSON.parse(readFileSync(p,'utf8'));
const save=(p,v)=>writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const ingredients=read('ingredients.json');
const presets=read('recipes/index.json').map(p=>read('recipes/'+p));
const issues=existsSync('weekly-smoke/issues.json')?read('weekly-smoke/issues.json'):[];
const name=k=>ingredients[k].name;
const slug=s=>s.toLowerCase().replaceAll("'","").replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const date=s=>new Date(s+'T12:00Z').toLocaleDateString('en-US',{dateStyle:'long',timeZone:'UTC'});
const htmlPath=path=>'.'+path+'index.html';
const base='/weekly-smoke/';
const site='https://pitblend.com';
const sum=r=>Object.values(r.items).reduce((a,b)=>a+b,0);
export function experiment(number){
  const list=presets.filter(r=>r.id!=='base_starter'&&!r.id.includes('slap_ya'));
  const original=list[number%list.length];
  const round=Math.floor(number/list.length);
  const ranked=r=>Object.keys(r.items).filter(k=>!/salt|sugar|reaper|cayenne/i.test(k)).sort((a,b)=>r.items[b]-r.items[a]);
  const from=ranked(original).filter(k=>original.items[k]>=5)[0];
  const candidates=list.flatMap((r,i)=>ranked(r).filter(k=>!original.items[k]&&r.items[k]>=5).map(k=>({inspiration:r,to:k,i})));
  const choices=candidates.sort((a,b)=>(a.i-number%list.length+list.length)%list.length-(b.i-number%list.length+list.length)%list.length);
  const {inspiration,to}=number===0?choices.find(x=>x.to==='smokedPaprika'):choices[round%choices.length];
  const grams=Math.floor(Math.min(5,original.items[from]/2,inspiration.items[to]/2));
  const variant={items:{...original.items,[from]:+(original.items[from]-grams).toFixed(3),[to]:grams}};
  for(const r of [original,inspiration,variant])assert.ok(Math.abs(sum(r)-100)<0.001,r.name);
  return {original,inspiration,variant,from,to,grams};
}
function source(index){
  const {original,inspiration,from,to}=experiment(index);
  const summary=r=>({name:r.name,ingredients:Object.keys(r.items).map(name)});
  return {original:summary(original),inspiration:summary(inspiration),swap:'Trade some '+name(from)+' for '+name(to)+'.',featured:name(to),
    previousHeadlines:issues.slice(0,12).map(i=>i.headline)};
}
export function validate(copy,number){
  const prose=(s,min,max)=>{
    const text=plain(s,min,max);
    assert.doesNotMatch(text,/\d|degrees?|fahrenheit|celsius|teaspoons?|tablespoons?|grams?\b|raw meat|cure[sd]?\b|blood pressure|bacteria|guaranteed|safe to eat/i);
    return text;
  };
  const headline=prose(copy.headline,12,108),description=prose(copy.description,30,195);
  const lead=prose(copy.lead,40,1200),signoff=prose(copy.signoff,12,700);
  assert.ok(Array.isArray(copy.sections)&&[3,4].includes(copy.sections.length),'Expected three or four sections');
  const sections=copy.sections.map(s=>{
    assert.ok(Array.isArray(s.paragraphs)&&s.paragraphs.length>=2&&s.paragraphs.length<=4);
    return {title:prose(s.title,3,100),paragraphs:s.paragraphs.map(p=>prose(p,30,1250))};
  });
  const body=[lead,...sections.flatMap(s=>s.paragraphs),signoff].join(' ').toLowerCase();
  const {from,to}=experiment(number);
  for(const k of [from,to])assert.ok(body.includes(name(k).toLowerCase().split(' ').at(-1)),'Missing featured ingredient');
  assert.ok(body.split(/\s+/).length>=300&&body.length<8500,'Unexpected article length');
  assert.ok(!issues.some(i=>i.headline.toLowerCase()===headline.toLowerCase()));
  const result={headline,description,lead,sections,signoff};
  // Never reject a valid column for a missing or unsuitable teaser.
  if(typeof copy.facebook==='string'){
    try{
      const teaser=prose(copy.facebook,40,250);
      if(!/[@#]|\w\.\w/i.test(teaser)) result.facebook=teaser;
    }catch{ /* use the validated headline instead */ }
  }
  return result;
}
export function socialTags(path,title,description){
  const url=site+path, image=url+'share.jpg';
  const alt=path===base?title:'The Weekly Smoke with Hank Pepper · '+title;
  const og={
    type:path===base?'website':'article',url,site_name:'PitBlend',title,description,
    image,'image:type':'image/jpeg','image:width':'1200','image:height':'630','image:alt':alt
  };
  const twitter={card:'summary_large_image',title,description,image,'image:alt':alt};
  return Object.entries(og).map(([k,v])=>'<meta property="og:'+k+'" content="'+esc(v)+'">').join('')+
    Object.entries(twitter).map(([k,v])=>'<meta name="twitter:'+k+'" content="'+esc(v)+'">').join('');
}
function page(path,title,description,body,schema){
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>'+esc(title)+' | PitBlend</title><meta name="description" content="'+esc(description)+'"><link rel="canonical" href="'+site+path+'">'+
    socialTags(path,title,description)+
    '<link rel="icon" href="/assets/favicon-32.png"><link rel="stylesheet" href="/assets/smoke.css"><script defer src="/assets/analytics.js"></script>'+
    (schema?'<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>':'')+
    '</head><body><nav><a href="/"><img src="/assets/pitblend-icon.png" width="36" height="36" alt="">PitBlend</a><a class="gear-link" href="/products/">Gear Picks</a><a href="/#builder">Build a rub →</a></nav><main>'+body+
    '</main><footer>Hank Pepper is PitBlend’s fictional backyard pitmaster. Columns are AI-assisted using the PitBlend recipe library.</footer></body></html>\n';
}
export function recipeLinks({recipeId,inspirationId}){
  const row=(id,label)=>{
    const {slug,name}=recipeNotes[id];
    return `<div class="blend-link"><a href="/recipes/${slug}/"><img src="/assets/recipes/${slug}.jpg" width="62" height="62" loading="lazy" alt=""><span><small>${label}</small>${esc(name)} →</span></a>`+
      `<a class="recipe" data-recipe="${id}" data-placement="weekly_smoke" href="/?recipe=${id}&amp;grams=100#builder" aria-label="Customize ${esc(name)} in PitBlend">Customize</a></div>`;
  };
  return row(recipeId,'Base recipe')+row(inspirationId,'Inspiration for the swap');
}
function testTable({original,variant,from,to,grams},issue){
  const rows=Object.keys(variant.items).map(k=>{
    const href='/ingredients/'+slug(name(k))+'/';
    const label=existsSync(htmlPath(href))?'<a href="'+href+'">'+esc(name(k))+'</a>':esc(name(k));
    return '<tr'+([from,to].includes(k)?' class="change"':'')+'><th scope="row">'+label+'</th><td>'+(original.items[k]||0)+' g</td><td>'+variant.items[k]+' g</td></tr>';
  });
  return '<aside><small>HANK’S TEST KITCHEN · 100 G EACH</small><h2>Try the swap</h2><p>Start with '+esc(original.name)+'. For batch B, replace '+grams+' g of '+esc(name(from).toLowerCase())+' with '+esc(name(to).toLowerCase())+'. Keep everything else the same.</p>'+
    '<table><thead><tr><th>Ingredient</th><th>A · Base</th><th>B · Test</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>'+recipeLinks(issue)+'</aside>';
}
function publish({slot,number,copy}){
  assert.equal(number,issues.length);
  assert.ok(slot===thursday()&&(!issues.length||slot>issues[0].slot));
  const {headline,description,lead,sections,signoff,facebook}=validate(copy,number);
  const path=base+slot+'-'+slug(headline)+'/';
  const swap=experiment(number);
  const issue={path,headline,slot,description,recipeId:swap.original.id,inspirationId:swap.inspiration.id,
    facebook:facebook || headline+' Pull up a chair and try both batches with me.'};
  const photo='<img class="portrait" width="84" height="84" src="/assets/hank-pepper-backyard.webp" alt="Hank Pepper">';
  const body='<article><a class="kicker" href="'+base+'">The Weekly Smoke · No. '+(number+1)+'</a><h1>'+esc(headline)+'</h1>'+
    '<header>'+photo+'<div><b>Hank Pepper</b><br>Backyard pitmaster · '+date(slot)+'</div></header><p class="lead">'+esc(lead)+'</p>'+
    sections.map((s,i)=>'<h2>'+esc(s.title)+'</h2>'+s.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')+(i===0?testTable(swap,issue):'')).join('')+
    '<blockquote>'+esc(signoff)+'</blockquote><a href="'+base+'">All experiments →</a></article>';
  mkdirSync('.'+path,{recursive:true});
  writeFileSync(htmlPath(path),page(path,headline,description,body,{'@context':'https://schema.org','@type':'Article',headline,description,datePublished:slot,url:site+path,author:{'@type':'Person',name:'Hank Pepper'},image:site+path+'share.jpg'}));
  issues.unshift(issue);
  save('weekly-smoke/issues.json',issues);
  // Specials share the archive, but never advance the weekly slot or swap rotation.
  const articles=read('articles/index.json').filter(a=>a.path!==base);
  const archive=[...articles.filter(a=>a.specialEdition),...issues].sort((a,b)=>b.slot.localeCompare(a.slot));
  const intro='Backyard seasoning experiments, side-by-side recipes and a fresh idea for your grill every Thursday.';
  writeFileSync(htmlPath(base),page(base,'The Weekly Smoke with Hank Pepper',intro,
    '<header>'+photo+'<div><small>PITBLEND · THURSDAYS</small><h1>The Weekly Smoke</h1></div></header><p class="lead">'+intro+'</p>'+
    "<section id=\"newsletter\"><h2>Follow The Weekly Smoke</h2><p>Email signup is not open yet. Add a Thursday reminder to your own calendar. No email address needed.</p><a href=\"/assets/weekly-smoke.ics\" download>Download weekly reminder</a> · <a href=\"/guides/\">Explore the field guides</a></section>"+
    archive.map(i=>'<section><small>'+(i.specialEdition?'Special edition · ':'')+date(i.slot)+'</small><h2><a href="'+esc(i.path)+'">'+esc(i.headline||i.title)+'</a></h2><p>'+esc(i.description)+'</p></section>').join('')));
  save('articles/index.json',[{path:base,title:'The Weekly Smoke',changefreq:'weekly'},{path,title:headline},...articles]);
  const home=readFileSync('index.html','utf8');
  const bonus=archive.find(i=>i.specialEdition && i.slot===slot);
  const extra=bonus?'<br><a class="smoke-special" href="'+esc(bonus.path)+'">Special edition · '+esc(bonus.shortTitle||bonus.title)+' →</a>':'';
  const newHome=home.replace(/<!-- smoke -->[\s\S]*?<!-- end smoke -->/,()=>'<!-- smoke -->\n<div class="smoke-banner">'+photo+'<div><a href="'+base+'">The Weekly Smoke · Hank Pepper</a><br><a href="'+path+'">'+esc(headline)+'</a>'+extra+'</div></div>\n<!-- end smoke -->');
  assert.notEqual(newHome,home);
  writeFileSync('index.html',newHome);
}
function thursday(){
  const now=new Date();
  now.setUTCDate(now.getUTCDate()-(now.getUTCDay()+3)%7);
  return now.toISOString().slice(0,10);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const mode=process.argv[2],slot=thursday(),number=issues.length;
  if(mode==='plan'){
    if(!issues.length||issues[0].slot<slot)appendFileSync(process.env.GITHUB_OUTPUT,'ready=true\n');
  }else if(mode==='draft'){
    save('column.json',{slot,number,copy:writeCopy('prompts/hank-pepper.md',source(number))});
  }else if(mode==='apply'){
    const {buildCovers}=await import('./social/render.mjs');
    publish(read('column.json'));
    await buildCovers();
  }
  else throw Error('Unknown mode');
}
