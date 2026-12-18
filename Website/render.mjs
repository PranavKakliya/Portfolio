import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const versions = {};
export const categories = {
  'product-manufacturing': 'Product design',
  'robotics-mechanisms': 'Mechanisms',
  aerospace: 'Aerospace',
  architecture: 'Architecture',
  'cad-studies': 'CAD studies',
};

export function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

const arrow = '<span aria-hidden="true">↗</span>';
const next = '<span aria-hidden="true">→</span>';
let profile, settings, byline;
export function configure(data) {
  for (const name of ['site.css','site.js','cansat.js','rubiks-viewer.js','three.min.js','cad-icon.png']) {
    const file = readFileSync(new URL('./Assets/' + name, import.meta.url));
    versions[name] = createHash('sha256').update(file).digest('hex').slice(0,12);
  }
  profile=data.profile;
  settings=data.settings;
  byline=profile.name;
}
const lines=value=>escapeHtml(value).replaceAll('\n','<br>');


function projectPath(project, root) {
  return `${root}projects/${project.slug}/index.html`;
}

function media(project, root, file) {
  return `${root}media/${project.slug}/${encodeURIComponent(file.slice('images/'.length))}`;
}

export function sharePath(project) {
  return project?.cover ? media(project, '', project.cover) : undefined;
}

function image(project, root, path, alt, eager = false) {
  return `<img src="${media(project,root,path)}" alt="${escapeHtml(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

function nav(root, active) {
  return `<a class="skip-link" href="#main">Skip to content</a>
  <header class="shell masthead">
    <a class="brand" href="${root}index.html"><img src="${root}assets/cad-icon.png?v=${versions['cad-icon.png']}" alt="">${escapeHtml(byline)}</a>
    <nav aria-label="Main">
      <a ${active ? `aria-current="${active}"` : ''} href="${root}projects/index.html">Projects</a>
      <a href="${root}index.html#about">About</a>
      <a href="#contact">Contact</a>
    </nav>
  </header>`;
}

function footer() {
  const {email,secondary,phone,linkedin,grabcad}=profile;
  const link=(href,text,icon='')=>href ? `<a href="${escapeHtml(href)}">${escapeHtml(text)} ${icon}</a>` : '';
  return `<footer id="contact"><div class="shell foot">
    <div><h2>Get in touch</h2><a class="email" href="mailto:${escapeHtml(email)}">${escapeHtml(email)} ${arrow}</a></div>
    <div>${secondary?link('mailto:'+secondary,secondary):''}${phone?link('tel:'+phone.replace(/[^+0-9]/g,''),phone):''}</div>
    <div>${link(linkedin,'LinkedIn',arrow)}${link(grabcad,'GrabCAD',arrow)}</div>
  </div></footer>`;
}

function layout({root, title, description, markup, canonical, shareImage, active = '', indexable}) {
  const documentTitle = title ? `${title} | ${byline}` : byline + ' | ' + settings.brand;
  return `<!doctype html>
<html lang="en"><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(documentTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  ${indexable ? '' : '<meta name="robots" content="noindex, nofollow">'}
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(documentTitle)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  ${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}"><meta property="og:url" content="${escapeHtml(canonical)}">` : ''}
  ${shareImage ? `<meta property="og:image" content="${escapeHtml(shareImage)}">` : ''}
  <link rel="icon" href="${root}assets/cad-icon.png?v=${versions['cad-icon.png']}" type="image/png">
  <link rel="stylesheet" href="${root}assets/site.css?v=${versions['site.css']}">
  <script src="${root}assets/site.js?v=${versions['site.js']}" defer></script>
  ${markup.includes('<rubiks-viewer') ? `<script src="${root}assets/three.min.js?v=${versions['three.min.js']}" defer></script>
  <script src="${root}assets/rubiks-viewer.js?v=${versions['rubiks-viewer.js']}" defer></script>` : ''}
  ${markup.includes('data-flight-canvas') ? `<template data-flight-scripts><script src="${root}assets/three.min.js?v=${versions['three.min.js']}" defer></script>
  <script src="${root}assets/cansat.js?v=${versions['cansat.js']}" defer fetchpriority="low"></script></template>` : ''}
</head><body>
  ${nav(root, active)}
  <main id="main" tabindex="-1">${markup}</main>
  ${footer()}
</body></html>`;
}

function card(project, root, onHome = false) {
  const search = [project.title, project.summary, categories[project.category], ...project.tools].join(' ').toLowerCase();
  const label = escapeHtml(project.title);
  const heading = onHome ? 'h3' : 'h2';
  if (project.placeholder) return `<li class="project-item" data-category="${project.category}" data-search="${escapeHtml(search)}">
    <div class="project-card placeholder">
      <div class="card-media" aria-hidden="true"></div>
      <div class="card-copy"><h2>${label}</h2><p class="metadata">Coming soon</p></div>
    </div></li>`;
  return `<li class="project-item" data-category="${project.category}" data-search="${escapeHtml(search)}">
    <a class="project-card" href="${projectPath(project,root)}">
      ${project.cover ? `<div class="card-media">${image(project,root,project.cover,project.alt)}</div>` : ''}
      <div class="card-copy"><${heading}>${label} ${arrow}</${heading}>
      <p class="metadata">${escapeHtml(categories[project.category])}${project.tools.length ? ' / '+escapeHtml(project.tools[0]) : ''}</p>
      ${onHome || !project.cover ? `<p class="description">${escapeHtml(project.summary)}</p>` : ''}</div>
    </a>
  </li>`;
}

function specimen(project,root='./') {
  if (!project) return '';
  return `<figure class="specimen">
    <div class="drawing">
      <noscript>${image(project,root,project.cover,project.alt,true)}</noscript>
      <rubiks-viewer></rubiks-viewer>
    </div>
    <figcaption>
      ${root==='./' ? `<a class="model-name" href="${projectPath(project,root)}">${escapeHtml(project.title)} ${arrow}</a>` : '<span class="model-name">Interactive assembly</span>'}
      <span class="drag-hint">Drag to rotate</span>
      <div class="views" hidden role="group" aria-label="Model view">
        <button type="button" aria-pressed="true" data-view="${media(project,root,project.cover)}" data-alt="${escapeHtml(project.alt)}">Assembly</button>
        <button type="button" aria-pressed="false" data-view="${media(project,root,project.hero)}" data-alt="${escapeHtml(project.heroAlt)}">Section</button>
      </div>
    </figcaption></figure>`;
}

export function homepage(featured, specimenProject, options) {
  const root = './';
  const markup = `<section class="shell hero">
    <div class="intro">
      <p class="kicker">${escapeHtml(settings.discipline)}</p>
      <h1>${escapeHtml(settings.brand)}</h1>
      <p class="lead">${lines(settings.lead)}</p>
      <a class="action" href="${featured.length ? '#selected' : 'projects/index.html'}">Explore projects ${featured.length ? '<span class="scroll-cue" aria-hidden="true">↓</span>' : next}</a>
    </div>
    ${specimen(specimenProject)}
  </section>
  ${featured.length ? `<section class="shell selected" id="selected">
    <div class="section-head"><h2>Selected work</h2><a href="projects/index.html">All projects ${next}</a></div>
    <ul class="grid" role="list">${featured.map(project => card(project,root,true)).join('')}</ul>
  </section>` : ''}
  <section class="shell about" id="about">
    <h2>About me</h2>
    <img class="portrait" src="assets/${profile.photo}" width="1086" height="1448" loading="lazy" alt="${escapeHtml(profile.photoAlt?.trim() || profile.name.trim())}">
    <div><p class="lead">${lines(profile.intro)}</p>
    <p>${lines(profile.bio)}</p>${profile.resume?'<a class="action" href="assets/resume.pdf" download>Download résumé ↓</a>':''}</div>
    <div class="credentials"><h3>Education</h3><p>${lines(profile.education)}</p><h3>Certifications</h3><p>${lines(profile.certifications)}</p></div>
  </section>`;
  return layout({root, description: 'Mechanical design, CAD and prototyping projects by ' + byline + '.', markup, ...options});
}

export function projectIndex(projects, options) {
  const root = '../';
  const choices = Object.entries(categories).filter(([key]) => projects.some(project => project.category === key));
  const markup = `<div data-flight-layer aria-hidden="true"><canvas data-flight-canvas></canvas></div>
  <section class="shell library">
    <div class="library-head"><h1>Projects</h1>
      <label class="search" hidden><span class="sr-only">Search projects</span><input type="search" placeholder="Search projects or tools" autocomplete="off"></label>
    </div>
    <div class="project-controls" data-project-controls hidden>
      <div class="filters" role="group" aria-label="Filter by discipline">
        <button type="button" aria-pressed="true" data-filter="all">All</button>
        ${choices.map(([key, value]) => `<button type="button" aria-pressed="false" data-filter="${key}">${escapeHtml(value)}</button>`).join('')}
      </div>
      <div class="library-status">
        <button type="button" data-flight-toggle hidden>Pause motion</button>
        <p class="count" data-project-count role="status"></p>
      </div>
    </div>
    <ul class="grid" data-project-list role="list">${projects.map(project => card(project,root)).join('')}</ul>
    <svg class="telemetry" viewBox="0 0 240 172" aria-hidden="true" focusable="false" fill="none" stroke="#373833" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
      <!-- Canopy, uprights and folding table -->
      <path fill="#e1e0d9" d="M7 172V66h5v106m151 0V66h5v106"/>
      <path fill="#faf9f5" d="M4 50Q47 34 84 4q3-3 6 0 37 30 81 46v20H4Z"/>
      <path fill="#edece6" stroke="none" d="M5 51h165v18H5Z"/>
      <path stroke="#b6b6ac" stroke-width="1" d="M12 51h45m60 0h47"/>
      <path fill="#b88b62" d="M43 172v-32h5v32m80 0v-32h5v32M54 143v20h4v-20m60 0v20h4v-20"/>
      <path fill="#e0bd96" d="m37 138 13-13h76l13 13v5H37Z"/>
      <path d="M37 138h102"/>
      <!-- Laptop and radio -->
      <rect x="56" y="100" width="36" height="25" rx="2" fill="#484b4c"/>
      <path fill="#586a74" d="M59 103h30v19H59Z"/>
      <path stroke="#9dacb3" d="m61 111 6-6m-6 11 11-11"/>
      <path fill="#606064" d="M56 125h36l6 9H50Z"/>
      <path d="M60 128h28m-20 3h12"/>
      <path fill="#42748c" d="M104 133v-18l5-5h9l5 5v18Z"/>
      <path stroke="#bfd9de" d="M108 124h10m-10 4h6m-2-16v5"/>
      <circle cx="118" cy="119" r="1.75" fill="#ffd17e" stroke="none"/>
      <!-- Coax and helical antenna -->
      <path d="M123 119c35 0 25 44 84 44"/>
      <path fill="#55575a" d="M197 172v-5h9v-11h5V45a2.5 2.5 0 0 1 5 0v111h5v11h9v5Z"/>
      <path d="M206 167h15m-11-11h7m-2-108q16 3-1 7t0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0 8"/>
      <path d="M208 36q6-5 12 0m-17-5q11-10 22 0m-27-5q16-15 32 0"/>
    </svg>
    <div class="empty-state" data-empty-state hidden><p>No projects match your search.</p><button type="button" data-reset>Show all projects</button></div>
  </section>`;
  return layout({root, title: 'Projects', active: 'page', description: 'Explore engineering, manufacturing, architecture and CAD studies by ' + byline + '.', markup, ...options});
}

function figure(project, root, file, alt, caption, eager = false) {
  return `<figure><a class="enlarge" href="${media(project,root,file)}" data-picture>${image(project,root,file,alt,eager)}</a>
    ${caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ''}</figure>`;
}

function renderBody(project, root) {
  return project.sections.map(({title,text,pictures,report})=>{
    const paragraphs=text.split(/\n\s*\n/).filter(Boolean).map(t=>'<p>'+lines(t)+'</p>').join('');
    const heading = title ? `<h2>${escapeHtml(title)}</h2>` : '';
    const isReport = report && pictures.length && !text;
    const gallery = pictures.map(p=>figure(project,root,p.path,p.alt,isReport ? '' : p.caption || p.alt)).join('');
    if (isReport) return `<details class="report"><summary>${escapeHtml(title)} <small>${pictures.length} pages</small></summary>
      <div class="plates">${gallery}</div></details>`;
    return `<section class="chapter"><div class="chapter-text">${heading}${paragraphs}</div>
      ${gallery ? `<div class="plates">${gallery}</div>` : ''}</section>`;
  }).join('');
}

const viewer = `<dialog aria-label="Image viewer">
  <div class="viewer-tools"><button type="button" data-prev aria-label="Previous image">←</button>
    <span data-position></span><button type="button" data-next aria-label="Next image">→</button>
    <button type="button" data-zoom>Zoom in</button><button type="button" data-close>Close ×</button></div>
  <div class="viewport"><img alt=""></div><p data-caption aria-live="polite"></p>
</dialog>`;

export function projectPage(project, related, options) {
  const root = '../../';
  const markup = `<article class="shell">
    <a class="back" href="../index.html">← All projects</a>
    <div class="opening">
      <div><p class="kicker">${escapeHtml(categories[project.category])}${project.year ? ` / ${project.year}` : ''}${project.draft?' / Draft':''}</p>
        <h1>${escapeHtml(project.title)}</h1><p class="lead">${escapeHtml(project.summary)}</p>
        <dl>${project.role ? `<dt>My role</dt><dd>${escapeHtml(project.role)}</dd>` : ''}
          ${project.tools.length ? `<dt>Tools</dt><dd>${project.tools.map(escapeHtml).join(' · ')}</dd>` : ''}</dl>
        ${project.source ? `<a class="reference" href="${escapeHtml(project.source)}">${escapeHtml(project.source_label || 'Project reference')} ${arrow}</a>` : ''}
        ${project.reportFile ? `<p><a class="reference" download href="${media(project,root,project.reportFile)}">${escapeHtml(project.reportLabel || 'Download report')} (PDF) ↓</a></p>` : ''}
      </div>
      ${project.slug === 'rubiks-cube' && project.hero && project.cover ? specimen(project,root) : project.cover ? figure(project,root,project.cover,project.alt,project.caption,true):''}
    </div>
    ${project.video ? `<section class="chapter"><div class="chapter-text"><h2>Assembly video</h2>
      <p>${escapeHtml(project.video_caption)}</p>
      <a class="reference" href="${media(project,root,project.video)}" download>Download MP4 ↓</a></div>
      <video controls playsinline preload="metadata" ${project.cover ? `poster="${media(project,root,project.cover)}"` : ''} aria-label="${escapeHtml(project.video_caption)}" src="${media(project,root,project.video)}"></video></section>` : ''}
    ${project.slug === 'rubiks-cube' && project.hero && project.cover ? `<section class="chapter"><div class="chapter-text"><h2>Assembly view</h2><p>Drag to rotate the cube or use the arrow keys. Choose Turn layers and swipe a face to make a move. Explode separates the pieces. Section lets you slide the cut through the assembly.</p></div><div class="plates">${figure(project,root,project.cover,project.alt,'Assembled cube')}</div></section>` : ''}
    ${renderBody(project,root)}
    ${project.cover || project.images.length ? viewer : ''}
  </article>
  <nav class="shell more" aria-label="More projects"><a href="../index.html">← All projects</a>${related ? `<a href="${projectPath(related,root)}">${escapeHtml(related.title)} ${next}</a>` : ''}</nav>`;
  return layout({root,title:project.title,active:'location',description:project.summary,markup,...options});
}
