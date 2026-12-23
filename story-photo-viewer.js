(() => {
  if (new URLSearchParams(location.search).get('edit') === 'story') return;

  const map = document.getElementById('map');
  const counter = document.getElementById('pg');
  const dialog = document.getElementById('story-photo-viewer');
  const fullPhoto = dialog.querySelector('.story-viewer-image img');
  function fitPhoto(photo) {
    const ratio = photo.naturalHeight ? photo.naturalWidth / photo.naturalHeight : 1;
    dialog.style.setProperty('--story-photo-ratio', ratio);
  }
  fullPhoto.addEventListener('load', () => fitPhoto(fullPhoto));
  const reactions = dialog.querySelector('.story-reactions');
  const comments = dialog.querySelector('.story-comments');
  const form = dialog.querySelector('.story-comment-form');
  const status = dialog.querySelector('[role="status"]');
  const choices = [['like','Like'],['love','Love'],['care','Care'],['laugh','Laugh'],['wow','Wow'],['sad','Heart']];
  let active;
  let clientPromise;

  function client() {
    clientPromise ??= Promise.all([import('./config.js'), import('https://esm.sh/@supabase/supabase-js@2')])
      .then(([{ config }, { createClient }]) => createClient(config.url, config.key, {auth:{detectSessionInUrl:false}}))
      .catch(() => null);
    return clientPromise;
  }

  function paint(state) {
    if (active !== state) return;
    for (const button of reactions.children) {
      const reaction = button.dataset.reaction;
      const count = state.totals[reaction] || 0;
      button.lastChild.textContent = count ? ' ' + count : '';
      button.setAttribute('aria-pressed', String(state.reaction === reaction));
      button.disabled = state.busy;
    }
    comments.replaceChildren(...state.comments.map(body => {
      const item = document.createElement('li');
      item.textContent = body;
      return item;
    }));
    form.querySelector('button').disabled = state.busy;
    status.textContent = state.message || (state.local ? 'Reactions and comments save in this browser.' : '');
  }

  async function load(state) {
    const db = await client();
    if (db) {
      try {
        const [reactionRows, commentRows, session] = await Promise.all([
          db.from('story_photo_reactions').select('guest_id,reaction').eq('photo',state.photo),
          db.from('story_photo_comments').select('body').eq('photo',state.photo).order('created_at',{ascending:false}).limit(50),
          db.auth.getSession()
        ]);
        if (reactionRows.error || commentRows.error) throw Error('Photo feedback unavailable');
        state.db = db;
        state.local = false;
        state.totals = {};
        state.reaction = null;
        for (const {guest_id,reaction} of reactionRows.data) {
          state.totals[reaction] = (state.totals[reaction] || 0) + 1;
          if (guest_id === session.data.session?.user.id) state.reaction = reaction;
        }
        state.comments = commentRows.data.map(row => row.body);
      } catch { /* The browser copy remains available until the shared tables are set up. */ }
    }
    state.busy = false;
    paint(state);
  }

  async function change(reaction, body) {
    const state = active;
    if (!state || state.busy) return;
    state.busy = true;
    state.message = '';
    paint(state);
    const next = reaction === state.reaction ? null : reaction;
    try {
      if (state.db) {
        const { data } = await state.db.auth.getSession();
        const auth = data.session ? { data: { user: data.session.user } } : await state.db.auth.signInAnonymously();
        if (auth.error || !auth.data.user) throw Error('Unable to sign in');
        const guest_id = auth.data.user.id;
        const photo = state.photo;
        const request = body
          ? state.db.from('story_photo_comments').insert({photo,guest_id,body})
          : next
            ? state.db.from('story_photo_reactions').upsert({photo,guest_id,reaction:next})
            : state.db.from('story_photo_reactions').delete().eq('photo',photo).eq('guest_id',guest_id);
        const { error } = await request;
        if (error) throw error;
      }
      if (body) state.comments = [body,...state.comments].slice(0,50);
      else {
        if (state.reaction) state.totals[state.reaction] = Math.max(0,(state.totals[state.reaction] || 0)-1);
        if (next) state.totals[next] = (state.totals[next] || 0)+1;
        state.reaction = next;
      }
      if (state.local) localStorage.setItem('story-photo-feedback:'+state.photo, JSON.stringify({
        reaction:state.reaction, totals:state.totals, comments:state.comments
      }));
      if (body && active === state) form.reset();
    } catch {
      state.message = 'Could not save your feedback. Please try again.';
    } finally {
      state.busy = false;
      paint(state);
    }
  }

  for (const [key, label] of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.reaction = key;
    button.title = label;
    button.setAttribute('aria-label',label);
    const icon = document.createElement('img');
    icon.src = 'assets/reaction-' + key + '.svg?v=relaxed-original-motion';
    icon.alt = '';
    const count = document.createElement('span');
    count.className = 'story-reaction-count';
    button.append(icon,count);
    button.addEventListener('click',() => change(key));
    reactions.append(button);
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const body = form.querySelector('textarea').value.trim();
    if (body) change(null, body);
  });
  const chapters = map.dataset.chapters.split(' ');

  function enableCurrentPhotos() {
    const page = chapters.indexOf(counter.textContent.split(' ')[0]);
    for (const button of map.querySelectorAll('.story-photo-open')) {
      button.disabled = Number(button.closest('.card').dataset.k) !== page;
    }
  }

  enableCurrentPhotos();
  new MutationObserver(enableCurrentPhotos).observe(counter, { childList: true });

  map.addEventListener('click', event => {
    const button = event.target.closest('.story-photo-open');
    if (!button || button.disabled || dialog.open) return;
    const photo = button.querySelector('img');
    fitPhoto(photo);
    fullPhoto.src = photo.currentSrc || photo.src;
    fullPhoto.alt = photo.alt;
    const filename = new URL(fullPhoto.src).pathname.split('/').at(-1);
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('story-photo-feedback:'+filename)) || {}; }
    catch { /* Opening a photo does not require browser storage. */ }
    active = {photo:filename, reaction:null, totals:{}, comments:[], ...saved, local:true, busy:true, message:'Loading feedback…'};
    form.reset();
    paint(active);
    active.message = '';
    load(active);
    dialog.showModal();
  });

  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
})();
