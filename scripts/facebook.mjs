import {readFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

const page='1180463418490582';
const api='https://graph.facebook.com/v27.0/';
const site='https://pitblend.com';

export function announcement(issues,now=new Date()){
  const issue=issues[0];
  const slot=now.toLocaleDateString('en-CA',{timeZone:'America/New_York'});
  if(!issue || issue.slot!==slot || new Date(slot+'T12:00Z').getUTCDay()!==4 ||
    !issue.path.startsWith('/weekly-smoke/'+slot+'-') || !/^\/weekly-smoke\/[a-z0-9-]+\/$/.test(issue.path))
    throw Error('Only the new Thursday issue can be posted.');
  if(typeof issue.facebook!=='string' || !issue.facebook.trim() || issue.facebook.length>250 ||
    /[<>@#\r\n]|https?:|www\.|\w\.\w/i.test(issue.facebook)) throw Error('Invalid teaser.');
  const marker='The Weekly Smoke · '+slot;
  return {link:site+issue.path,marker,message:issue.facebook+'\n\n— Hank Pepper 🔥\n'+marker};
}

export async function live(link,request=fetch){
  const options={redirect:'error',signal:AbortSignal.timeout(12000)};
  const article=await request(link,options);
  if(!article.ok) return false;
  const html=await article.text();
  if(!html.includes('rel="canonical" href="'+link+'"') ||
     !html.includes('property="og:image" content="'+link+'share.jpg"')) return false;
  const image=await request(link+'share.jpg',options);
  if(!image.ok || !image.headers.get('content-type')?.startsWith('image/jpeg')) return false;
  const bytes=Buffer.from(await image.arrayBuffer());
  return bytes.length>1024 && bytes[0]===255 && bytes[1]===216;
}

export async function share(token,post,request=fetch){
  if(!token) throw Error('Set the PITBLEND_PAGE_TOKEN Actions secret.');
  // Never follow a redirect or a paging URL carrying a credential. Keep Graph
  // responses out of public logs, including Meta errors and Page messages.
  async function graph(path,body){
    const response=await request(api+path,{
      headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(20000),
      method:body?'POST':'GET',body
    });
    const data=await response.json();
    if(!response.ok || data.error){
      const code=Number(data.error?.code)||response.status;
      throw Error('Meta rejected the request (code '+code+'). Check Page access.');
    }
    return data;
  }
  const me=await graph('me?fields=id,name');
  if(me.id!==page || me.name!=='PitBlend') throw Error('Page token does not identify PitBlend.');
  const recent=await graph(page+'/published_posts?fields=id,message&limit=100&since='+Math.floor(Date.now()/1000-48*3600));
  if(!Array.isArray(recent.data)) throw Error('Could not verify previous posts.');
  if(!post) return 'Verified PitBlend Page identity and read access. No post sent.';
  if(recent.data.some(p=>p.message?.includes(post.marker) || p.message?.includes(post.link)))
    return 'This issue is already on the PitBlend Page.';
  if(recent.paging?.next) throw Error('Recent Page history is incomplete. Skipping publication.');
  // One attempt only. On an ambiguous network failure, a rerun rechecks the Page first.
  const result=await graph(page+'/feed',new URLSearchParams({message:post.message,link:post.link,published:'true'}));
  if(!/^\d+_\d+$/.test(result.id)) throw Error('Missing post ID. Inspect the Page before retrying.');
  return 'Published PitBlend post '+result.id;
}

async function run(mode){
  if(mode==='check') return share(process.env.PITBLEND_PAGE_TOKEN);
  if(!['wait','post'].includes(mode) || process.env.GITHUB_EVENT_NAME!=='schedule' ||
     process.env.GITHUB_REF!=='refs/heads/main' || process.env.GITHUB_REPOSITORY!=='jayjonesvip/RubLab')
    throw Error('Only the scheduled main branch workflow may publish.');
  const issues=JSON.parse(readFileSync('weekly-smoke/issues.json','utf8'));
  const post=announcement(issues);
  if(mode==='wait'){
    const until=Date.now()+9*60000;
    do{
      if(await live(post.link).catch(()=>false)) return 'Article and preview are live.';
      await sleep(15000);
    }while(Date.now()<until);
    throw Error('The new issue or image is not yet live.');
  }
  if(!await live(post.link)) throw Error('Live article check failed.');
  return share(process.env.PITBLEND_PAGE_TOKEN,post);
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log(await run(process.argv[2]));}
  catch(error){
    console.error(error.constructor===Error ? error.message : 'Request failed. Check PitBlend and Meta before retrying.');
    process.exitCode=1;
  }
}
