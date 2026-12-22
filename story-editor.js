(() => {
  if (new URLSearchParams(location.search).get('edit') !== 'story') return;

  const map = document.getElementById('map');
  const pageNumber = document.getElementById('pg');
  const storageKey = 'wedding-story-layout-v1';
  const chapters = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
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
      <button type="button" data-reset>Reset selected item</button>
      <button type="button" data-export>Export edits</button>
      <p role="status" data-status></p>
    </details>`;
  document.body.append(panel);
  panel.addEventListener('submit', event => event.preventDefault());

  const fields = panel.elements;
  const itemList = fields.namedItem('item');
  const status = panel.querySelector('[data-status]');
  const items = new Map();
  const names = new Map();
  let selected;
  let drag;

  const editable = '.card,.ttl,.txt,.page-sticker,.cinema-ticket,.notew';
  for (const item of map.querySelectorAll(editable)) {
    const kind = item.classList.contains('card') ? 'Photo'
      : item.classList.contains('ttl') ? 'Title'
      : item.classList.contains('txt') ? 'Caption'
      : item.classList.contains('notew') ? 'Note'
      : item.classList.contains('cinema-ticket') ? 'Ticket' : 'Sticker';
    const group = item.dataset.k + ':' + kind;
    const index = (names.get(group) || 0) + 1;
    names.set(group, index);
    const key = group + ':' + index;
    item.dataset.editorKey = key;
    const copy = kind === 'Note' ? item.querySelector('.note')
      : kind === 'Title' || kind === 'Caption' ? item : null;
    items.set(key, { key, item, copy, label: kind + ' ' + index,
      original: { x: 0, y: 0, size: 100, tilt: parseFloat(getComputedStyle(item).getPropertyValue('--r')) || 0,
        copy: copy?.textContent } });
  }

  function values(entry) {
    return { ...entry.original, ...edits[entry.key] };
  }

  function render(entry) {
    const { x, y, size, tilt, copy } = values(entry);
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
  }

  function updateChapter() {
    const chapter = chapters.indexOf(pageNumber.textContent.split(' ')[0]);
    itemList.replaceChildren();
    for (const entry of items.values()) {
      const active = Number(entry.item.dataset.k) === chapter;
      entry.item.classList.toggle('editor-active', active);
      if (active) itemList.add(new Option(entry.label, entry.key));
    }
    select(items.get(itemList.value));
  }

  for (const entry of items.values()) render(entry);
  updateChapter();
  new MutationObserver(updateChapter).observe(pageNumber, { childList: true });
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
    const scale = new DOMMatrixReadOnly(getComputedStyle(map).transform).a;
    drag = { entry: selected, id: event.pointerId, start: values(selected),
      x: event.clientX, y: event.clientY, scale };
    item.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  map.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const x = Math.round(drag.start.x + (event.clientX - drag.x) / drag.scale);
    const y = Math.round(drag.start.y + (event.clientY - drag.y) / drag.scale);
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
    delete edits[selected.key];
    render(selected);
    select(selected);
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
