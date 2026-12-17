import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {stripVTControlCharacters} from 'node:util';

export function writeCopy(prompt, facts) {
  const dir=mkdtempSync(join(tmpdir(),'column-'));
  try {
    const input=readFileSync(prompt,'utf8')+'\n\nSource data only:\n'+JSON.stringify(facts);
    const raw=execFileSync('copilot',['-p',input,'--silent','--no-color','--no-auto-update',
      '--no-custom-instructions','--disable-builtin-mcps','--stream','off','--available-tools'],
      {cwd:dir,encoding:'utf8',timeout:240000,env:{PATH:process.env.PATH,HOME:dir,CI:'true',GITHUB_TOKEN:process.env.GITHUB_TOKEN}});
    // Some CLI versions hard-wrap prose even when streaming is disabled.
    const text=stripVTControlCharacters(raw).replace(/[ \t]*[\r\n]+\s*/g,' ').replaceAll(process.env.GITHUB_TOKEN,'[removed]');
    const body=text.slice(text.indexOf('{'),text.lastIndexOf('}')+1);
    if(!body || body.length>22000) throw Error('Unexpected column length');
    return JSON.parse(body);
  } finally { rmSync(dir,{recursive:true,force:true}); }
}

export function plain(value,min,max) {
  if(typeof value!=='string'||value.trim().length<min||value.length>max||/[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]|https?:|www\.|##|\*\*|\]\(|gh[pousr]_|github_pat_/i.test(value))throw Error('Invalid column text');
  return value.trim();
}
