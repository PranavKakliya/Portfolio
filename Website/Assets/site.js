const scrollCue = document.querySelector('.scroll-cue');
if (scrollCue) {
  const dismiss = () => {
    if (window.scrollY <= 0) return;
    scrollCue.classList.add('dismissed');
    window.removeEventListener('scroll', dismiss);
  };
  window.addEventListener('scroll', dismiss, {passive:true});
  dismiss();
}

const controls = document.querySelector('[data-project-controls]');

if (controls) {
  const search = document.querySelector('.search input');
  search.parentElement.hidden = false;
  const filters = [...controls.querySelectorAll('[data-filter]')];
  const projects = [...document.querySelectorAll('[data-project-list] > li')];
  const count = controls.querySelector('[data-project-count]');
  const empty = document.querySelector('[data-empty-state]');
  let category = 'all';
  const library = controls.closest('.library');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function updateFlight() {
    const enabled = category === 'all' && !search.value.trim() && !motion.matches;
    library.toggleAttribute('data-flight-active', enabled);
    // Keep the model and Three.js out of reduced-motion page loads.
    const template = document.querySelector('[data-flight-scripts]');
    if (enabled && template) {
      for (const source of template.content.querySelectorAll('script')) {
        const script = document.createElement('script');
        script.async = false;
        script.src = source.src;
        script.onerror = () => library.classList.add('no-flight');
        document.head.append(script);
      }
      template.remove();
    }
  }
  motion.addEventListener('change', updateFlight);

  function updateProjects() {
    const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let visible = 0;
    for (const project of projects) {
      const matchesCategory = category === 'all' || project.dataset.category === category;
      const matchesSearch = terms.every(term => project.dataset.search.includes(term));
      project.hidden = !matchesCategory || !matchesSearch;
      if (!project.hidden) visible++;
    }
    count.textContent = `${visible} ${visible === 1 ? 'project' : 'projects'}`;
    empty.hidden = visible > 0;
    updateFlight();
  }

  function selectCategory(button) {
    category = button.dataset.filter;
    for (const filter of filters) filter.setAttribute('aria-pressed', String(filter === button));
    updateProjects();
  }

  for (const filter of filters) filter.addEventListener('click', () => selectCategory(filter));
  search.addEventListener('input', updateProjects);
  empty.querySelector('[data-reset]').addEventListener('click', () => {
    search.value = '';
    selectCategory(filters[0]);
    search.focus();
  });

  controls.hidden = false;
  updateProjects();
}

const views = document.querySelector('.views');
if (views) {
  const viewer = document.querySelector('rubiks-viewer');
  const buttons = views.querySelectorAll('button');
  const drawing = new Image();
  function fallback() {
    if (drawing.isConnected) return;
    drawing.src = buttons[0].dataset.view;
    drawing.alt = buttons[0].dataset.alt;
    viewer.before(drawing);
    views.hidden = false;
  }
  viewer.addEventListener('viewer-error', fallback);
  window.addEventListener('load', () => {
    if (!customElements.get('rubiks-viewer')) fallback();
  }, {once: true});
  for (const button of buttons) {
    button.addEventListener('click', () => {
      drawing.src = button.dataset.view;
      drawing.alt = button.dataset.alt;
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
    });
  }
}

const dialog = document.querySelector('dialog');
if (dialog?.showModal) {
  const viewport = dialog.querySelector('.viewport');
  const image = viewport.querySelector('img');
  const zoom = dialog.querySelector('[data-zoom]');
  const previous = dialog.querySelector('[data-prev]');
  const next = dialog.querySelector('[data-next]');
  const pictures = [...document.querySelectorAll('[data-picture]')];
  let group = [];
  let current = 0;

  function setZoom(expanded) {
    viewport.classList.toggle('zoomed', expanded);
    zoom.textContent = expanded ? 'Fit image' : 'Zoom in';
    viewport.scrollTo(0, 0);
  }

  function show(index) {
    current = (index + group.length) % group.length;
    const target = group[current];
    image.src = target.href;
    image.alt = target.querySelector('img').alt;
    dialog.querySelector('[data-caption]').textContent = target.parentElement.querySelector('figcaption')?.textContent || image.alt;
    dialog.querySelector('[data-position]').textContent = `${current + 1} / ${group.length}`;
    previous.disabled = next.disabled = group.length < 2;
    setZoom(false);
  }

  for (const picture of pictures) {
    picture.addEventListener('click', event => {
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      const report = picture.closest('.report');
      group = pictures.filter(item => item.closest('.report') === report);
      show(group.indexOf(picture));
      dialog.showModal();
    });
  }
  previous.onclick = () => show(current - 1);
  next.onclick = () => show(current + 1);
  zoom.onclick = image.onclick = () => setZoom(!viewport.classList.contains('zoomed'));
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(current - 1);
    if (event.key === 'ArrowRight') show(current + 1);
  });
}
