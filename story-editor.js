(() => {
  const editorMode = new URLSearchParams(location.search).get('edit') === 'story';
  const published = window.publishedStoryLayout || {};

  const map = document.getElementById('map');
  const pageNumber = document.getElementById('pg');
  const storageKey = 'wedding-story-layout-v1';
  const chapters = map.dataset.chapters.split(' ');
  const sheetGroups = [
    ['Music doodles', 'music-notes', 1, 12],
    ['Botanical labels', 'botanical-labels', 1, 19],
    ['Botanical papers', 'botanical-papers', 1, 11],
    ['Doodle hearts', 'doodle-hearts', 1, 45],
    ['Torn ephemera', 'torn-ephemera', 1, 11],
    ['Wedding keepsakes', 'wedding-keepsakes', 1, 11],
    ['Love notes', 'love-notes', 1, 31],
    ['Vintage heirlooms', 'heirloom-grid', 1, 49],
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
  let edits = structuredClone(published);
  if (editorMode) {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) edits = JSON.parse(saved) || edits;
    } catch { /* Use the published layout if browser storage is unavailable. */ }
  }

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
      <details>
        <summary>Arrange and shortcuts</summary>
        <button type="button" data-action="copy">Copy</button>
        <button type="button" data-action="cut">Cut</button>
        <button type="button" data-action="paste">Paste</button>
        <button type="button" data-action="undo">Undo</button>
        <button type="button" data-action="redo">Redo</button>
        <button type="button" data-action="flipX">Flip horizontal</button>
        <button type="button" data-action="flipY">Flip vertical</button>
        <div role="group" aria-label="Layer order">
          <button type="button" data-layer="forward">Bring forward</button>
          <button type="button" data-layer="backward">Send backward</button>
          <button type="button" data-layer="front">Bring to front</button>
          <button type="button" data-layer="back">Send to back</button>
        </div>
        <label>Align to paper
          <select data-align>
            <option value="">Choose alignment</option>
            <option value="left">Left</option><option value="center">Center horizontally</option><option value="right">Right</option>
            <option value="top">Top</option><option value="middle">Center vertically</option><option value="bottom">Bottom</option>
          </select>
        </label>
        <p>Ctrl / Cmd + C, X, V, Z. Redo with Ctrl / Cmd + Shift + Z or Ctrl + Y. Delete removes the selected item.</p>
      </details>
      <details class="story-cutout-drawer">
        <summary>Cutout drawer</summary>
        <label>Collection <select data-cutout-group></select></label>
        <div class="story-cutout-grid"></div>
      </details>
      <button type="button" data-export>Export edits</button>
      <p role="status" data-status></p>
    </details>`;
  if (editorMode) document.body.append(panel);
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
  let clipboard;
  const undoStack = [];
  const redoStack = [];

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

  for (const [key, selector, label] of [
    ['home:judylyn', '.hero .first-name', 'Homepage · Judylyn'],
    ['home:bryan', '.hero .second-line > span:not(.name-amp)', 'Homepage · Bryan'],
    ['home:ampersand', '.hero .name-amp', 'Homepage · &']
  ]) {
    const item = document.querySelector(selector);
    if (!item) continue;
    item.dataset.editorKey = key;
    items.set(key, { key, item, copy: item, page: -1, label,
      original: { x: 0, y: 0, size: 100, tilt: 0, copy: item.textContent } });
  }

  function values(entry) {
    return { ...entry.original, ...edits[entry.key] };
  }

  function render(entry) {
    const { x, y, size, tilt, copy, removed, flipX, flipY } = values(entry);
    entry.item.hidden = Boolean(removed) || (editorMode && entry.added && entry.page !== chapter);
    entry.item.classList.add('story-layout-item');
    entry.item.style.translate = entry.page === -1
      ? 'calc(' + x + ' * var(--home-name-x-unit, 1px)) ' + y + 'px'
      : x + 'px ' + y + 'px';
    entry.item.style.scale = (size / 100 * (flipX ? -1 : 1)) + ' ' + (size / 100 * (flipY ? -1 : 1));
    if (entry.page === -1) {
      entry.item.style.setProperty('--home-name-x', x);
      entry.item.style.setProperty('--home-name-y', y + 'px');
      entry.item.style.setProperty('--home-name-size', size / 100);
      const transforms = [];
      if (tilt) transforms.push('rotate(' + tilt + 'deg)');
      if (flipX || flipY) transforms.push('scale(' + (flipX ? -1 : 1) + ',' + (flipY ? -1 : 1) + ')');
      entry.item.style.setProperty('--home-name-rotation', transforms.join(' ') || 'none');
    }
    // Replace the base rotation in editor mode, including chapter-specific CSS.
    entry.item.style.setProperty('--editor-tilt', tilt + 'deg');
    entry.item.style.zIndex = Number.isInteger(edits[entry.key]?.layer) ? edits[entry.key].layer : '';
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

  function record(before) {
    const current = JSON.stringify(edits);
    if (before === current) return;
    before ??= current;
    undoStack.push(before);
    if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0;
  }

  function restoreHistory(from, to) {
    if (!from.length) return;
    const key = selected?.key;
    to.push(JSON.stringify(edits));
    edits = JSON.parse(from.pop());
    for (const entry of items.values()) {
      if (!entry.added) continue;
      entry.item.remove();
      items.delete(entry.key);
    }
    mountSavedItems();
    updateChapter(key);
    for (const entry of items.values()) render(entry);
    save();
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
      const active = entry.page === chapter || entry.page === -1;
      entry.item.classList.toggle('editor-active', active);
      if (entry.added) render(entry);
      if (active) itemList.add(new Option(entry.label + (values(entry).removed ? ' (removed)' : ''), entry.key));
    }
    const preferred = items.get(preferredKey);
    select(preferred && (preferred.page === chapter || preferred.page === -1) ? preferred : items.get(itemList.value));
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
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = 'assets/stickers/' + asset + '.png';
    img.alt = '';
    item.append(img);
    map.append(item);
    items.set(key, { key, item, page, added: true, label: cutoutName(asset),
      original: { x: 0, y: 0, size: 100, tilt: 0 } });
  }

  function mountCopy(key, placement) {
    const source = items.get(placement.source);
    if (!source || source.added || !chapters[placement.page]) return;
    const item = source.item.cloneNode(true);
    const photo = placement.photo || published[key]?.placement?.photo;
    const image = item.querySelector('.photo img');
    if (image && Array.isArray(photo) && /^(?:DSC|IMG_)\d+\.jpg$/.test(photo[0])) {
      image.src = 'assets/story-photos/' + photo[0];
      image.alt = photo[1] || '';
    }
    item.classList.remove('hid', 'editor-active', 'editor-selected');
    // A photo's corners stay attached to the duplicate photo.
    for (const child of item.querySelectorAll('[data-editor-key]')) {
      child.removeAttribute('data-editor-key');
      child.classList.remove('editor-active', 'editor-selected');
    }
    item.classList.add('it');
    item.dataset.k = placement.page;
    item.dataset.editorKey = key;
    item.style.setProperty('--x', placement.left + 'px');
    item.style.setProperty('--y', placement.top + 'px');
    if (item.matches('.pc')) item.style.cssText += ';left:var(--x);top:var(--y);right:auto;bottom:auto';
    map.append(item);
    const copy = source.copy === source.item ? item : item.querySelector('.note');
    items.set(key, { key, item, copy, page: placement.page, added: true, label: source.label + ' copy',
      original: source.original });
  }

  function mountSavedItems() {
    for (const [key, edit] of Object.entries(edits)) {
      if (edit?.placement?.source) mountCopy(key, edit.placement);
      else if (edit?.placement) mountCutout(key, edit.placement);
    }
  }
  mountSavedItems();

  if (!editorMode) {
    for (const entry of items.values()) {
      if (edits[entry.key]) render(entry);
      entry.item.classList.remove('hid');
    }
    return;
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
      record();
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
  itemList.addEventListener('change', () => {
    const entry = items.get(itemList.value);
    select(entry);
    if (entry?.page === -1) document.querySelector('.hero').scrollIntoView({block:'start'});
  });

  panel.addEventListener('input', event => {
    const field = event.target;
    if (!selected || field === itemList) return;
    const value = field === fields.copy ? field.value : field.valueAsNumber;
    if (field !== fields.copy && (!Number.isFinite(value) || !field.validity.valid)) return;
    record();
    edits[selected.key] = { ...edits[selected.key], [field.name]: value };
    render(selected);
    save();
  });

  function parentTransform(item) {
    if (!map.contains(item)) {
      const unit = matchMedia('(max-width: 520px)').matches ? Math.min(1, innerWidth * .0016) : 1;
      return new DOMMatrixReadOnly().scale(unit, 1);
    }
    let transform = new DOMMatrixReadOnly(getComputedStyle(map).transform);
    if (item.parentElement !== map && item.matches('.pc')) {
      const photo = getComputedStyle(item.closest('.card'));
      transform = transform.multiply(new DOMMatrixReadOnly(photo.transform))
        .scale(...(photo.scale === 'none' ? [1, 1] : photo.scale.split(' ').map(Number)));
    }
    return transform;
  }

  document.addEventListener('pointerdown', event => {
    const item = event.target.closest('.editor-active');
    if (!item || event.button !== 0) return;
    select(items.get(item.dataset.editorKey));
    drag = { entry: selected, id: event.pointerId, start: values(selected),
      x: event.clientX, y: event.clientY, inverse: parentTransform(item).inverse(), before: JSON.stringify(edits) };
    item.setPointerCapture(event.pointerId);
    document.activeElement?.blur();
    event.preventDefault();
  });
  document.addEventListener('pointermove', event => {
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
    record(drag.before);
    drag = null;
    save();
  }
  document.addEventListener('pointerup', finishDrag);
  document.addEventListener('lostpointercapture', finishDrag);

  panel.querySelector('[data-reset]').addEventListener('click', () => {
    if (!selected) return;
    record();
    if (selected.added) edits[selected.key] = { placement: edits[selected.key].placement };
    else delete edits[selected.key];
    render(selected);
    updateChapter(selected.key);
    save();
  });
  removeButton.addEventListener('click', () => {
    if (!selected) return;
    record();
    edits[selected.key] = { ...edits[selected.key], removed: !values(selected).removed };
    render(selected);
    updateChapter(selected.key);
    save();
  });

  function paperPosition(page) {
    const paper = map.querySelector('.scrap[data-k="' + page + '"]');
    return paper && {
      element: paper,
      x: parseFloat(paper.style.getPropertyValue('--x')),
      y: parseFloat(paper.style.getPropertyValue('--y'))
    };
  }

  function moveOrFlip(changes) {
    if (!selected || values(selected).removed) return;
    record();
    edits[selected.key] = { ...edits[selected.key], ...changes };
    render(selected);
    select(selected);
    save();
  }

  function act(action) {
    if (action === 'undo') return restoreHistory(undoStack, redoStack);
    if (action === 'redo') return restoreHistory(redoStack, undoStack);
    if (action === 'paste') {
      const paper = paperPosition(chapter);
      if (!clipboard || !paper) return;
      const { placement, settings } = clipboard;
      const key = 'copy:' + Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      const destination = { ...placement, page: chapter,
        left: paper.x + placement.left + 12, top: paper.y + placement.top + 12 };
      record();
      edits[key] = { ...settings, placement: destination, removed: false };
      if (destination.source) mountCopy(key, destination);
      else mountCutout(key, destination);
      updateChapter(key);
      save();
      return;
    }
    if (!selected || values(selected).removed) return;
    if (action === 'delete') return removeButton.click();
    if (action === 'flipX' || action === 'flipY') return moveOrFlip({ [action]: !values(selected)[action] });
    if (selected.page === -1) return;
    const paper = paperPosition(chapter);
    if (!paper) return;
    const current = values(selected);
    const { placement, ...settings } = current;
    delete settings.layer;
    const parent = selected.item.parentElement;
    const base = parent === map ? selected.item : parent.closest('.it');
    const left = parseFloat(base.style.getPropertyValue('--x')) + (base === selected.item ? 0 : selected.item.offsetLeft);
    const top = parseFloat(base.style.getPropertyValue('--y')) + (base === selected.item ? 0 : selected.item.offsetTop);
    clipboard = {
      placement: { ...placement, source: placement?.source || (placement?.asset ? undefined : selected.key),
        left: left - paper.x, top: top - paper.y },
      settings
    };
    if (action === 'cut') removeButton.click();
    else status.textContent = 'Copied. Paste on this or another chapter.';
  }

  for (const button of panel.querySelectorAll('[data-action]')) {
    button.addEventListener('click', () => act(button.dataset.action));
  }

  function layerSelected(direction) {
    if (!selected || values(selected).removed) return;
    const peers = [...items.values()].filter(entry =>
      entry.page === chapter && entry.item.parentElement === selected.item.parentElement);
    const stack = peers.map(entry => ({
      entry,
      layer: Number.parseInt(getComputedStyle(entry.item).zIndex, 10) || 0
    })).sort((a, b) => a.layer - b.layer).map(({ entry }) => entry);
    const visible = stack.filter(entry => !values(entry).removed);
    const index = visible.indexOf(selected);
    const destination = {
      forward: visible[index + 1],
      backward: visible[index - 1],
      front: visible.at(-1),
      back: visible[0]
    }[direction];
    if (!destination || destination === selected) return;
    const target = stack.indexOf(destination);
    stack.splice(stack.indexOf(selected), 1);
    stack.splice(target, 0, selected);
    record();
    stack.forEach((entry, layer) => {
      edits[entry.key] = { ...edits[entry.key], layer };
      render(entry);
    });
    save();
    status.textContent = 'Layer order saved in this browser.';
  }

  for (const button of panel.querySelectorAll('[data-layer]')) {
    button.addEventListener('click', () => layerSelected(button.dataset.layer));
  }

  panel.querySelector('[data-align]').addEventListener('change', event => {
    const mode = event.target.value;
    event.target.value = '';
    const paper = paperPosition(chapter);
    if (!mode || !selected || selected.page === -1 || values(selected).removed || !paper || paper.element === selected.item) return;
    const target = paper.element.getBoundingClientRect();
    const bounds = selected.item.getBoundingClientRect();
    if (!target.width || !bounds.width) return;
    const dx = { left: target.left - bounds.left, center: (target.left + target.right - bounds.left - bounds.right) / 2,
      right: target.right - bounds.right }[mode] ?? 0;
    const dy = { top: target.top - bounds.top, middle: (target.top + target.bottom - bounds.top - bounds.bottom) / 2,
      bottom: target.bottom - bounds.bottom }[mode] ?? 0;
    const current = values(selected);
    const delta = new DOMPoint(dx, dy, 0, 0).matrixTransform(parentTransform(selected.item).inverse());
    moveOrFlip({ x: Math.round(current.x + delta.x), y: Math.round(current.y + delta.y) });
  });

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.target.closest?.('input,textarea,[contenteditable]')) return;
    const key = event.key.toLowerCase();
    const modifier = event.ctrlKey || event.metaKey;
    const action = modifier
      ? ({ c: 'copy', x: 'cut', v: 'paste', z: event.shiftKey ? 'redo' : 'undo', y: 'redo' })[key]
      : key === 'delete' ? 'delete' : null;
    if (!action) return;
    event.preventDefault();
    act(action);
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
