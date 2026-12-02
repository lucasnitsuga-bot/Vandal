(async()=>{
const $=id=>document.getElementById(id),C=window.VandalCatalog;let api,products=[],editing=null,photo='',busy=false,uploadToken=0,pendingDelete=null,lastDeleted=null,importRows=null;
const status=(text,undo=false)=>{ $('status').replaceChildren(document.createTextNode(text));if(undo&&lastDeleted){const b=document.createElement('button');b.type='button';b.textContent='Deshacer';b.onclick=async()=>{try{await api.save(lastDeleted);lastDeleted=null;await reload();status('Remera restaurada.')}catch(e){status(e.message)}};$('status').append(b)}};
function fail(error){return error?.message||'No se pudo completar la operación.'}
function showEditor(show){$('editor').hidden=!show}
async function reload(){await api.load();products=C.products;list()}
function list(){ $('featured-count').textContent=products.filter(p=>p.visible&&p.featured).length+' / 5 destacadas';$('product-list').replaceChildren();if(!products.length){const p=document.createElement('p');p.className='empty';p.textContent='Todavía no hay remeras. Agregá la primera con su foto.';$('product-list').append(p)}products.forEach(p=>{const row=document.createElement('article');row.className='admin-row';const thumb=document.createElement('div');thumb.className='admin-thumb';thumb.append(C.photo(p));const info=document.createElement('div'),h=document.createElement('h3'),desc=document.createElement('p'),state=document.createElement('p');h.textContent=p.name;desc.textContent=C.format(p.price)+' · '+p.colors.join(', ');state.textContent=(p.visible?'Visible':'Oculta')+(p.featured?' · Destacada':'')+(!p.photo?' · Falta foto':'');info.append(h,desc,state);const actions=document.createElement('div');actions.className='admin-actions';for(const [label,fn]of [['Editar',()=>edit(p)],[(p.visible?'Ocultar':'Mostrar'),async()=>{await api.save({...p,visible:!p.visible});await reload();status('Visibilidad actualizada en la tienda.')}],[(p.featured?'Quitar destacado':'Destacar'),async()=>{if(!p.featured&&!p.visible)throw Error('Primero mostr á la remera en la tienda.'.replace('mostr á','mostrá'));await api.save({...p,featured:!p.featured});await reload();status('Destacados actualizados.')}],['Eliminar',()=>{pendingDelete=p.id;$('delete-message').textContent='Vas a quitar «'+p.name+'» del catálogo compartido. Podés deshacer la última eliminación durante esta sesión.';$('delete-dialog').showModal()}]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',label+' '+p.name);b.onclick=async()=>{if(busy)return;b.disabled=true;try{await fn()}catch(e){status(fail(e))}finally{b.disabled=false}};actions.append(b)}info.append(actions);row.append(thumb,info);$('product-list').append(row)})}
function preview(){$('photo-preview').hidden=!photo;$('remove-photo').hidden=!photo;if(photo)$('photo-preview').src=photo;else $('photo-preview').removeAttribute('src')}
function edit(p){uploadToken++;editing=p?.id??null;photo=p?.photo??'';busy=false;$('save').disabled=false;showEditor(true);$('editor-heading').textContent=p?'Editar remera':'Nueva remera';$('name').value=p?.name??'';$('description').value=p?.description??'';$('price').value=p?.price??'';$('category').value=p?.category??'urbano';$('colors').value=p?.colors.join(', ')??'Negro';$('sizes').value=p?.sizes.join(', ')??'S, M, L, XL';$('visible').checked=p?.visible??true;$('featured').checked=p?.featured??false;$('photo').value='';$('error').textContent='';preview();$('editor').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});$('name').focus({preventScroll:true})}
function close(){if(busy)return;uploadToken++;showEditor(false);editing=null;photo=''}
function toggleBusy(state){busy=state;$('save').disabled=state;$('cancel').disabled=state;$('cancel-top').disabled=state;$('photo').disabled=state;$('remove-photo').disabled=state;$('new').disabled=state;}
$('new').onclick=()=>{if(!busy)edit(null)};$('cancel').onclick=close;$('cancel-top').onclick=close;$('remove-photo').onclick=()=>{if(busy)return;uploadToken++;photo='';$('photo').value='';preview()};
$('photo').onchange=async()=>{const file=$('photo').files[0];if(!file)return;const token=++uploadToken;toggleBusy(true);$('error').textContent='Preparando la foto…';let url;try{if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Elegí un JPG, PNG o WEBP de hasta 8 MB.');url=URL.createObjectURL(file);const image=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('No pudimos abrir esa imagen.'));im.src=url});const scale=Math.min(1,1400/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#f1eee7';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);let data=canvas.toDataURL('image/jpeg',.82);if(data.length>1800000)data=canvas.toDataURL('image/jpeg',.6);if(data.length>1800000)throw Error('La foto sigue siendo pesada. Probá con una imagen más liviana.');if(token!==uploadToken)return;photo=data;preview();$('error').textContent='Foto preparada. Guardá para subirla a la tienda.'}catch(e){if(token===uploadToken){$('error').textContent=fail(e);$('photo').value=''}}finally{if(url)URL.revokeObjectURL(url);if(token===uploadToken)toggleBusy(false)}};
$('editor').onsubmit=async e=>{e.preventDefault();if(busy)return;toggleBusy(true);$('error').textContent='Guardando…';try{const split=id=>[...new Set($(id).value.split(',').map(s=>s.trim()).filter(Boolean))];const existing=products.find(p=>p.id===editing);const value={id:editing??crypto.randomUUID(),name:$('name').value.trim(),description:$('description').value.trim(),price:$('price').value===''?null:Number($('price').value),category:$('category').value,colors:split('colors'),sizes:split('sizes'),visible:$('visible').checked,featured:$('featured').checked,sort_order:existing?.sort_order??products.length,photo:photo.startsWith('data:')?'':photo};api.clean(value);if(value.visible&&value.featured&&products.filter(p=>p.visible&&p.featured&&p.id!==value.id).length>=5)throw Error('Podés destacar hasta 5 remeras. Quitá una de destacados primero.');if(photo.startsWith('data:')){photo=await api.upload(photo);value.photo=photo;preview()}await api.save(value);await reload();toggleBusy(false);close();status('Remera guardada en Supabase. Ya está disponible en los otros dispositivos.')}catch(e){$('error').textContent=fail(e)}finally{toggleBusy(false)}};
$('confirm-delete').onclick=async()=>{if(busy)return;const product=products.find(p=>p.id===pendingDelete);if(!product){$('delete-dialog').close();return}toggleBusy(true);$('confirm-delete').disabled=true;try{await api.remove(product.id);lastDeleted=product;await reload();if(editing===product.id){toggleBusy(false);close()}$('delete-dialog').close();status('Remera eliminada del catálogo.',true)}catch(e){$('delete-dialog').close();status(fail(e))}finally{toggleBusy(false);$('confirm-delete').disabled=false}};$('cancel-delete').onclick=()=>$('delete-dialog').close();$('delete-dialog').querySelector('.close').onclick=()=>$('delete-dialog').close();
$('export').onclick=async()=>{if(busy)return;try{await reload();const blob=new Blob([JSON.stringify({version:3,products},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='VANDAL-catalogo-supabase.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Catálogo exportado. Incluye los enlaces a las fotos guardadas en Supabase.')}catch(e){status(fail(e))}};
function validateImport(data){if(![1,2,3].includes(data.version)||!Array.isArray(data.products)||data.products.length>100)throw Error('Archivo de catálogo incompatible.');const ids=new Set();return data.products.map((p,i)=>{if(ids.has(p.id))throw Error('Hay productos repetidos en el archivo.');ids.add(p.id);const inline=data.version===2&&typeof p.photo==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.photo)&&p.photo.length<=1800000?p.photo:'';const normalized={...p,description:p.description||'',featured:data.version===1?!!p.rack:!!p.featured,sort_order:p.sort_order??i,photo:inline||data.version===1?'':p.photo||''};api.clean(normalized);return {product:normalized,inline}})}
$('import').onchange=async()=>{if(busy)return;try{const file=$('import').files[0];if(!file)return;if(file.size>8*1024*1024)throw Error('El archivo supera 8 MB.');importRows=validateImport(JSON.parse(await file.text()));$('import-message').textContent='Se guardarán '+importRows.length+' productos en Supabase. Los que tengan el mismo identificador se actualizarán. Los demás productos actuales se conservan. Las fotos locales del respaldo se subirán automáticamente.';$('import-dialog').showModal()}catch(e){status('No se pudo leer el archivo: '+fail(e))}finally{$('import').value=''}};
$('confirm-import').onclick=async()=>{if(!importRows||busy)return;toggleBusy(true);$('confirm-import').disabled=true;let saved=0;try{await reload();const merged=new Map(products.map(p=>[p.id,p]));importRows.forEach(row=>merged.set(row.product.id,row.product));if([...merged.values()].filter(p=>p.visible&&p.featured).length>5)throw Error('La combinación supera 5 destacadas. Quitá destacados antes de importar.');for(const row of importRows){status('Importando '+(saved+1)+' de '+importRows.length+'…');if(row.inline){row.product.photo=await api.upload(row.inline);row.inline=''}await api.save(row.product);saved++}await reload();$('import-dialog').close();importRows=null;status('Importación completada: '+saved+' productos.')}catch(e){await reload().catch(()=>{});$('import-dialog').close();status('Se guardaron '+saved+' productos antes del error: '+fail(e)+'. Podés volver a importar para completar lo pendiente.')}finally{toggleBusy(false);$('confirm-import').disabled=false}};$('cancel-import').onclick=()=>$('import-dialog').close();$('import-dialog').querySelector('.close').onclick=()=>$('import-dialog').close();
function createShirtOrderZip(files) {
  const table = Uint32Array.from({length: 256}, (_, byte) => {
    let value = byte;
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
    return value;
  });
  const locals = [];
  const entries = [];
  const encoder = new TextEncoder();
  let offset = 0;
  let directorySize = 0;

  // Store entries without compression so the originals remain byte-for-byte intact.
  for (const [filename, bytes] of files) {
    const name = encoder.encode(filename);
    let crc = 0xffffffff;
    for (const byte of bytes) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
    crc = (crc ^ 0xffffffff) >>> 0;

    const local = new Uint8Array(30 + name.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(12, 33, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, bytes.length, true);
    localView.setUint32(22, bytes.length, true);
    localView.setUint16(26, name.length, true);
    local.set(name, 30);

    const entry = new Uint8Array(46 + name.length);
    const entryView = new DataView(entry.buffer);
    entryView.setUint32(0, 0x02014b50, true);
    entryView.setUint16(4, 20, true);
    entry.set(local.subarray(4, 28), 6);
    entryView.setUint32(42, offset, true);
    entry.set(name, 46);
    entries.push(entry);
    locals.push(local, bytes);
    offset += local.length + bytes.length;
    directorySize += entry.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...locals, ...entries, end.buffer], {type: 'application/zip'});
}

function setupShirtPreview() {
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
  const send = $('send-shirt-order');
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
  let orderRevision = 0;

  function invalidateOrder() {
    orderRevision++;
    send.hidden = true;
    send.removeAttribute('href');
    orderStatus.textContent = '';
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
    prepare.disabled = exporting || !Object.values(designs).some(item => item.file);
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
      const {data, error: sessionError} = await api.client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!data.session || !await api.isAdmin()) throw Error('Volvé a iniciar sesión como administrador.');
      dialog.showModal();
      changeFit();
    } catch (problem) {
      status(fail(problem));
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
    invalidateOrder();
    const token = orderRevision;
    const cut = fit.value;
    const shade = color.value;
    const snapshot = Object.entries(designs).map(([view, design]) => [view, {...design}]);
    const order = {
      referencia: 'VANDAL-' + crypto.randomUUID().slice(0, 8).toUpperCase(),
      tipo: 'Prueba privada',
      corte: fit.selectedOptions[0].textContent.trim(),
      color: color.selectedOptions[0].textContent.trim(),
      talle: size.value.trim(),
      cantidad: count
    };
    exporting = true;
    draw();
    orderStatus.textContent = 'Preparando el paquete…';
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
        if (!png) throw Error('No pudimos exportar la vista previa.');
        files.push(['vista-' + label + '.png', new Uint8Array(await png.arrayBuffer())]);
        if (design.file) {
          const ext = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}[design.file.type];
          const filename = 'estampa-' + label + '.' + ext;
          files.push([filename, new Uint8Array(await design.file.arrayBuffer())]);
          order[label] = {archivo: filename, nombreOriginal: design.file.name, escala: design.scale, centroX: design.x, bordeSuperiorY: design.y};
        }
      }
      files.push(['pedido.json', new TextEncoder().encode(JSON.stringify(order, null, 2))]);
      if (token !== orderRevision || !dialog.open) return;
      const url = URL.createObjectURL(createShirtOrderZip(files));
      saveDownload(url, order.referencia + '.zip');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      const message = 'Hola, VANDAL. Este es un pedido de prueba.\n'
        + 'Referencia: ' + order.referencia + '\n'
        + order.corte + ' / ' + order.color + ' / Talle ' + order.talle + ' / Cantidad ' + count
        + '\nAdjunto el paquete con las vistas y los archivos de la estampa.';
      send.href = 'https://wa.me/595985780905?text=' + encodeURIComponent(message);
      send.hidden = false;
      orderStatus.textContent = 'Paquete listo. Abrí WhatsApp y adjuntá el ZIP descargado.';
    } catch (problem) {
      if (token === orderRevision) orderStatus.textContent = fail(problem);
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
    error.textContent = '';
    syncControls();
    draw();
  });
}

setupShirtPreview();

async function checkAccess(){const {data,error}=await api.client.auth.getSession();if(error)throw error;const session=data.session;$('signed-in').hidden=!session;$('session-email').textContent=session?.user.email||'';if(!session){$('login-panel').hidden=false;$('admin-content').hidden=true;return}if(!await api.isAdmin()){$('login-panel').hidden=false;$('admin-content').hidden=true;$('auth-error').textContent='Tu usuario inició sesión, pero todavía no tiene permiso de administrador. Revisá vandal_admins en Supabase.';return}await reload();$('login-panel').hidden=true;$('admin-content').hidden=false;$('auth-error').textContent=''}
$('login-form').onsubmit=async e=>{e.preventDefault();$('sign-in').disabled=true;$('auth-error').textContent='Iniciando sesión…';try{if(!api)api=await window.VandalCloudReady;const {error}=await api.client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)throw error;$('password').value='';await checkAccess()}catch(e){$('auth-error').textContent=fail(e)}finally{$('sign-in').disabled=false}};
$('logout').onclick=async()=>{if(busy)return;try{const {error}=await api.client.auth.signOut();if(error)throw error;showEditor(false);products=[];C.products=[];lastDeleted=null;$('product-list').replaceChildren();await checkAccess()}catch(e){status(fail(e))}};
try{api=await window.VandalCloudReady;await checkAccess()}catch(e){$('auth-error').textContent='No se pudo conectar con Supabase: '+fail(e)}
})();
