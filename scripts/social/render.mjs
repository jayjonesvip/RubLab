import {createCanvas, GlobalFonts, loadImage} from '@napi-rs/canvas';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';

const local = path => fileURLToPath(new URL(path, import.meta.url));
const font = (path, alias) => {
  assert.ok(GlobalFonts.registerFromPath(local('node_modules/@expo-google-fonts/'+path), alias), alias);
};
font('fraunces/800ExtraBold/Fraunces_800ExtraBold.ttf', 'SmokeSerif');
font('barlow-condensed/700Bold/BarlowCondensed_700Bold.ttf', 'SmokeSans');

// The square artwork sheet is read left to right. Keep the mapping independent
// of recipe order so changes to the rotation don't change the illustration.
const topics = [
  'base_texas_brisket','base_sweet_rib','base_spicy_chicken','base_carolina_bbq',
  'base_salt_free_all_purpose','base_salt_pepper_garlic','base_seafood_spice','base_lemon_pepper_seasoning',
  'base_italian_seasoning','base_greek_seasoning','base_pizza_seasoning','base_zaatar_spice_blend',
  'base_poultry_seasoning','backyard','spices','archive'
];

// Prefer large type with balanced lines. A single long word can still fit
// thanks to fillText's width limit.
function layout(ctx, title) {
  const words = title.trim().split(/\s+/);
  for(let size=79;size>=30;size--){
    ctx.font = '800 '+size+'px SmokeSerif';
    const lines = [];
    const width = s => ctx.measureText(s).width;
    for(const word of words){
      const candidate = lines.at(-1)+' '+word;
      if(lines.length && width(candidate)<=635) lines[lines.length-1]=candidate;
      else lines.push(word);
    }
    if(lines.length*size*1.03>319 || (size>48 && lines.some(s=>width(s)>635))) continue;
    for(let i=lines.length-1;i>0;i--){
      const left=lines[i-1].split(' ');
      while(left.length>1){
        const next=left.at(-1)+' '+lines[i];
        if(width(next)>width(lines[i-1])) break;
        left.pop();
        lines[i-1]=left.join(' ');
        lines[i]=next;
      }
    }
    return {lines,size};
  }
  throw Error('Unable to fit social headline');
}

export async function buildCovers(force=false){
  const read = file => JSON.parse(readFileSync(file,'utf8'));
  const issues = read('weekly-smoke/issues.json');
  const specials = read('articles/index.json').filter(a=>a.specialEdition && a.path.startsWith('/weekly-smoke/'));
  const cards = [
    ...issues.map((i,n)=>({...i,label:'NO. '+String(issues.length-n).padStart(2,'0'),topic:i.recipeId})),
    ...specials.map(i=>({...i,headline:i.shareTitle || i.title,label:'SPECIAL EDITION',topic:i.shareTopic})),
    {path:'/weekly-smoke/',headline:'The Weekly Smoke',label:'EVERY THURSDAY',topic:'archive'}
  ];
  const sheet=await loadImage(local('topics.png'));
  const portrait=await loadImage('assets/hank-pepper-backyard.webp');
  for(const {path,headline,label,topic,sharePhoto} of cards){
    assert.match(path,/^\/weekly-smoke\/(?:[a-z0-9-]+\/)?$/);
    const file='.'+path+'share.jpg';
    if(!force && existsSync(file)) continue;
    const canvas=createCanvas(1200,630);
    const ctx=canvas.getContext('2d');
    const tile=topics.includes(topic)?topics.indexOf(topic):topics.indexOf('spices');
    const side=sheet.width/4;
    ctx.fillStyle='#18130f';
    ctx.fillRect(0,0,1200,630);
    if(sharePhoto){
      assert.match(sharePhoto,/^[a-z0-9-]+\.webp$/);
      const photo=await loadImage('.'+path+sharePhoto);
      const edge=Math.min(photo.width,photo.height);
      ctx.drawImage(photo,(photo.width-edge)/2,(photo.height-edge)/2,edge,edge,550,-10,650,650);
    }else{
      ctx.drawImage(sheet,(tile%4)*side+3,Math.floor(tile/4)*side+3,side-6,side-6,550,-10,650,650);
    }
    const fade=ctx.createLinearGradient(550,0,855,0);
    fade.addColorStop(0,'#18130f');
    fade.addColorStop(.4,'rgba(24,19,15,0.86)');
    fade.addColorStop(1,'rgba(24,19,15,0)');
    ctx.fillStyle=fade;
    ctx.fillRect(550,0,305,630);

    const accent='#ffae73', cream='#fff4da';
    ctx.fillStyle=accent;
    ctx.font='700 34px SmokeSans';
    ctx.fillText(topic==='archive'?'PITBLEND':'THE WEEKLY SMOKE',64,93);
    const ruleStart=topic==='archive'?194:334;
    ctx.fillRect(ruleStart,80,65,3);
    ctx.fillText(label,ruleStart+87,93);

    const {lines,size}=layout(ctx,headline);
    ctx.fillStyle=cream;
    const baseline=302-(lines.length-1)*size*.515+size*.34;
    lines.forEach((line,i)=>ctx.fillText(line,64,baseline+i*size*1.03,635));

    ctx.beginPath();
    ctx.arc(109,525,45,0,2*Math.PI);
    ctx.save();
    ctx.clip();
    ctx.drawImage(portrait,64,480,90,90);
    ctx.restore();
    ctx.strokeStyle=accent;
    ctx.lineWidth=4;
    ctx.stroke();
    ctx.font='800 34px SmokeSerif';
    ctx.fillText('Hank Pepper',176,522);
    ctx.fillStyle=accent;
    ctx.font='700 26px SmokeSans';
    ctx.fillText('PITBLEND.COM',177,555);
    writeFileSync(file,canvas.toBuffer('image/jpeg',90));
    console.log('Created',file);
  }
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  await buildCovers(process.argv.includes('--force'));
}
