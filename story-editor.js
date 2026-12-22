(() => {
  if (new URLSearchParams(location.search).get('edit') !== 'story') return;

  const map = document.getElementById('map');
  const pageNumber = document.getElementById('pg');
  const storageKey = 'wedding-story-layout-v1';
  const chapters = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  const sheetGroups = [
    ['Paper clippings', 'booklover-paper-collage', 1, 49],
    ['Pressed foliage', 'foliage-design-elements', 1, 22],
    ['Vintage objects', 'vintage-object-stickers', 1, 19],
    ['Floral paper craft', 'vintage-paper-craft-collage', 1, 17],
    ['Retro scrapbook', 'vintage-retro-scrapbook-stickers', 7, 23],
    ['Antique keepsakes', 'antique-ephemera', 1, 16]
  ];
  const cutouts = [
    'retro-paper-airplane', 'object-camera', 'object-ticket', 'object-moon',
    'object-gingham-bow', 'newspaper-heart-transparent', 'vintage-cats-transparent',
    'flower-book-transparent', 'retro-butterfly', 'retro-floral-bouquet',
    'paper-mushroom', 'paper-moth', 'paper-message-card', 'paper-book-bouquet',
    'foliage-pink-blossom', 'foliage-olive-sprig', 'foliage-dusty-rose',
    'book-love-clipping', 'book-daisy-bouquet', 'book-butterfly-page',
    'antique-clock', 'vintage-cassette', 'brass-key', 'kraft-envelopes',
    'potted-succulents', 'ivory-candles', 'paper-blue-bird', 'botanical-stamp',
    'paintbrush-jar',
    ...sheetGroups.flatMap(([, prefix, start, end]) =>
      Array.from({ length: end - start + 1 }, (_, i) =>
        prefix + '-' + String(i + start).padStart(2, '0')))
  ];
  let edits;
  try { edits = JSON.parse(localStorage.getItem(storageKey)) || {}; }
  catch { edits = {}; }

  const panel = document.createElement('form');
  panel.className = 'story-editor';
  panel.innerHTML = `
    <details open>
      <summary>Story layout editor</summary>
      <p>Select an item on the page or use the list. Drag to move it.</p>
      <label>Item <select name="item"></select></label>
      <div class="story-editor-fields">
        <label>Left / right <input name="x" type="number" step="1"></label>
        <label>Up / down <input name="y" type="number" step="1"></label>
        <label>Size (%) <input name="size" type="number" min="25" max="300"></label>
        <label>Tilt (°) <input name="tilt" type="number" min="-180" max="180"></label>
      </div>
      <label class="story-editor-copy">Text <textarea name="copy" rows="2"></textarea></label>
      <button type="button" data-remove>Remove selected item</button>
      <button type="button" data-reset>Reset selected item</button>
      <details class="story-cutout-drawer">
        <summary>Cutout drawer</summary>
        <label>Collection <select data-cutout-group></select></label>
        <div class="story-cutout-grid"></div>
      </details>
      <button type="button" data-export>Export edits</button>
      <p role="status" data-status></p>
    </details>`;
  document.body.append(panel);
  panel.addEventListener('submit', event => event.preventDefault());

  const fields = panel.elements;
  const itemList = fields.namedItem('item');
  const status = panel.querySelector('[data-status]');
  const removeButton = panel.querySelector('[data-remove]');
  const drawer = panel.querySelector('.story-cutout-drawer');
  const cutoutGrid = panel.querySelector('.story-cutout-grid');
  const cutoutGroup = panel.querySelector('[data-cutout-group]');
  cutoutGroup.add(new Option('All cutouts', ''));
  cutoutGroup.add(new Option('Original drawer', 'original'));
  for (const [label, prefix] of sheetGroups) cutoutGroup.add(new Option(label, prefix));
  cutoutGroup.addEventListener('change', () => {
    for (const button of cutoutGrid.children) {
      button.hidden = Boolean(cutoutGroup.value && button.dataset.group !== cutoutGroup.value);
    }
  });
  const items = new Map();
  const names = new Map();
  let selected;
  let drag;
  let chapter;

  for (const item of map.querySelectorAll('.it[data-k], .card .pc')) {
    // Some decorations are intentionally hidden in the published chapter.
    if (getComputedStyle(item).display === 'none') continue;
    const page = item.closest('.it[data-k]').dataset.k;
    const kind = item.classList.contains('card') ? 'Photo'
      : item.classList.contains('ttl') ? 'Title'
      : item.classList.contains('txt') ? 'Caption'
      : item.classList.contains('notew') ? 'Note'
      : item.matches('.cinema-ticket,.tickw') ? 'Ticket'
      : item.matches('.tp') ? 'Tape'
      : item.matches('.scrap') ? 'Paper layer'
      : item.matches('.clip') ? 'Paper clip'
      : item.matches('.pc') ? 'Photo corner'
      : item.matches('.tagw') ? 'Tag'
      : item.matches('.stw') ? 'Stamp'
      : 'Sticker';
    const group = page + ':' + kind;
    const index = (names.get(group) || 0) + 1;
    names.set(group, index);
    const key = group + ':' + index;
    item.dataset.editorKey = key;
    const copy = kind === 'Note' ? item.querySelector('.note')
      : kind === 'Title' || kind === 'Caption' ? item : null;
    items.set(key, { key, item, copy, page: Number(page), label: kind + ' ' + index,
      original: { x: 0, y: 0, size: 100, tilt: parseFloat(getComputedStyle(item).getPropertyValue('--r')) || 0,
        copy: copy?.textContent } });
  }

  function values(entry) {
    return { ...entry.original, ...edits[entry.key] };
  }

  function render(entry) {
    const { x, y, size, tilt, copy, removed } = values(entry);
    entry.item.hidden = Boolean(removed) || (entry.added && Number(entry.item.dataset.k) !== chapter);
    entry.item.style.translate = x + 'px ' + y + 'px';
    entry.item.style.scale = String(size / 100);
    // Replace the base rotation in editor mode, including chapter-specific CSS.
    entry.item.style.setProperty('--editor-tilt', tilt + 'deg');
    if (entry.copy) entry.copy.textContent = copy;
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(edits));
      status.textContent = 'Saved in this browser.';
    } catch {
      status.textContent = 'Browser storage is unavailable. Export to keep your edits.';
    }
  }

  function select(entry) {
    selected?.item.classList.remove('editor-selected');
    selected = entry;
    if (!entry) return;
    selected.item.classList.add('editor-selected');
    itemList.value = entry.key;
    const current = values(entry);
    for (const name of ['x', 'y', 'size', 'tilt']) fields[name].value = current[name];
    fields.copy.closest('label').hidden = !entry.copy;
    fields.copy.value = current.copy ?? '';
    removeButton.textContent = current.removed ? 'Restore selected item' : 'Remove selected item';
  }

  function updateChapter(preferredKey) {
    chapter = chapters.indexOf(pageNumber.textContent.split(' ')[0]);
    itemList.replaceChildren();
    for (const entry of items.values()) {
      const active = entry.page === chapter;
      entry.item.classList.toggle('editor-active', active);
      if (entry.added) render(entry);
      if (active) itemList.add(new Option(entry.label + (values(entry).removed ? ' (removed)' : ''), entry.key));
    }
    select(items.get(preferredKey || itemList.value));
  }

  function cutoutName(asset) {
    const group = sheetGroups.find(([, prefix]) => asset.startsWith(prefix + '-'));
    if (group) return group[0] + ' ' + Number(asset.slice(group[1].length + 1));
    return asset.replace(/^(retro|paper|object|book|foliage)-/, '')
      .replace(/-transparent$/, '').replaceAll('-', ' ');
  }

  function mountCutout(key, placement) {
    const { asset, page, left, top } = placement;
    if (!cutouts.includes(asset) || !chapters[page] || !Number.isFinite(left) || !Number.isFinite(top)) return;
    const item = document.createElement('div');
    item.className = 'it page-sticker editor-added';
    item.dataset.k = page;
    item.dataset.editorKey = key;
    item.style.setProperty('--x', left + 'px');
    item.style.setProperty('--y', top + 'px');
    const img = document.createElement('img');
    img.src = 'assets/stickers/' + asset + '.png';
    img.alt = '';
    item.append(img);
    map.append(item);
    items.set(key, { key, item, page, added: true, label: cutoutName(asset),
      original: { x: 0, y: 0, size: 100, tilt: 0 } });
  }

  for (const [key, edit] of Object.entries(edits)) {
    if (edit?.placement) mountCutout(key, edit.placement);
  }
  for (const asset of cutouts) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.group = sheetGroups.find(([, prefix]) => asset.startsWith(prefix + '-'))?.[1] || 'original';
    button.title = 'Add ' + cutoutName(asset);
    const img = document.createElement('img');
    img.src = 'assets/stickers/' + asset + '.png';
    img.alt = button.title;
    img.loading = 'lazy';
    button.append(img);
    button.addEventListener('click', () => {
      const paper = map.querySelector('.scrap[data-k="' + chapter + '"]');
      if (!paper) return;
      const left = parseFloat(paper.style.getPropertyValue('--x')) + paper.offsetWidth / 2 - 40;
      const top = parseFloat(paper.style.getPropertyValue('--y')) + paper.offsetHeight / 2 - 40;
      const key = 'cutout:' + Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      const placement = { asset, page: chapter, left, top };
      edits[key] = { placement };
      mountCutout(key, placement);
      updateChapter(key);
      drawer.open = false;
      save();
    });
    cutoutGrid.append(button);
  }

  for (const entry of items.values()) render(entry);
  updateChapter();
  new MutationObserver(() => updateChapter()).observe(pageNumber, { childList: true });
  itemList.addEventListener('change', () => select(items.get(itemList.value)));

  panel.addEventListener('input', event => {
    const field = event.target;
    if (!selected || field === itemList) return;
    const value = field === fields.copy ? field.value : field.valueAsNumber;
    if (field !== fields.copy && (!Number.isFinite(value) || !field.validity.valid)) return;
    edits[selected.key] = { ...edits[selected.key], [field.name]: value };
    render(selected);
    save();
  });

  map.addEventListener('pointerdown', event => {
    const item = event.target.closest('.editor-active');
    if (!item || event.button !== 0) return;
    select(items.get(item.dataset.editorKey));
    let transform = new DOMMatrixReadOnly(getComputedStyle(map).transform);
    if (item.matches('.pc')) {
      const photo = getComputedStyle(item.closest('.card'));
      transform = transform.multiply(new DOMMatrixReadOnly(photo.transform))
        .scale(parseFloat(photo.scale) || 1);
    }
    drag = { entry: selected, id: event.pointerId, start: values(selected),
      x: event.clientX, y: event.clientY, inverse: transform.inverse() };
    item.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  map.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const offset = new DOMPoint(event.clientX - drag.x, event.clientY - drag.y, 0, 0)
      .matrixTransform(drag.inverse);
    const x = Math.round(drag.start.x + offset.x);
    const y = Math.round(drag.start.y + offset.y);
    edits[drag.entry.key] = { ...edits[drag.entry.key], x, y };
    render(drag.entry);
    if (selected === drag.entry) {
      fields.x.value = x;
      fields.y.value = y;
    }
  });
  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    save();
  }
  map.addEventListener('pointerup', finishDrag);
  map.addEventListener('lostpointercapture', finishDrag);

  panel.querySelector('[data-reset]').addEventListener('click', () => {
    if (!selected) return;
    if (selected.added) edits[selected.key] = { placement: edits[selected.key].placement };
    else delete edits[selected.key];
    render(selected);
    updateChapter(selected.key);
    save();
  });
  removeButton.addEventListener('click', () => {
    if (!selected) return;
    edits[selected.key] = { ...edits[selected.key], removed: !values(selected).removed };
    render(selected);
    updateChapter(selected.key);
    save();
  });
  panel.querySelector('[data-export]').addEventListener('click', () => {
    const file = new Blob([JSON.stringify(edits, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'story-layout.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
})();
