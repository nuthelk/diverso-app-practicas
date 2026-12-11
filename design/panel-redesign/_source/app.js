// Comportamiento compartido de los artboards: tema, riel lateral, segmentados, interruptores, capas y estados de prototipo.
(() => {
  const root = document.documentElement;
  const darkQuery = matchMedia('(prefers-color-scheme: dark)');
  let preference = root.dataset.pref || 'light';
  let lastTrigger = null;

  function applyTheme() {
    const theme = preference === 'system' ? (darkQuery.matches ? 'dark' : 'light') : preference;
    root.dataset.theme = theme;
    document.querySelectorAll('[data-theme-set]').forEach((button) => {
      button.setAttribute('aria-checked', String(button.dataset.themeSet === preference));
    });
    document.querySelectorAll('[data-theme-cycle]').forEach((button) => {
      const label = theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
      button.setAttribute('aria-label', label);
      button.dataset.tip = label;
      button.querySelector('use')?.setAttribute('href', theme === 'dark' ? '#i-moon' : '#i-sun');
    });
  }

  function syncRail() {
    const open = root.classList.contains('rail-open');
    document.querySelectorAll('[data-rail-toggle]').forEach((button) => {
      button.setAttribute('aria-expanded', String(open));
      if (button.dataset.labelOpen) {
        button.setAttribute('aria-label', open ? button.dataset.labelOpen : button.dataset.labelClosed);
      }
    });
  }

  function showState(state) {
    root.dataset.state = state;
    document.querySelectorAll('[data-when]').forEach((element) => {
      element.hidden = !element.dataset.when.split(' ').includes(state);
    });
    document.querySelectorAll('.mock [data-state]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.state === state));
    });
  }

  function openLayer(id, trigger) {
    const layer = document.getElementById(id);
    if (!layer) return;
    layer.hidden = false;
    lastTrigger = trigger;
    layer.querySelector('[data-autofocus], input, select, textarea, button')?.focus();
  }

  function closeLayer(layer) {
    layer.hidden = true;
    lastTrigger?.focus();
  }

  darkQuery.addEventListener('change', () => preference === 'system' && applyTheme());

  document.addEventListener('click', (event) => {
    const target = event.target;
    const themeSet = target.closest('[data-theme-set]');
    if (themeSet) { preference = themeSet.dataset.themeSet; applyTheme(); return; }

    const themeCycle = target.closest('[data-theme-cycle]');
    if (themeCycle) { preference = root.dataset.theme === 'dark' ? 'light' : 'dark'; applyTheme(); return; }

    const railToggle = target.closest('[data-rail-toggle]');
    if (railToggle) { root.classList.toggle('rail-open'); syncRail(); return; }

    // Solo los botones del prototipo: <html> también lleva data-state y no debe atrapar los clics.
    const state = target.closest('.mock [data-state]');
    if (state) { showState(state.dataset.state); return; }

    const opener = target.closest('[data-open]');
    if (opener) { event.preventDefault(); openLayer(opener.dataset.open, opener); return; }

    const closer = target.closest('[data-close]');
    if (closer) { closeLayer(closer.closest('[data-layer]')); return; }

    const toggleSwitch = target.closest('[role="switch"]');
    if (toggleSwitch) {
      const on = toggleSwitch.getAttribute('aria-checked') !== 'true';
      toggleSwitch.setAttribute('aria-checked', String(on));
      const label = document.getElementById(toggleSwitch.dataset.labelFor || '');
      if (label) label.textContent = on ? toggleSwitch.dataset.on : toggleSwitch.dataset.off;
      return;
    }

    const reveal = target.closest('[data-reveal]');
    if (reveal) {
      const input = document.getElementById(reveal.dataset.reveal);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      reveal.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
      reveal.querySelector('use')?.setAttribute('href', show ? '#i-eye-off' : '#i-eye');
      return;
    }

    const option = target.closest('.seg button, [role="tab"]');
    if (option && !option.closest('.mock')) {
      const isTab = option.getAttribute('role') === 'tab';
      const group = option.parentElement;
      group.querySelectorAll(':scope > button').forEach((button) => {
        button.setAttribute(isTab ? 'aria-selected' : 'aria-pressed', String(button === option));
      });
      if (option.dataset.panel) {
        document.querySelectorAll(`[data-panel-group="${group.dataset.group}"]`).forEach((panel) => {
          panel.hidden = panel.id !== option.dataset.panel;
        });
      }
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const layers = [...document.querySelectorAll('[data-layer]:not([hidden])')];
    if (layers.length) { closeLayer(layers[layers.length - 1]); return; }
    if (root.classList.contains('rail-open') && matchMedia('(max-width: 760px)').matches) {
      root.classList.remove('rail-open');
      syncRail();
    }
  });

  applyTheme();
  syncRail();
  if (root.dataset.state) showState(root.dataset.state);
})();
