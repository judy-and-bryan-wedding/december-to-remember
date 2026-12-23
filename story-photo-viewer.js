(() => {
  if (new URLSearchParams(location.search).get('edit') === 'story') return;

  const map = document.getElementById('map');
  const counter = document.getElementById('pg');
  const dialog = document.getElementById('story-photo-viewer');
  const fullPhoto = dialog.querySelector('img');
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
    fullPhoto.src = photo.currentSrc || photo.src;
    fullPhoto.alt = photo.alt;
    dialog.showModal();
  });

  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
})();
