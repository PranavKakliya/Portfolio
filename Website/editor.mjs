import {createServer} from 'node:http';
import {join,extname,dirname,resolve,sep} from 'node:path';
import {mkdir,readFile,writeFile,rename,copyFile,lstat,realpath,mkdtemp} from 'node:fs/promises';
import {randomBytes,createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {root,local,about,folder,files,validate,readState,check,imagePattern,pdfPattern} from './model.mjs';
import {categories} from './render.mjs';
import {build} from './build.mjs';

const encode=value=>JSON.stringify(value,null,2)+'\n';
const hash=data=>createHash('sha256').update(data).digest('hex');
const secret=randomBytes(24).toString('hex');
const prefix='/'+secret+'/';
const incoming=join(local,'Uploads',secret);
await mkdir(incoming,{recursive:true});
const exists=async path=>{try{return await lstat(path)}catch(e){if(e.code==='ENOENT')return null;throw e}};
const revision=data=>hash(encode(data));
async function snapshot(){
  const data=await readState(true);
  return {data,categories,revision:revision(data)};
}
async function mediaSource(name,previous){
  check(imagePattern.test(name)||pdfPattern.test(name)||/^[a-z0-9][a-z0-9._-]*\.mp4$/i.test(name),'Invalid media.');
  const staged=join(incoming,name);
  if(await exists(staged))return staged;
  check(previous && (await exists(previous))?.isFile(),'Could not find '+name+'. Upload it again.');
  return previous;
}
async function save({data,revision:expected}){
  const old=await readState(true);
  check(revision(old)===expected,'This portfolio changed in another window. Reload before saving.');
  validate(data);
  check(old.items.every(p=>data.items.some(q=>p.slug===q.slug)),'A project is missing. Use Draft to take it off the website.');
  data.settings.order=data.items.filter(p=>p.status!=='draft').map(p=>p.slug);
  const history=join(local,'History');
  await mkdir(history,{recursive:true});
  const scratch=await mkdtemp(join(history,Date.now()+'-'));
  const changes=[];
  async function stage(name,from,to){
    const fresh=join(scratch,'new',name);
    await mkdir(dirname(fresh),{recursive:true});
    changes.push({fresh,from,to,backup:join(scratch,'previous',name)});
    return fresh;
  }
  for(const p of data.items){
    const prior=old.items.find(q=>q.slug===p.slug);
    if(encode(p)===encode(prior))continue;
    if(!prior||folder(p)!==folder(prior))check(!await exists(folder(p)),'That project address is already taken.');
    const dir=await stage(p.slug,prior&&folder(prior),folder(p));
    await mkdir(join(dir,'images'),{recursive:true});
    const {slug,...entry}=p;
    await writeFile(join(dir,'project.json'),encode(entry));
    for(const path of files(p)){
      const file=await mediaSource(path.slice(7),prior&&join(folder(prior),path));
      await copyFile(file,join(dir,path));
    }
  }
  if(encode(data.profile)!==encode(old.profile)){
    const dir=await stage('About Me',about,about);
    await mkdir(dir);
    await writeFile(join(dir,'profile.json'),encode(data.profile));
    await copyFile(await mediaSource(data.profile.photo,join(about,data.profile.photo)),join(dir,data.profile.photo));
    if(data.profile.resume)await copyFile(await mediaSource(data.profile.resume,join(about,data.profile.resume)),join(dir,data.profile.resume));
  }
  if(encode(data.settings)!==encode(old.settings)){
    const settings=join(root,'Settings.json');
    await writeFile(await stage('Settings.json',settings,settings),encode(data.settings));
  }
  const undo=[];
  try{
    for(const {from,to,fresh,backup} of changes){
      await mkdir(dirname(backup),{recursive:true});
      await mkdir(dirname(to),{recursive:true});
      if(from){await rename(from,backup);undo.unshift(()=>rename(backup,from))}
      await rename(fresh,to);undo.unshift(()=>rename(to,fresh));
    }
    await build(false,null);
    return await snapshot();
  }catch(error){
    for(const reverse of undo)await reverse();
    throw error;
  }
}
const mime={'.css':'text/css','.js':'text/javascript','.html':'text/html','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.avif':'image/avif','.webp':'image/webp','.mp4':'video/mp4','.svg':'image/svg+xml','.ttf':'font/ttf'};
async function body(req,max){
  const chunks=[];let length=0;
  for await(const b of req){length+=b.length;check(length<=max,'File too large.');chunks.push(b)}
  return Buffer.concat(chunks);
}
function uploadName(buffer){
  const start=buffer.subarray(0,16).toString('latin1');
  let type;
  if(start.startsWith('\xff\xd8\xff'))type='jpg';
  else if(start.startsWith('\x89PNG\r\n\x1a\n'))type='png';
  else if(start.startsWith('RIFF')&&start.slice(8,12)==='WEBP')type='webp';
  else if(start.startsWith('%PDF-'))type='pdf';
  else if(start.slice(4,8)==='ftyp')type=['avif','avis'].includes(start.slice(8,12))?'avif':'mp4';
  check(type,'Please choose a JPEG, PNG, WebP, AVIF, PDF or MP4 file.');
  return 'media-'+hash(buffer).slice(0,20)+'.'+type;
}
let origin,busy=false;
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  const json=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value))};
  try{
    check('http://'+req.headers.host===origin,'Wrong host.');
    const path=decodeURIComponent(new URL(req.url,origin).pathname);
    check(path.startsWith(prefix),'Open Manage Portfolio to start a session.');
    const key=path.slice(prefix.length);
    if(req.method==='POST'){
      check(req.headers.origin===origin&&req.headers['x-editor']==='local','Invalid request.');
      if(key==='upload'){
        const buffer=await body(req,48*1024*1024),name=uploadName(buffer);
        await writeFile(join(incoming,name),buffer);
        return json({name});
      }
      check(!busy,'A save is already in progress.');
      busy=true;
      try{
        if(key==='save')return json(await save(JSON.parse((await body(req,3*1024*1024)).toString())));
        if(key==='preview'){await build(true,null);return json({ok:true})}
      }finally{busy=false}
    }
    check(req.method==='GET','Unsupported request.');
    if(key==='state')return json(await snapshot());
    let base,relative;
    if(['','editor.js','editor.css'].includes(key)){
      base=join(root,'Website','Editor');relative=key||'index.html';
    }else if(['icon.svg','DM-Sans.ttf'].includes(key)){
      base=join(root,'Website','Assets');relative=key;
    }else if(key.startsWith('preview/')||key.startsWith('draft/')){
      const cut=key.indexOf('/');
      base=join(root,key.startsWith('draft/')?'draft-preview':'site');
      relative=key.slice(cut+1)||'index.html';
    }else if(key.startsWith('media/')){
      const [,slug,name]=key.split('/');
      check(imagePattern.test(name)||/^[a-z0-9._-]+\.mp4$/i.test(name),'Bad asset.');
      relative=name;
      if(await exists(join(incoming,name)))base=incoming;
      else if(slug==='@profile')base=about;
      else{
        const p=(await readState(true)).items.find(p=>p.slug===slug);
        check(p&&files(p).includes('images/'+name),'Unknown media.');
        base=join(folder(p),'images');
      }
    }else throw Error('Unknown page.');
    const file=resolve(base,relative),ext=extname(file).toLowerCase();
    check(mime[ext]&&file.startsWith(resolve(base)+sep)&&(await realpath(file)).startsWith((await realpath(base))+sep),'Invalid path.');
    const bytes=await readFile(file);
    res.setHeader('Content-Type',mime[ext]);res.end(bytes);
  }catch(e){
    res.statusCode=400;
    json({error:e.message});
  }
});
mime['.pdf']='application/pdf';
if(!await exists(join(root,'site','index.html')))await build(false,null);
server.listen(0,'127.0.0.1',()=>{
  origin='http://127.0.0.1:'+server.address().port;
  const url=origin+prefix+(process.argv.includes('--add')?'#add':'');
  console.log('Portfolio editor\n'+url+'\nKeep this window open while editing. Close it when finished.');
  if(process.platform==='win32'&&!process.argv.includes('--no-open'))spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'}).unref();
});
