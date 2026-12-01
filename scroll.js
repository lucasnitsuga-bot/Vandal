(() => {
  const paths = {
    '✳': '<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8m0-12.8L5.6 18.4"/>',
    '↗': '<path d="M5 19 19 5M7 5h12v12"/>',
    '↘': '<path d="m5 5 14 14M7 19h12V7"/>',
    '↑': '<path d="M12 20V4m-7 7 7-7 7 7"/>',
    '☀': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/>',
    '◐': '<path d="M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12Z"/>'
  };
  const symbols = /[✳↗↘↑☀◐][\uFE0E\uFE0F]?/gu;
  const iconTargets = '.ticker-group b,.theme-toggle,.text-link,.text-link span,.photo-arrow,.how-note>span,footer a,footer a span,#checkout span,#buy-now span';

  function replaceIcons() {
    for (const element of document.querySelectorAll(iconTargets)) {
      for (const node of [...element.childNodes]) {
        if (node.nodeType !== Node.TEXT_NODE) continue;
        const matches = [...node.data.matchAll(symbols)];
        if (!matches.length) continue;
        const fragment = document.createDocumentFragment();
        let start = 0;
        for (const match of matches) {
          fragment.append(node.data.slice(start, match.index));
          const icon = document.createElement('span');
          icon.style.cssText = 'display:inline-flex;width:1em;height:1em;vertical-align:-.12em;flex:none';
          icon.setAttribute('aria-hidden', 'true');
          icon.innerHTML = '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + paths[match[0][0]] + '</svg>';
          fragment.append(icon);
          start = match.index + match[0].length;
        }
        fragment.append(node.data.slice(start));
        node.replaceWith(fragment);
      }
    }
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const speed = 28;
  const bands = [...document.querySelectorAll('.ticker')].map((bar, index) => {
    const track = bar.querySelector('.ticker-track');
    const button = bar.querySelector('.ticker-toggle');
    const band = { bar, track, direction: index === 0 ? -1 : 1, paused: false, phase: 0, width: 0 };
    button.addEventListener('click', () => {
      band.paused = !band.paused;
      button.setAttribute('aria-pressed', String(band.paused));
      button.setAttribute('aria-label', (band.paused ? 'Reanudar' : 'Pausar') + ' franja ' + (index === 0 ? 'superior' : 'inferior'));
      button.textContent = band.paused ? '▶\uFE0E' : 'Ⅱ';
    });
    return band;
  });

  function measure() {
    for (const band of bands) {
      const group = band.track.firstElementChild;
      band.width = group?.getBoundingClientRect().width || 0;
      if (!band.width) continue;
      const copies = Math.ceil(band.bar.clientWidth / band.width) + 2;
      while (band.track.children.length < copies) {
        const copy = group.cloneNode(true);
        copy.setAttribute('aria-hidden', 'true');
        band.track.append(copy);
      }
    }
  }

  function update() {
    replaceIcons();
    measure();
  }

  update();
  new MutationObserver(update).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', measure);
  document.fonts?.ready.then(measure);

  let previous;
  function animate(now) {
    const elapsed = previous === undefined ? 0 : (now - previous) / 1000;
    previous = now;
    for (const band of bands) {
      if (!band.width) continue;
      if (reduced.matches) {
        band.track.style.transform = '';
        continue;
      }
      if (!band.paused) band.phase = (band.phase + speed * elapsed) % band.width;
      const offset = band.direction < 0 ? -band.phase : band.phase - band.width;
      band.track.style.transform = 'translateX(' + offset + 'px)';
    }
    requestAnimationFrame(animate);
  }

  document.addEventListener('visibilitychange', () => { previous = undefined; });
  requestAnimationFrame(animate);
})();
