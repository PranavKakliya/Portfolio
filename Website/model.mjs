import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile, readdir} from 'node:fs/promises';
import {categories} from './render.mjs';

export const root=fileURLToPath(new URL('../',import.meta.url));
export const local=join(root,'.local');
export const drafts=join(local,'Drafts');
export const projects=join(root,'Projects');
export const about=join(root,'About Me');
export const slugPattern=/^(?!(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const imagePattern=/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(png|jpe?g|webp|avif)$/i;
export const folder=p=>join(p.status==='draft'?drafts:projects,p.slug);
export const files=p=>[...new Set([p.cover,p.hero,p.video,p.reportFile,...p.sections.flatMap(s=>s.pictures.map(a=>a.path))].filter(Boolean))];
export const pdfPattern=/^media-[0-9a-f]{20}\.pdf$/;
const json=async path=>JSON.parse((await readFile(path,'utf8')).replace(/^\uFEFF/,''));
export const check=(test,message)=>{if(!test)throw Error(message)};
export function validate({profile,settings,items}){
  const required=(v,key)=>check(typeof v==='string' && v.trim(),key+' is required.');
  required(profile.name,'Your name');
  required(profile.email,'Primary email');
  for(const key of ['brand','discipline','lead'])required(settings[key],key);
  for(const key of ['email','secondary'])if(profile[key])check(/^[^\s@?&]+@[^\s@?&]+$/.test(profile[key]),'Check your email address.');
  check(imagePattern.test(profile.photo),'Invalid portrait name.');
  if(profile.resume)check(pdfPattern.test(profile.resume),'Invalid résumé file.');
  for(const link of [profile.linkedin,profile.grabcad,...items.map(p=>p.source)]){
    if(!link)continue;
    check(/^https:\/\//i.test(link) && URL.canParse(link) && !new URL(link).username,'Use a full https:// link.');
  }
  const seen=new Set();
  for(const p of items){
    required(p.title,'Title');
    check(slugPattern.test(p.slug)&&p.slug.length<=85&&!seen.has(p.slug),'Use a unique project address in lowercase with dashes.');
    seen.add(p.slug);
    check(['draft','public','placeholder'].includes(p.status),'Unknown visibility.');
    check(Object.hasOwn(categories,p.category),'Choose a category.');
    if(p.status==='public')required(p.summary,p.title+' summary');
    if(p.year)check(/^[12]\d{3}$/.test(p.year),'Use a four-digit year.');
    if(p.cover)required(p.alt,'Cover description');
    if(p.hero)required(p.hero_alt,'Section description');
    if(p.video)required(p.video_caption,'Video description');
    if(p.status==='placeholder')check(!p.sections.length&&!files(p).length&&!p.summary,'Use Draft for private work. Coming soon is for empty entries.');
    for(const s of p.sections){
      check(typeof s.text==='string' && typeof s.title==='string','Check your section text.');
      for(const photo of s.pictures){required(photo.alt,'Image description');required(photo.path,'Image')}
    }
    for(const f of files(p)){
      check(f.startsWith('images/') && (f===p.video?/^images\/[a-z0-9][a-z0-9._-]*\.mp4$/i.test(f):f===p.reportFile?pdfPattern.test(f.slice(7)):imagePattern.test(f.slice(7))),'Invalid media filename.');
    }
  }
  const f=settings.featured;
  check(f.length<=3 && new Set(f).size===f.length,'Choose up to three different projects.');
  for(const id of f)check(items.some(p=>p.slug===id&&p.status==='public'&&p.cover),'Selected work needs a public project with a cover.');
}
export async function readState(includeDrafts=false){
  const profile=await json(join(about,'profile.json'));
  const settings=await json(join(root,'Settings.json'));
  const items=[];
  for(const base of includeDrafts?[projects,drafts]:[projects]){
    const dirs=await readdir(base,{withFileTypes:true}).catch(e=>{if(base===drafts&&e.code==='ENOENT')return [];throw e});
    for(const d of dirs.filter(d=>d.isDirectory())){
      const p=await json(join(base,d.name,'project.json'));
      check((base===drafts)===(p.status==='draft'),'Store private drafts only in .local/Drafts.');
      items.push({...p,slug:d.name});
    }
  }
  const positions=new Map(settings.order.map((key,i)=>[key,i]));
  const rank=p=>positions.get(p.slug)??(p.status==='draft'?Infinity:settings.order.length-1.5);
  items.sort((a,b)=>rank(a)-rank(b));
  const data={profile,settings,items};
  validate(data);
  return data;
}

export const verificationFile='googlead6a8a047926e996.html';
