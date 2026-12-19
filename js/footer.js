(() => {
  'use strict';

  const footer = document.querySelector('.mb-footer');
  if (!footer) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) {
    footer.classList.add('mb-footer--anim', 'is-in');
    return;
  }

  footer.classList.add('mb-footer--anim');

  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      footer.classList.add('is-in');
      io.disconnect();
    });
  }, { threshold: 0.05, rootMargin: '0px 0px -8% 0px' });

  io.observe(footer);
})();
