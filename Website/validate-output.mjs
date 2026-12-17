import {readFile,readdir,access} from 'node:fs/promises';
import {dirname,resolve,join} from 'node:path';
import {root} from './model.mjs';
const site=join(root,'site');
let n=0;
for(const path of await readdir(site,{recursive:true})){
 if(!path.endsWith('.html')) continue;
 const file=join(site,path),text=await readFile(file,'utf8');
 if(process.env.PORTFOLIO_URL && (text.includes('noindex') || !text.includes('rel="canonical"')))throw Error(path+' has missing search metadata');
 for(const [,href] of text.matchAll(/(?:href|src)="([^"]+)"/g)){
   if(/^(https:|tel:|mailto:|#)/.test(href))continue;
   await access(resolve(dirname(file),decodeURIComponent(href.split('#')[0])));
   n++;
 }
}
console.log('Checked '+n+' local links and media paths.');
