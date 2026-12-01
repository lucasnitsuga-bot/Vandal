(() => {
  const catalog = window.VandalCatalog;
  const ready = window.VandalCloudReady;
  if (!catalog || !ready) return;
  const detail = document.querySelector('#detail-photo');
  const editor = document.querySelector('#editor');
  const photos = new Map();
  const maxExtras = 6;
  let editorProduct;
  let entries = [];
  let changed = false;
  let saving = false;
  let renderQueue;

  if (editor) {
    const section = document.createElement('div');
    section.className = 'upload-box';
    section.innerHTML = '<label for="gallery-files">FOTOS ADICIONALES</label><p>La portada va primero. Usá las flechas para ordenar las demás fotos y guardá la remera para aplicar los cambios.</p><input id="gallery-files" type="file" multiple accept="image/jpeg,image/png,image/webp"><p id="gallery-count"></p><p id="gallery-message" role="status"></p><ol class="gallery-queue" aria-label="Orden de fotos adicionales"></ol>';
    editor.querySelector('.upload-box').after(section);
    const style = document.createElement('style');
    style.textContent = '.gallery-queue{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px}.gallery-queue li{min-width:0;border:1px solid var(--line);padding:8px}.gallery-queue img{width:100%;aspect-ratio:1;object-fit:contain;background:var(--card)}.gallery-queue button{background:var(--bg);border:1px solid var(--line);padding:7px;margin:2px;font-size:12px}.gallery-queue li p{margin:5px 0;overflow-wrap:anywhere}';
    document.head.append(style);
    const input = section.querySelector('input');
    const list = section.querySelector('ol');
    const message = section.querySelector('#gallery-message');
    renderQueue = () => {
      input.disabled = saving || entries.length >= maxExtras;
      section.querySelector('#gallery-count').textContent = entries.length + ' de ' + maxExtras + ' fotos adicionales';
      list.replaceChildren();
      entries.forEach((entry, index) => {
        const card = document.createElement('li');
        const img = document.createElement('img');
        img.src = entry.preview || entry.url;
        img.alt = '';
        const order = document.createElement('strong');
        order.textContent = 'Foto ' + (index + 2);
        const status = document.createElement('p');
        status.textContent = entry.file ? 'Por subir: ' + entry.file.name : 'Guardada';
        card.append(order, img, status);
        function control(label, icon, disabled, action) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = icon;
          button.setAttribute('aria-label', label + ' foto ' + (index + 2));
          button.disabled = saving || disabled;
          button.onclick = () => {
            action();
            changed = true;
            renderQueue();
            list.children[Math.min(index, entries.length - 1)]?.querySelector('button:not(:disabled)')?.focus();
          };
          card.append(button);
        }
        control('Adelantar', '←', index === 0, () => {
          [entries[index - 1], entries[index]] = [entry, entries[index - 1]];
        });
        control('Atrasar', '→', index === entries.length - 1, () => {
          [entries[index], entries[index + 1]] = [entries[index + 1], entry];
        });
        control('Quitar', 'Quitar', false, () => {
          if (entry.preview) URL.revokeObjectURL(entry.preview);
          entries.splice(index, 1);
        });
        list.append(card);
      });
    };
    input.onchange = () => {
      const files = [...input.files];
      input.value = '';
      if (files.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8388608)) {
        message.textContent = 'Elegí fotos JPG, PNG o WEBP de hasta 8 MB cada una.';
        return;
      }
      if (entries.length + files.length > maxExtras) {
        message.textContent = 'Podés guardar hasta seis fotos adicionales. Elegí menos fotos o quitá alguna.';
        return;
      }
      for (const file of files) entries.push({ file, preview: URL.createObjectURL(file) });
      if (files.length) changed = true;
      message.textContent = '';
      renderQueue();
    };
    document.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || (button.id !== 'new' && !button.getAttribute('aria-label')?.startsWith('Editar '))) return;
      editorProduct = button.id === 'new' ? undefined : catalog.products[Array.from(document.querySelectorAll('#product-list .admin-row')).indexOf(button.closest('.admin-row'))]?.id;
      for (const entry of entries) if (entry.preview) URL.revokeObjectURL(entry.preview);
      entries = (photos.get(editorProduct) || []).map(url => ({ url }));
      changed = false;
      input.value = '';
      message.textContent = '';
      renderQueue();
    }, true);
    renderQueue();
  }

  window.VandalCloudReady = ready.then(api => {
    const load = api.load;
    api.load = async () => {
      const products = await load();
      const { data, error } = await api.client.from('vandal_products').select('id,gallery');
      if (error) throw Error(error.message);
      photos.clear();
      for (const row of data || []) photos.set(row.id, Array.isArray(row.gallery) ? row.gallery : []);
      return products;
    };
    if (editor) {
      const save = api.save;
      api.save = async product => {
        const editingThisProduct = editorProduct === product.id ||
          (!editorProduct && !catalog.products.some(item => item.id === product.id));
        if (editor.hidden || !editingThisProduct || !changed) return save(product);
        const value = api.clean(product);
        saving = true;
        renderQueue();
        try {
          for (const entry of entries) {
            if (!entry.url) entry.url = await api.upload(entry.preview);
          }
          const gallery = entries.map(entry => entry.url);
          const { error } = await api.client.from('vandal_products').upsert({ ...value, gallery }, { onConflict: 'id' });
          if (error) throw Error(error.message);
          for (const entry of entries) if (entry.preview) URL.revokeObjectURL(entry.preview);
          entries = gallery.map(url => ({ url }));
          photos.set(product.id, gallery);
          changed = false;
          await api.load();
        } finally {
          saving = false;
          renderQueue();
        }
      };
    }
    return api;
  });
  window.VandalCloudReady.catch(() => {});
  if (!detail) return;
  const phoneViewer = matchMedia('(max-width: 950px) and (max-height: 950px) and (pointer: coarse) and (hover: none)');

  const styles = document.createElement('style');
  styles.textContent = '#detail-photo .photo-frame[data-gallery]{height:auto;min-height:0} #detail-photo .photo-frame[data-zoomable]{cursor:zoom-in} .gallery-thumbs{display:flex;gap:8px;overflow:auto;padding:8px 3px} .gallery-thumbs button{flex:none;width:56px;height:56px;padding:2px;background:var(--bg);border:1px solid var(--line)} .gallery-thumbs button[aria-pressed=true]{border-color:var(--ink)} .gallery-thumbs img{width:100%;height:100%;object-fit:cover} #vandal-viewer{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#121310;color:#fff;overflow:hidden} .gallery-stage{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;touch-action:none;cursor:grab} .gallery-stage img{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none;user-select:none} .gallery-controls{position:absolute;inset:auto 0 max(16px,env(safe-area-inset-bottom)) 0;display:flex;justify-content:center;align-items:center;gap:8px;pointer-events:none} .gallery-controls>*{pointer-events:auto;background:#242523;color:white;border:1px solid #888;border-radius:6px;padding:10px;min-width:44px;text-align:center}';
  document.head.append(styles);
  const viewer = document.createElement('dialog');
  viewer.id = 'vandal-viewer';
  viewer.setAttribute('aria-label', 'Visor de fotos');
  viewer.innerHTML = '<div class="gallery-stage"><img alt=""></div><div class="gallery-controls"><button type="button" aria-label="Foto anterior">←</button><button type="button" aria-label="Reducir zoom">−</button><button type="button" aria-label="Ampliar foto">+</button><button type="button" aria-label="Foto siguiente">→</button><button type="button" autofocus aria-label="Cerrar visor">Cerrar</button></div>';
  document.body.append(viewer);
  const stage = viewer.querySelector('.gallery-stage');
  const image = stage.querySelector('img');
  const buttons = viewer.querySelectorAll('button');
  const pointers = new Map();
  let images = [], index = 0, scale = 1, x = 0, y = 0;
  let previousGesture, tap, lastTap = 0;

  function render() {
    const fit = Math.min(stage.clientWidth / (image.naturalWidth || 1), stage.clientHeight / (image.naturalHeight || 1));
    const maxX = Math.max(0, ((image.naturalWidth || 1) * fit * scale - stage.clientWidth) / 2);
    const maxY = Math.max(0, ((image.naturalHeight || 1) * fit * scale - stage.clientHeight) / 2);
    x = Math.max(-maxX, Math.min(maxX, x));
    y = Math.max(-maxY, Math.min(maxY, y));
    image.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
    buttons[1].disabled = scale <= 1;
    buttons[2].disabled = scale >= 5;
  }
  function zoom(value, from, to = from) {
    const next = Math.max(1, Math.min(5, value));
    if (from) {
      const bounds = stage.getBoundingClientRect();
      const cx = bounds.left + bounds.width / 2, cy = bounds.top + bounds.height / 2;
      x = to.x - cx - (from.x - cx - x) * next / scale;
      y = to.y - cy - (from.y - cy - y) * next / scale;
    }
    scale = next;
    render();
  }
  function show(next) {
    index = (next + images.length) % images.length;
    scale = 1;
    x = y = 0;
    image.src = images[index];
    image.alt = 'Foto ' + (index + 1) + ' de ' + images.length;
    buttons[0].disabled = buttons[3].disabled = images.length < 2;
    render();
  }
  image.onload = render;
  buttons[0].onclick = () => show(index - 1);
  buttons[1].onclick = () => zoom(scale / 1.5);
  buttons[2].onclick = () => zoom(scale * 1.5);
  buttons[3].onclick = () => show(index + 1);
  buttons[4].onclick = () => viewer.close();
  viewer.addEventListener('close', () => { pointers.clear(); tap = previousGesture = undefined; lastTap = 0; });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  });
  stage.addEventListener('wheel', event => {
    event.preventDefault();
    zoom(scale * Math.exp(-event.deltaY * .003), { x: event.clientX, y: event.clientY });
  }, { passive: false });
  function gesture() {
    const [a, b] = pointers.values();
    if (!a) return;
    if (!b) return { x: a.x, y: a.y, distance: 0 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }
  stage.addEventListener('pointerdown', event => {
    if (pointers.size >= 2) return;
    stage.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    previousGesture = gesture();
    tap = pointers.size === 1 ? { x: event.clientX, y: event.clientY } : undefined;
  });
  stage.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 8) tap = undefined;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const next = gesture();
    if (next.distance && previousGesture.distance) zoom(scale * next.distance / previousGesture.distance, previousGesture, next);
    else if (pointers.size === 1) {
      x += next.x - previousGesture.x;
      y += next.y - previousGesture.y;
      render();
    }
    previousGesture = next;
  });
  function release(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (tap && event.type === 'pointerup' && !pointers.size) {
      const now = performance.now();
      if (lastTap && now - lastTap < 300) { zoom(scale > 1 ? 1 : 2.5, tap); lastTap = 0; }
      else lastTap = now;
    }
    tap = undefined;
    previousGesture = gesture();
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('lostpointercapture', release);
  window.addEventListener('resize', render);

  const originalPhoto = catalog.photo;
  catalog.photo = function (product, options) {
    const frame = originalPhoto.call(this, product, options);
    frame.dataset.productId = product.id;
    return frame;
  };
  new MutationObserver(() => {
    const frame = detail.querySelector('.photo-frame');
    if (!frame || frame.hasAttribute('data-gallery')) return;
    frame.dataset.gallery = '';
    const main = frame.querySelector('img');
    const product = catalog.products.find(item => item.id === frame.dataset.productId);
    if (!product) return;
    const sources = [...new Set([product.photo, ...(photos.get(product.id) || [])].filter(Boolean))];
    if (!sources.length) return;
    let selected = 0;
    const photo = main || document.createElement('img');
    if (!main) {
      photo.alt = 'Remera ' + product.name;
      frame.replaceChildren(photo);
    }
    photo.src = sources[0];
    if (phoneViewer.matches) {
      frame.dataset.zoomable = '';
      frame.tabIndex = 0;
      frame.setAttribute('role', 'button');
      frame.setAttribute('aria-label', 'Ampliar foto de ' + product.name);
      frame.onclick = () => {
        if (!phoneViewer.matches || viewer.open) return;
        images = sources;
        viewer.showModal();
        show(selected);
      };
      frame.onkeydown = event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        frame.click();
      };
    }
    if (sources.length < 2) return;
    const thumbs = document.createElement('div');
    thumbs.className = 'gallery-thumbs';
    sources.forEach((source, position) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', 'Ver foto ' + (position + 1));
      button.setAttribute('aria-pressed', String(position === 0));
      const thumb = document.createElement('img');
      thumb.src = source;
      thumb.alt = '';
      button.append(thumb);
      button.onclick = () => {
        selected = position;
        photo.src = source;
        for (const other of thumbs.children) other.setAttribute('aria-pressed', String(other === button));
      };
      thumbs.append(button);
    });
    detail.append(thumbs);
  }).observe(detail, { childList: true });
})();
