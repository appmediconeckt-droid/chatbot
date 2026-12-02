// Enhance native date inputs across all portals, including fields rendered in dialogs.
// Keep the browser picker and each form's existing validation and change handler.
export function initializeDateFields() {
  const dateTypes = new Set(['date', 'datetime-local', 'month', 'week']);
  const isEditableDate = (node) => node instanceof HTMLInputElement && dateTypes.has(node.type) && !node.disabled && !node.readOnly;
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'global-date-clear';
  clear.setAttribute('aria-label', 'Clear date');
  clear.title = 'Clear date';
  clear.textContent = '×';
  clear.hidden = true;
  document.body.appendChild(clear);
  let current = null;

  const update = () => {
    if (!current || !current.isConnected || !isEditableDate(current) || !current.value) {
      clear.hidden = true;
      return;
    }
    const rect = current.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight) {
      clear.hidden = true;
      return;
    }
    clear.style.left = `${Math.max(0, rect.right - 52)}px`;
    clear.style.top = `${rect.top + (rect.height - 24) / 2}px`;
    clear.hidden = false;
  };
  const activate = (input) => {
    if (current !== input) current?.classList.remove('global-date-active');
    current = input;
    // Modal dialogs live in the browser's top layer, above body-level overlays.
    const host = input.closest('dialog[open]') || document.body;
    if (clear.parentNode !== host) host.appendChild(clear);
    current.classList.add('global-date-active');
    update();
  };
  document.addEventListener('focusin', (event) => {
    if (isEditableDate(event.target)) activate(event.target);
    else if (event.target !== clear) {
      current?.classList.remove('global-date-active');
      current = null;
      update();
    }
  });
  document.addEventListener('click', (event) => {
    const input = event.target;
    if (!isEditableDate(input)) return;
    activate(input);
    if (typeof input.showPicker === 'function') {
      try { input.showPicker(); } catch { /* Native control remains usable where showPicker is restricted. */ }
    }
  }, true);
  document.addEventListener('input', (event) => { if (event.target === current) update(); });
  document.addEventListener('change', (event) => { if (event.target === current) update(); });
  clear.addEventListener('mousedown', (event) => event.preventDefault());
  clear.addEventListener('click', () => {
    if (!isEditableDate(current)) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(current, '');
    current.dispatchEvent(new Event('input', { bubbles: true }));
    current.dispatchEvent(new Event('change', { bubbles: true }));
    current.focus();
    update();
  });
  document.addEventListener('scroll', update, true);
  window.addEventListener('resize', update);
  new MutationObserver(update).observe(document.getElementById('root'), { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'readonly', 'type', 'value'] });
}
