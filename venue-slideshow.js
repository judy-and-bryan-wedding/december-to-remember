(() => {
  const photos = [...document.querySelectorAll('#venue-photos img')];
  const counter = document.getElementById('venue-slide-number');
  if (!photos.length || !counter) return;
  let current = 0;

  function step(direction) {
    photos[current].hidden = true;
    current = (current + direction + photos.length) % photos.length;
    photos[current].hidden = false;
    counter.textContent = (current + 1) + ' / ' + photos.length;
  }

  document.getElementById('venue-prev').addEventListener('click', () => step(-1));
  document.getElementById('venue-next').addEventListener('click', () => step(1));
})();
