(() => {
  'use strict';

  const avatar = document.getElementById('dev-avatar');
  if (!avatar) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moods = ['calm', 'happy', 'wink', 'cool', 'sleepy'];
  let index = 0;

  avatar.dataset.mood = moods[index];

  if (!reduced) {
    setInterval(() => {
      index = (index + 1) % moods.length;
      avatar.dataset.mood = moods[index];
    }, 3800);
  }

  const pupils = avatar.querySelectorAll('.dev-face__pupil');
  if (!pupils.length) return;

  const track = event => {
    const box = avatar.getBoundingClientRect();
    const px = Math.max(-1, Math.min(1, (event.clientX - (box.left + box.width / 2)) / (box.width / 2)));
    const py = Math.max(-1, Math.min(1, (event.clientY - (box.top + box.height / 2)) / (box.height / 2)));
    avatar.style.setProperty('--px', px.toFixed(2));
    avatar.style.setProperty('--py', py.toFixed(2));
  };

  const reset = () => {
    avatar.style.setProperty('--px', '0');
    avatar.style.setProperty('--py', '0');
  };

  avatar.addEventListener('pointermove', track);
  avatar.addEventListener('pointerleave', reset);
})();
