import {test} from 'node:test';
import assert from 'node:assert/strict';
import {announcement,live,share} from './facebook.mjs';

const issue={slot:'2026-12-31',path:'/weekly-smoke/2026-12-31-cumin-on-chicken/',
  facebook:'My chicken rub has a new guest. Does cumin get a second invitation?'};
const now=new Date('2026-12-31T14:00Z');
const post=announcement([issue],now);
const page={name:'PitBlend',id:'1180463418490582'};
const response=data=>Response.json(data);

test('only the new Thursday article qualifies, in Eastern time',()=>{
  assert.equal(post.link,'https://pitblend.com'+issue.path);
  assert.ok(post.message.includes(issue.facebook));
  assert.throws(()=>announcement([issue],new Date('2026-12-31T02:00Z')));
  assert.throws(()=>announcement([issue],new Date('2027-01-07T14:00Z')));
  for(const patch of [{path:'/weekly-smoke/bonus/'},{path:issue.path+'../'},{facebook:'https://example.org'}]){
    assert.throws(()=>announcement([{...issue,...patch}],now));
  }
});

test('require a live canonical page with its matching JPEG',async()=>{
  const html='<link rel="canonical" href="'+post.link+'"><meta property="og:image" content="'+post.link+'share.jpg">';
  const jpeg=Buffer.alloc(3000);
  jpeg.writeUInt16BE(0xffd8);
  const fixture=async url=>url===post.link?new Response(html):
    new Response(jpeg,{headers:{'Content-Type':'image/jpeg'}});
  assert.equal(await live(post.link,fixture),true);
  assert.equal(await live(post.link,async()=>new Response(html)),false);
  assert.equal(await live(post.link,async()=>new Response('missing',{status:404})),false);
});

test('credential check is read only, then post once even on rerun',async()=>{
  const data=[];
  const mock=async(url,{method,headers,body,redirect})=>{
    assert.equal(redirect,'error');
    assert.equal(headers.Authorization,'Bearer example');
    assert.ok(url.startsWith('https://graph.facebook.com/v27.0/'));
    assert.ok(!url.includes('example'));
    if(method==='GET')return response(url.includes('me?')?page:{data});
    assert.equal(url,'https://graph.facebook.com/v27.0/'+page.id+'/feed');
    assert.equal(body.get('link'),post.link);
    assert.equal(body.get('published'),'true');
    data.push({message:body.get('message')});
    return response({id:page.id+'_45'});
  };
  await share('example',null,mock);
  assert.equal(data.length,0);
  await share('example',post,mock);
  assert.match(await share('example',post,mock),/already/);
  assert.deepEqual(data,[{message:post.message}]);
});

test('refuse missing tokens, incorrect Pages, incomplete history and Graph errors',async()=>{
  await assert.rejects(share('',post),/TOKEN/);
  await assert.rejects(share('example',post,async()=>response({...page,id:'1'})),/identify/);
  const partial=async url=>response(url.includes('me?')?page:{data:[],paging:{next:'omitted'}});
  await assert.rejects(share('example',post,partial),/incomplete/);
  await assert.rejects(share('example',post,async()=>response({error:{code:190,message:'sensitive'}})),
    error=>error.message.includes('190') && !error.message.includes('sensitive'));
});
