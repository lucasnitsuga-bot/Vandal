window.setupVandalShirtPreview = ({authorize, save, submitted = () => {}, report, formatError}) => {
  const $ = id => document.getElementById(id);
  const dialog = $('shirt-preview');
  const open = $('open-shirt-preview');
  const canvas = $('shirt-canvas');
  const context = canvas.getContext('2d');
  const art = $('shirt-art');
  const fit = $('shirt-fit');
  const color = $('shirt-color');
  const scale = $('shirt-scale');
  const height = $('shirt-height');
  const horizontal = $('shirt-x');
  const front = $('shirt-front');
  const back = $('shirt-back');
  const prepare = $('prepare-shirt-order');
  const phone = $('shirt-phone');
  const contactName = $('shirt-contact-name');
  const orderStatus = $('shirt-order-status');
  const size = $('shirt-size');
  const quantity = $('shirt-quantity');
  const download = $('download-shirt-preview');
  const error = $('shirt-error');
  const templates = new Map();
  let template = null;
  let fitRevision = 0;
  const blankSide = () => ({image: null, file: null, scale: 135, x: 320, y: 214, revision: 0});
  let designs = {front: blankSide(), back: blankSide()};
  let side = 'front';
  let exporting = false;
  let submittedRevision = -1;
  let orderRevision = 0;

  function invalidateOrder() {
    orderRevision++;
    orderStatus.textContent = '';
    if (!exporting) prepare.disabled = !Object.values(designs).some(item => item.file);
  }

  function loadTemplate(cut) {
    if (!templates.has(cut)) {
      const pending = (async () => {
        const photo = new Image();
        photo.src = 'assets/probador-' + cut + '.png';
        await photo.decode();
        const layer = document.createElement('canvas');
        layer.width = canvas.width;
        layer.height = canvas.height;
        const pixels = layer.getContext('2d', { willReadFrequently: true });
        const ratio = Math.min(layer.width / photo.naturalWidth, layer.height / photo.naturalHeight);
        const width = photo.naturalWidth * ratio;
        const photoHeight = photo.naturalHeight * ratio;
        pixels.drawImage(photo, (layer.width - width) / 2, (layer.height - photoHeight) / 2, width, photoHeight);
        return { layer, pixels, original: pixels.getImageData(0, 0, layer.width, layer.height), tinted: pixels.createImageData(layer.width, layer.height), color: null };
      })();
      templates.set(cut, pending);
      pending.catch(() => templates.delete(cut));
    }
    return templates.get(cut);
  }

  function tint(selected, shade) {
    if (selected.color === shade) return;
    const rgb = shade.slice(1).match(/../g).map(channel => parseInt(channel, 16));
    const source = selected.original.data;
    const target = selected.tinted.data;
    for (let i = 0; i < source.length; i += 4) {
      const luma = 0.2126 * source[i] + 0.7152 * source[i + 1] + 0.0722 * source[i + 2];
      const texture = luma / 172;
      for (let channel = 0; channel < 3; channel++) {
        const base = rgb[channel];
        target[i + channel] = texture <= 1 ? base * texture : base + (255 - base) * (texture - 1) * .55;
      }
      target[i + 3] = source[i + 3];
    }
    selected.pixels.putImageData(selected.tinted, 0, 0);
    selected.color = shade;
  }

  function paint(target, selected, design, shade) {
    target.fillStyle = '#e9e5de';
    target.fillRect(0, 0, canvas.width, canvas.height);
    if (!selected) return;
    tint(selected, shade);
    target.drawImage(selected.layer, 0, 0);
    const image = design.image;
    if (!image) return;

    // Mask the preview so that large artwork never spills onto the backdrop.
    printContext.clearRect(0, 0, canvas.width, canvas.height);
    const factor = design.scale / Math.max(image.naturalWidth, image.naturalHeight);
    const width = image.naturalWidth * factor;
    printContext.drawImage(image, design.x - width / 2, design.y, width, image.naturalHeight * factor);
    printContext.globalCompositeOperation = 'destination-in';
    printContext.drawImage(selected.layer, 0, 0);
    printContext.globalCompositeOperation = 'source-over';
    target.drawImage(printLayer, 0, 0);
  }

  const printLayer = document.createElement('canvas');
  printLayer.width = canvas.width;
  printLayer.height = canvas.height;
  const printContext = printLayer.getContext('2d');

  function draw() {
    const design = designs[side];
    paint(context, template, design, color.value);
    download.disabled = !design.image || !template;
    prepare.disabled = exporting || submittedRevision === orderRevision || !Object.values(designs).some(item => item.file);
    $('shirt-remove-art').disabled = !design.file;
    $('shirt-art-name').textContent = design.file?.name || '';
  }

  function syncControls() {
    const design = designs[side];
    scale.value = design.scale;
    horizontal.value = design.x;
    height.value = design.y;
    front.setAttribute('aria-pressed', String(side === 'front'));
    back.setAttribute('aria-pressed', String(side === 'back'));
    $('shirt-chest').hidden = side !== 'front';
    canvas.setAttribute('aria-label', side === 'front' ? 'Vista del frente de la remera' : 'Vista de la espalda de la remera');
  }

  function templateKey(cut, view) {
    return cut + (view === 'back' ? '-espalda' : '');
  }

  async function changeFit() {
    const token = ++fitRevision;
    template = null;
    draw();
    error.textContent = 'Cargando remera…';
    try {
      const selected = await loadTemplate(templateKey(fit.value, side));
      if (token !== fitRevision) return;
      template = selected;
      error.textContent = '';
      draw();
    } catch {
      if (token === fitRevision) error.textContent = 'No pudimos cargar este corte. Probá con otro.';
    }
  }

  open.addEventListener('click', async () => {
    open.disabled = true;
    try {
      await authorize();
      dialog.showModal();
      changeFit();
    } catch (problem) {
      report(problem);
    } finally {
      open.disabled = false;
    }
  });

  function selectSide(value) {
    if (value === side) return;
    side = value;
    art.value = '';
    syncControls();
    changeFit();
  }

  front.addEventListener('click', () => selectSide('front'));
  back.addEventListener('click', () => selectSide('back'));
  fit.addEventListener('change', () => { invalidateOrder(); changeFit(); });
  color.addEventListener('change', () => { invalidateOrder(); draw(); });
  size.addEventListener('input', invalidateOrder);
  quantity.addEventListener('input', invalidateOrder);
  phone.addEventListener('input', invalidateOrder);
  contactName.addEventListener('input', invalidateOrder);
  for (const [control, property] of [[scale, 'scale'], [horizontal, 'x'], [height, 'y']]) {
    control.addEventListener('input', () => {
      designs[side][property] = Number(control.value);
      invalidateOrder();
      draw();
    });
  }

  $('shirt-center').onclick = () => {
    designs[side].x = 320;
    syncControls();
    invalidateOrder();
    draw();
  };
  $('shirt-chest').onclick = () => {
    Object.assign(designs.front, {x: 370, y: 195, scale: 65});
    syncControls();
    invalidateOrder();
    draw();
  };
  $('shirt-remove-art').onclick = () => {
    const design = designs[side];
    design.revision++;
    design.image = null;
    design.file = null;
    art.value = '';
    invalidateOrder();
    draw();
  };

  art.addEventListener('change', async () => {
    const file = art.files[0];
    if (!file) return;
    const design = designs[side];
    const token = ++design.revision;
    error.textContent = '';
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
      error.textContent = 'Elegí un PNG, JPG o WebP de hasta 8 MB.';
      art.value = '';
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const candidate = new Image();
      candidate.src = url;
      await candidate.decode();
      if (token !== design.revision || !dialog.open || !Object.values(designs).includes(design)) return;
      design.image = candidate;
      design.file = file;
      invalidateOrder();
      draw();
    } catch {
      if (token === design.revision && design === designs[side]) {
        error.textContent = 'No pudimos abrir esa imagen.';
        art.value = '';
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  });

  function saveDownload(href, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = href;
    link.click();
  }

  download.addEventListener('click', () => {
    saveDownload(canvas.toDataURL('image/png'), 'vandal-' + (side === 'front' ? 'frente' : 'espalda') + '.png');
  });

  prepare.addEventListener('click', async () => {
    const count = Number(quantity.value);
    if (!size.value.trim() || !Number.isInteger(count) || count < 1 || count > 99) {
      orderStatus.textContent = 'Indicá el talle y una cantidad de 1 a 99.';
      return;
    }
    const customer = contactName.value.trim();
    if (!customer || customer.length > 80) {
      orderStatus.textContent = 'Ingresá un nombre de contacto de hasta 80 caracteres.';
      return;
    }
    const contact = phone.value.replace(/[\s().-]/g, '');
    if (!/^\+?[0-9]{8,15}$/.test(contact)) {
      orderStatus.textContent = 'Ingresá un número de contacto válido.';
      return;
    }

    invalidateOrder();
    const token = orderRevision;
    const cut = fit.value;
    const shade = color.value;
    const snapshot = Object.entries(designs).map(([view, design]) => [view, {...design}]);
    const order = {
      id: crypto.randomUUID(),
      phone: contact,
      cut,
      color: {'#242424': 'negro', '#f7f6f1': 'blanco', '#999999': 'gris'}[shade],
      size: size.value.trim(),
      quantity: count,
      artwork: {nombre: customer}
    };
    exporting = true;
    draw();
    orderStatus.textContent = 'Guardando solicitud…';
    try {
      const files = [];
      const previews = document.createElement('canvas');
      previews.width = canvas.width;
      previews.height = canvas.height;
      const target = previews.getContext('2d');
      for (const [view, design] of snapshot) {
        const label = view === 'front' ? 'frente' : 'espalda';
        const mockup = await loadTemplate(templateKey(cut, view));
        paint(target, mockup, design, shade);
        const png = await new Promise(resolve => previews.toBlob(resolve, 'image/png'));
        if (!png) throw Error('No pudimos generar la vista previa.');
        files.push(['vista-' + label + '.png', png]);
        if (design.file) {
          const ext = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}[design.file.type];
          const filename = 'estampa-' + label + '.' + ext;
          files.push([filename, design.file]);
          order.artwork[label] = {archivo: filename, nombreOriginal: design.file.name, escala: design.scale, centroX: design.x, bordeSuperiorY: design.y};
        }
      }
      if (token !== orderRevision || !dialog.open) return;
      const savedId = await save(order, files) || order.id;
      submittedRevision = token;
      submitted();
      if (token === orderRevision) {
        orderStatus.textContent = 'Solicitud guardada. Referencia ' + savedId.slice(0, 8).toUpperCase() + '.';
      }
    } catch (problem) {
      if (token === orderRevision) orderStatus.textContent = formatError(problem);
    } finally {
      exporting = false;
      draw();
    }
  });

  dialog.addEventListener('close', () => {
    fitRevision++;
    invalidateOrder();
    designs = {front: blankSide(), back: blankSide()};
    side = 'front';
    template = null;
    art.value = '';
    phone.value = '';
    contactName.value = '';
    error.textContent = '';
    syncControls();
    draw();
  });
}
