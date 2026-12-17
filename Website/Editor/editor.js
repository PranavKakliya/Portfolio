'use strict';
const $=s=>document.querySelector(s), main=$('main');
const esc=(s='')=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const visibility={public:'Public',placeholder:'Coming soon',draft:'Draft'};
let data,revision,categories,view='list',editing=null,dirty=false,busy=false,search='',filter='all',timer,dragged;
let actions=[],inputs=[],uploads=[];
const button=(text,fn,cls='',title='',disabled=false)=>`<button type="button" class="${cls}" data-click="${actions.push(fn)-1}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''} ${disabled?'disabled':''}>${text}</button>`;
const media=(slug,file)=>'media/'+slug+'/'+file.split('/').pop();
const display=p=>p.title||'Untitled project';
function notice(text,error=false){
 const n=$('#notice');n.textContent=text;n.hidden=false;n.className=error?'error':'';
 clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,error?8500:3100);
}
function changed(value=true){
 dirty=value;
 $('#status').textContent=dirty?'Unsaved changes':'Saved locally';
 $('#status').classList.toggle('changed',dirty);
}
function field(obj,key,label,options={}){
 const value=obj[key]??'',i=inputs.push(v=>{obj[key]=v;options.after?.(v)})-1;
 const attrs=`data-input="${i}" placeholder="${esc(options.hint||'')}"`;
 let control=`<input ${attrs} value="${esc(value)}">`;
 if(options.rows)control=`<textarea ${attrs} rows="${options.rows}">${esc(value)}</textarea>`;
 if(options.list)control=`<select ${attrs}>${Object.entries(options.list).map(([k,v])=>`<option value="${esc(k)}" ${value===k?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
 if(options.check)return `<label class="check"><input type="checkbox" data-input="${i}" ${value?'checked':''}>${label}</label>`;
 return `<label class="${options.wide?'wide':''}">${label}${control}</label>`;
}
async function request(route,body){
 const res=await fetch(route,body===undefined?{}:{method:'POST',headers:{'X-Editor':'local'},body:body instanceof Blob?body:JSON.stringify(body)});
 const result=await res.json();if(!res.ok)throw Error(result.error);return result;
}
async function lock(label,fn){
 if(busy)return;
 busy=true;document.body.setAttribute('inert','');notice(label);
 try{await fn()}catch(e){notice(e.message,true)}
 finally{busy=false;document.body.removeAttribute('inert')}
}
function install(result){
 ({data,categories,revision}=result);changed(false);
}
function go(next,p=null){view=next;editing=p;render();scrollTo(0,0)}
function update(){changed();render()}
function move(arr,i,j){
 if(i===j||i<0||j<0||j>=arr.length)return;
 arr.splice(j,0,arr.splice(i,1)[0]);update();
}
function arrows(arr,i,noun,max=arr.length){
 return '<div class="order">'+button('↑',()=>move(arr,i,i-1),'','Move '+noun+' up',i===0)+button('↓',()=>move(arr,i,i+1),'','Move '+noun+' down',i===max-1)+'</div>';
}
function feature(p){
 const f=data.settings.featured,idx=f.indexOf(p.slug);
 if(idx>=0)f.splice(idx,1);
 else{
  if(!p.cover||p.status!=='public')return notice('Choose a public project with a cover image.',true);
  if(f.length>=3)return notice('All three spots are filled. Unstar a project or change the selection under Homepage.',true);
  f.push(p.slug);
 }
 update();
}
function start(){
 const p={slug:'',title:'',summary:'',category:Object.keys(categories)[0],sections:[],status:'draft'};
 data.items.push(p);changed();go('edit',p);main.querySelector('input').focus();
}
function uniqueSlug(name){
 const stem=name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').slice(0,70).replace(/^-+|-+$/g,'')||'project';
 let slug=stem,n=2;
 while(data.items.some(p=>p!==editing&&p.slug===slug))slug=stem+'-'+n++;
 return slug;
}
function list(){
 const f=data.settings.featured;
 return `<div class="bar"><h1>Projects</h1>${button('＋ Add project',start,'primary')}</div>
 <p>Drag a row to reorder projects. Star up to three for Selected work.</p>
 <div class="tools">${Object.entries({all:'All',public:'Public',draft:'Drafts',placeholder:'Coming soon'}).map(([id,name])=>button(name+' '+data.items.filter(p=>id==='all'||id===p.status).length,()=>{filter=id;render()},filter===id?'active':'')).join('')}
 <input type="search" id="search" placeholder="Search projects" aria-label="Search projects" value="${esc(search)}"></div>
 <div id="rows">${data.items.map((p,i)=>{
 const featured=f.includes(p.slug),canMove=p.status!=='draft';
 return `<div class="row" data-row="${i}" draggable="${canMove}">
 <span class="handle" aria-hidden="true">${canMove?'⠿':''}</span>
 ${p.cover?`<img draggable="false" src="${media(p.slug,p.cover)}" alt="">`:'<div class="blank"></div>'}
 <div class="grow">${button(esc(display(p)),()=>go('edit',p),'title')}<div class="meta">${esc(categories[p.category])}</div></div>
 <span class="state ${p.status}">${visibility[p.status]}</span>
 ${canMove?arrows(data.items,i,'project',data.items.filter(x=>x.status!=='draft').length):'<div class="order"></div>'}
 ${button(featured?'★':'☆',()=>feature(p),'star '+(featured?'on':''),(featured?'Unfeature ':'Feature ')+display(p),p.status!=='public'||!p.cover)}
 ${button('Edit',()=>go('edit',p))}
 </div>`}).join('')}</div><p id="empty" hidden>No matching projects.</p>`;
}
function filterRows(){
 let count=0;
 main.querySelectorAll('[data-row]').forEach(row=>{
 const p=data.items[+row.dataset.row];
 row.hidden=!(filter==='all'||filter===p.status)||![p.title,p.tools,categories[p.category]].join(' ').toLowerCase().includes(search.toLowerCase());
 if(!row.hidden)count++;
 });
 $('#empty').hidden=count>0;
}
function upload(label,onFile,options={}){
 const i=uploads.push({onFile,...options})-1;
 const art=options.src?(options.video?`<video muted src="${options.src}"></video>`:`<img src="${options.src}" alt="">`):'';
 return `<label class="upload" data-upload="${i}">${art}<span>${label}</span><input type="file" aria-label="${label}" accept="${options.pdf?'application/pdf':options.video?'video/mp4':'image/jpeg,image/png,image/webp,image/avif'}" ${options.multi?'multiple':''}></label>`;
}
async function importFiles(index,fileList){
 const {onFile,video,multi,pdf}=uploads[index],files=Array.from(fileList);
 if(!multi&&files.length>1)return notice('Choose one file at a time.',true);
 if(!files.length)return;
 await lock('Adding media…',async()=>{
 const added=[];
 for(const file of files){
 if(file.size>48*1024*1024)throw Error('Choose a file smaller than 48 MB.');
 if(pdf?file.type!=='application/pdf':video?file.type!=='video/mp4':!file.type.startsWith('image/'))throw Error(pdf?'Choose a PDF.':video?'Choose an MP4.':'Choose an image.');
 let content=file;
 if(!video&&!pdf){
 const bitmap=await createImageBitmap(file);
 if(bitmap.width>2400||bitmap.height>2400||file.type==='image/jpeg'){
 const ratio=Math.min(1,2400/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
 canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);
 canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
 content=await new Promise(ok=>canvas.toBlob(ok,'image/webp',.92));
 }
 bitmap.close();
 }
 const {name}=await request('upload',content);
 added.push([name,file.name.replace(/\.[^.]+$/,'').replace(/[-_]+/g,' ')]);
 }
 for(const args of added)onFile(...args);
 update();notice('Media added. Save to keep it.');
 });
}
function project(){
 const p=editing,newItem=!original.has(p.slug),f=data.settings.featured;
 const back=()=>{if(!p.title.trim()&&newItem){if(!confirm('Discard this untitled project?'))return;data.items.splice(data.items.indexOf(p),1)}go('list')};
 const slugLabel=()=>{if(newItem){p.slug=uniqueSlug(p.title);$('#address').textContent=p.slug}};
 const previousStatus=p.status;
 const visible=v=>{
 if(v!=='public')data.settings.featured=f.filter(x=>x!==p.slug);
 if(v!=='draft' && previousStatus!=='draft'){render();return}
 data.items=data.items.filter(x=>x!==p);
 if(v==='draft')data.items.push(p);
 else data.items.splice(Math.max(0,data.items.filter(x=>x.status!=='draft').length-1),0,p);
 render();
 };
 return button('← All projects',back,'back plain')+`<div class="bar"><h1>${newItem?'New project':esc(display(p))}</h1>
 ${newItem?button('Discard project',()=>{if(confirm('Discard this new project?')){data.items=data.items.filter(x=>x!==p);data.settings.featured=f.filter(x=>x!==p.slug);go('list')}},'danger plain'):''}</div>
 <p class="meta">projects/<span id="address">${esc(p.slug)}</span>/</p>
 <section><div class="grid">
 ${field(p,'title','Project name',{after:slugLabel})}
 ${field(p,'status','Visibility',{list:visibility,after:visible})}
 ${field(p,'category','Category',{list:categories})}${field(p,'year','Year (optional)')}
 ${field(p,'summary','Short description',{rows:3,wide:true})}
 ${field(p,'role','My role') }${field(p,'tools','Tools, separated with |',{hint:'SolidWorks | 3D printing'})}
 </div><p>${p.status==='draft'?'Private draft. Only visible in Preview drafts.':p.status==='placeholder'?'Only the title appears in the gallery. Choose Public to fill this entry.':'Included on the next GitHub Pages deployment.'}</p></section>
 <section><h2>Cover image</h2>
 ${upload(p.cover?'Replace cover':'Choose or drop a cover image',(file,alt)=>{p.cover='images/'+file;p.alt=alt},{src:p.cover&&media(p.slug,p.cover)})}
 ${p.cover?`<div class="grid">${field(p,'alt','Image description') }${field(p,'caption','Caption (optional)')}</div>`+button('Remove cover',()=>{p.cover=p.alt=p.caption='';data.settings.featured=f.filter(x=>x!==p.slug);update()},'plain danger'):''}</section>
 <div class="bar"><h2>Project story</h2>${button('＋ Add section',()=>addSection(p))}</div>
 <p>Each section pairs text with a gallery. Drop several images at once to add a sequence.</p>
 ${p.sections.map((s,i)=>section(p,s,i)).join('')}
 ${p.sections.length?button('＋ Add section',()=>addSection(p)):''}
 <section><h2>Assembly video</h2>
 ${upload(p.video?'Replace MP4':'Choose or drop an MP4 · up to 48 MB',(file,alt)=>{p.video='images/'+file;p.video_caption=alt},{src:p.video&&media(p.slug,p.video),video:true})}
 ${p.video?field(p,'video_caption','Video description')+button('Remove video',()=>{p.video=p.video_caption='';update()},'danger plain'):''}</section>
 <section><h2>Report or drawings</h2><p>Visitors can download this document. Check it for private information before publishing.</p>
 ${upload(p.reportFile?'Replace attached PDF':'Attach PDF',(file,alt)=>{p.reportFile='images/'+file;p.reportLabel=alt},{pdf:true})}
 ${p.reportFile?field(p,'reportLabel','Download link text')+button('Remove PDF',()=>{p.reportFile=p.reportLabel='';update()},'plain danger'):''}</section>
 <section><h2>Reference link</h2><div class="grid">${field(p,'source','Website',{hint:'https://…'})}${field(p,'source_label','Link text')}</div></section>`;
}
function addSection(p){
 p.sections.push({title:'',text:'',pictures:[]});update();
 main.querySelectorAll('.section-title input').item(p.sections.length-1).focus();
}
function section(p,s,i){
 const a=s.pictures;
 return `<section><div class="line"><h3>Section ${i+1}</h3><div class="actions">${arrows(p.sections,i,'section')}
 ${button('Remove section',()=>{if(confirm('Remove section and its pictures?')){p.sections.splice(i,1);update()}},'plain danger')}</div></div>
 <div class="grid"><div class="wide section-title">${field(s,'title','Heading')}</div>${field(s,'text','Description',{rows:5,wide:true,hint:'Leave a blank line between paragraphs.'})}</div>
 ${field(s,'report','Show pictures as an expandable report (leave the description blank)',{check:true})}
 <details ${a.length<=5?'open':''}><summary>${a.length} images</summary>${a.map((pic,j)=>`<div class="mini"><img loading="lazy" src="${media(p.slug,pic.path)}" alt=""><div class="grow">${field(pic,'alt','Image description') }${field(pic,'caption','Caption')}</div>
 <div class="end">${arrows(a,j,'image') }${button('Use as cover',()=>{p.cover=pic.path;p.alt=pic.alt;p.caption=pic.caption;update();notice('Cover changed.')},'plain')}
 ${button('Remove',()=>{a.splice(j,1);update()},'plain danger')}</div></div>`).join('')}</details>
 ${upload('Choose or drop images',(file,alt)=>a.push({path:'images/'+file,alt,caption:''}),{multi:true})}
 </section>`;
}
function homepage(){
 const s=data.settings;
 const choices=Object.fromEntries([['','Empty slot'],...data.items.filter(p=>p.status==='public'&&p.cover).map(p=>[p.slug,p.title])]);
 return `<h1>Homepage</h1><section class="grid">
 ${field(s,'brand','Large homepage title') }${field(s,'discipline','Discipline') }${field(s,'lead','Introduction',{rows:4,wide:true})}
 </section><section><h2>Selected work</h2><p>Choose the projects that appear from left to right on the homepage.</p><div class="grid">
 ${[0,1,2].map(i=>field(s.featured,i,'Position '+(i+1),{list:choices,wide:true})).join('')}</div></section>
 <p>Keep the Rubik’s Cube project public with its cover to show the interactive viewer.</p>`;
}
function profile(){
 const p=data.profile;
 return `<h1>About &amp; contact</h1><section><h2>Portrait</h2>
 ${upload('Replace portrait',(file)=>p.photo=file,{src:media('@profile',p.photo)})}
 <div class="grid">${field(p,'name','Your name (top-left header)') }${field(p,'photoAlt','Photo description (optional)',{hint:'Leave blank to use your name'}) }
 ${field(p,'intro','Opening paragraph',{rows:3,wide:true})}${field(p,'bio','Biography',{rows:4,wide:true})}
 ${field(p,'education','Education',{rows:4}) }${field(p,'certifications','Certifications, one per line',{rows:4})}</div></section>
 <section><h2>Résumé</h2><p>Add a public PDF download beneath your biography.</p>
 ${upload(p.resume?'Replace attached résumé':'Attach résumé PDF',file=>p.resume=file,{pdf:true})}
 ${p.resume?button('Remove résumé',()=>{p.resume='';update()},'plain danger'):''}</section>
 <section><h2>Contact</h2><p>These details will appear in the public footer. Clear optional fields to hide them.</p>
 <div class="grid">${field(p,'email','Primary email') }${field(p,'secondary','Second email') }${field(p,'phone','Phone') }${field(p,'linkedin','LinkedIn URL') }${field(p,'grabcad','GrabCAD URL')}</div></section>`;
}
function pages(){
 return `<h1>GitHub Pages</h1>
 <section><h2>First upload checklist</h2><p>Review your contact information, the rights to share client work and any reports marked confidential. A public repository exposes all committed files, including previous versions. Only publish material you can share.</p></section>
 <section><h2>Review before publishing</h2>
 <p>Save changes builds your website on this computer. Preview shows the pages that will go live on your next push. Drafts stay on this computer.</p>
 <div class="actions">${button('Preview public site ↗',()=>preview(false))}${button('Preview drafts ↗',()=>preview(true))}</div>
 </section><section><h2>First publication</h2><p>In GitHub Desktop, choose File → Add local repository and select Portfolio Website. Review the changed files and commit them on main. Publish the repository when you are ready for its contents to be visible.</p>
 <p>On GitHub, open Settings → Pages and select GitHub Actions as the source. Under Actions, choose Deploy portfolio → Run workflow on main. The deploy job shows your site address.</p></section>
 <section><h2>Future updates</h2><p>Save here, review the preview, then use Commit to main and Push origin in GitHub Desktop. Each push rebuilds the public website.</p>
 <p>Moving a previously published project to Draft removes its page after deployment. Earlier versions can still be read in the repository’s history.</p></section>`;
}
let original;
function sync(result){
 const slug=editing?.slug;
 install(result);
 original=new Set(data.items.map(p=>p.slug));
 editing=data.items.find(p=>p.slug===slug);
 if(!editing&&view==='edit')view='list';
 render();
}
function render(){
 const opened=Array.from(main.querySelectorAll('details')).map(el=>el.open);
 const active=view==='edit'?'list':view;
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===active));
 actions=[];inputs=[];uploads=[];
 main.innerHTML=({list,edit:project,home:homepage,profile,pages})[view]();
 if(view==='list')filterRows();
 if(view==='edit')main.querySelectorAll('details').forEach((el,i)=>{if(opened[i]!==undefined)el.open=opened[i]});
}
async function commit(){
 data.settings.featured=data.settings.featured.filter(Boolean);
 const result=await request('save',{data,revision});
 sync(result);notice('Saved locally. Public preview rebuilt.');
}
function preview(drafts){
 if(busy)return;
 const win=window.open('about:blank','_blank');
 if(!win)return notice('Allow pop-ups for this editor to preview your work.',true);
 win.document.body.textContent='Preparing preview…';
 lock('Preparing preview…',async()=>{
  try{
   if(dirty)await commit();
   if(drafts)await request('preview',{});
   const rel=editing&&editing.status!=='placeholder'?'projects/'+editing.slug+'/index.html':'index.html';
   win.location.replace(new URL((drafts?'draft/':'preview/')+rel,location.href).href);
   notice(drafts?'Preview includes private drafts.':'Public preview opened.');
  }catch(e){win.close();throw e}
 });
}
main.addEventListener('click',e=>{const b=e.target.closest('[data-click]');if(b)actions[b.dataset.click]()});
main.addEventListener('input',e=>{
 const el=e.target;
 if(el.id==='search'){search=el.value;filterRows();return}
 if(el.dataset.input!==undefined){inputs[el.dataset.input](el.type==='checkbox'?el.checked:el.value);changed()}
});
main.addEventListener('change',e=>{if(e.target.type==='file')importFiles(e.target.closest('[data-upload]').dataset.upload,e.target.files)});
main.addEventListener('dragstart',e=>{
 const row=e.target.closest('[data-row]');
 if(row&&row.draggable){dragged=+row.dataset.row;e.dataTransfer.setData('text/plain',String(dragged))}
});
main.addEventListener('dragover',e=>{
 e.preventDefault();
 const el=e.target.closest('[data-upload],[data-row]');
 if(el)el.classList.add('over');
});
main.addEventListener('dragleave',e=>e.target.closest('[data-upload],[data-row]')?.classList.remove('over'));
main.addEventListener('drop',e=>{
 e.preventDefault();
 const el=e.target.closest('[data-upload],[data-row]');
 if(!el)return;el.classList.remove('over');
 if(el.dataset.upload!==undefined)return importFiles(el.dataset.upload,e.dataTransfer.files);
 if(dragged!==undefined&&el.draggable)move(data.items,dragged,+el.dataset.row);
 dragged=undefined;
});
main.addEventListener('dragend',()=>{dragged=undefined;main.querySelectorAll('.over').forEach(el=>el.classList.remove('over'))});
document.querySelector('nav').onclick=e=>{if(e.target.dataset.view)go(e.target.dataset.view)};
$('#brand').onclick=e=>{e.preventDefault();go('list')};
$('#save').onclick=()=>lock('Saving and rebuilding…',commit);
$('#preview').onclick=()=>preview(editing?.status==='draft');
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();$('#save').click()}});
request('state').then(result=>{sync(result);if(location.hash==='#add')start()}).catch(e=>notice(e.message,true));

