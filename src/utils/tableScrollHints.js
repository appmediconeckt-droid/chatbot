export function initializeTableScrollHints() {
  const mobile = window.matchMedia('(max-width: 768px)');
  const marked = new Set();
  const observed = new Set();
  let frame = 0;
  const resizeObserver = new ResizeObserver(schedule);

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function update() {
    frame = 0;
    const next = new Set();
    const nextObserved = new Set();
    if (mobile.matches) {
      document.querySelectorAll('table').forEach((table) => {
        if (table.closest('.prescription-export') || !table.getClientRects().length) return;
        nextObserved.add(table);
        for (let container = table.parentElement; container && container !== document.body; container = container.parentElement) {
          const overflow = getComputedStyle(container).overflowX;
          if (overflow === 'auto' || overflow === 'scroll') {
            nextObserved.add(container);
            if (container.scrollWidth > container.clientWidth + 1) {
              next.add(container);
              break;
            }
          }
        }
      });
    }
    observed.forEach((element) => {
      if (!nextObserved.has(element)) { resizeObserver.unobserve(element); observed.delete(element); }
    });
    nextObserved.forEach((element) => {
      if (!observed.has(element)) { resizeObserver.observe(element); observed.add(element); }
    });
    marked.forEach((container) => {
      if (!next.has(container)) container.removeAttribute('data-table-scroll-hint');
    });
    next.forEach((container) => container.setAttribute('data-table-scroll-hint', ''));
    marked.clear();
    next.forEach((container) => marked.add(container));
  }

  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', schedule);
  mobile.addEventListener('change', schedule);
  schedule();
}
