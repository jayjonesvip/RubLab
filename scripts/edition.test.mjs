import {test} from 'node:test';
import assert from 'node:assert/strict';
import {experiment,validate,recipeLinks} from './edition.mjs';
import notes from './recipe-notes.js';

test('each rotation links to the base and inspiration pages alongside their builders',()=>{
  for(let i=0;i<104;i++){
    const {original,inspiration}=experiment(i);
    const html=recipeLinks({recipeId:original.id,inspirationId:inspiration.id});
    for(const {id} of [original,inspiration]){
      assert.ok(html.includes(`href="/recipes/${notes[id].slug}/"`));
      assert.ok(html.includes(`href="/?recipe=${id}&amp;grams=100#builder"`));
    }
  }
});

test('two years of recipe pairs preserve batch weight and change only two quantities',()=>{
  for(let i=0;i<104;i++){
    const {variant,original,from,to,grams}=experiment(i);
    assert.ok(grams>0&&grams<=5);
    assert.ok(Math.abs(Object.values(variant.items).reduce((a,b)=>a+b,0)-100)<.001);
    assert.ok(Math.abs(original.items[from]-variant.items[from]-grams)<.001);
    assert.equal(variant.items[to],grams);
    for(const [key,amount] of Object.entries(original.items))if(key!==from)assert.equal(variant.items[key],amount);
  }
});
test('prose cannot insert markup, links or measurements',()=>{
  const paragraph='Compare the pepper to the smoked paprika and decide which you like. '.repeat(6);
  const copy={headline:'A pepper and paprika experiment',description:'Which blend do you like on your potatoes?',lead:paragraph,
    sections:Array.from({length:3},()=>({title:'The taste test',paragraphs:[paragraph,paragraph]})),signoff:'Keep experimenting.'};
  assert.deepEqual(validate(copy,0),copyNormalized(copy));
  const facebook='Is smoked paprika about to earn a permanent spot in my brisket rub?';
  assert.equal(validate({...copy,facebook},0).facebook,facebook);
  assert.equal(validate({...copy,facebook:facebook+' https://example.com'},0).facebook,undefined);
  const extra={...copy,sections:[...copy.sections,copy.sections[0]]};
  assert.equal(validate(extra,0).sections.length,4);
  assert.throws(()=>validate({...extra,sections:[...extra.sections,copy.sections[0]]},0));
  assert.throws(()=>validate({...copy,sections:[...copy.sections,{title:'Bonus',paragraphs:[paragraph,paragraph+' 123 grams']}]},0));
  for(const lead of ['Try 99 grams','A <script> tag','Buy at https://example.com']){
    assert.throws(()=>validate({...copy,lead:lead+paragraph},0));
  }
});
function copyNormalized(copy){return JSON.parse(JSON.stringify(copy,(_,v)=>typeof v==='string'?v.trim():v))}
