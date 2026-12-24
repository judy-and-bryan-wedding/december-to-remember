(() => {
  if (!('ontouchstart' in window) && !navigator.maxTouchPoints) return;

  let start;
  let previousTap;
  const within = (a, b, distance) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) <= distance;

  document.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
    if (!start) previousTap = null;
  }, {passive:true});
  document.addEventListener('touchcancel', () => { start = previousTap = null; }, {passive:true});
  document.addEventListener('touchend', event => {
    const end = event.changedTouches[0];
    const isTap = start && end && !event.touches.length && within(start, end, 12);
    start = null;
    if (!isTap) {
      previousTap = null;
      return;
    }

    const target = event.target;
    // Keep native caret placement, text selection, and editable layout gestures.
    if (target.closest?.('input,textarea,select,[contenteditable],.story-editor,.editor-active')) {
      previousTap = null;
      return;
    }

    const now = performance.now();
    if (previousTap && now - previousTap.time < 320 && within(previousTap.touch, end, 24) && event.cancelable) {
      event.preventDefault();
      previousTap = null;
      const button = target.closest?.('button');
      if (button && !button.disabled) button.click();
      return;
    }
    previousTap = {time:now,touch:end};
  }, {passive:false});
})();
