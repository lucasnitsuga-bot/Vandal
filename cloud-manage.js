(async()=>{
const $=id=>document.getElementById(id),C=window.VandalCatalog;let api,products=[],editing=null,photo='',busy=false,uploadToken=0,pendingDelete=null,lastDeleted=null,importRows=null;
const status=(text,undo=false)=>{ $('status').replaceChildren(document.createTextNode(text));if(undo&&lastDeleted){const b=document.createElement('button');b.type='button';b.textContent='Deshacer';b.onclick=async()=>{try{await api.save(lastDeleted);lastDeleted=null;await reload();status('Remera restaurada.')}catch(e){status(e.message)}};$('status').append(b)}};
function fail(error){return error?.message||'No se pudo completar la operación.'}
function showAdminSection(section) {
  const tabs = {stock: ['tab-stock', 'stock-panel'], orders: ['tab-orders', 'custom-inbox'], editor: ['new', 'product-editor-panel']};
  for (const [key, [button, panel]] of Object.entries(tabs)) {
    $(button).setAttribute('aria-pressed', String(key === section));
    $(panel).hidden = key !== section;
  }
  if (section === 'orders') void refreshCustomInbox();
}
$('tab-stock').onclick = () => { if (!busy) close(); };
$('tab-orders').onclick = () => {
  if (busy) return;
  close();
  showAdminSection('orders');
};
function showEditor(show){$('editor').hidden=!show}
async function reload(){await api.load();products=C.products;list()}
function list(){ $('featured-count').textContent=products.filter(p=>p.visible&&p.featured).length+' / 5 destacadas';$('product-list').replaceChildren();if(!products.length){const p=document.createElement('p');p.className='empty';p.textContent='Todavía no hay remeras. Agregá la primera con su foto.';$('product-list').append(p)}products.forEach(p=>{const row=document.createElement('article');row.className='admin-row';const thumb=document.createElement('div');thumb.className='admin-thumb';thumb.append(C.photo(p));const info=document.createElement('div'),h=document.createElement('h3'),desc=document.createElement('p'),state=document.createElement('p');h.textContent=p.name;desc.textContent=C.format(p.price)+' · '+p.colors.join(', ');state.textContent=(p.visible?'Visible':'Oculta')+(p.featured?' · Destacada':'')+(!p.photo?' · Falta foto':'');info.append(h,desc,state);const actions=document.createElement('div');actions.className='admin-actions';for(const [label,fn]of [['Editar',()=>edit(p)],[(p.visible?'Ocultar':'Mostrar'),async()=>{await api.save({...p,visible:!p.visible});await reload();status('Visibilidad actualizada en la tienda.')}],[(p.featured?'Quitar destacado':'Destacar'),async()=>{if(!p.featured&&!p.visible)throw Error('Primero mostr á la remera en la tienda.'.replace('mostr á','mostrá'));await api.save({...p,featured:!p.featured});await reload();status('Destacados actualizados.')}],['Eliminar',()=>{pendingDelete=p.id;$('delete-message').textContent='Vas a quitar «'+p.name+'» del catálogo compartido. Podés deshacer la última eliminación durante esta sesión.';$('delete-dialog').showModal()}]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',label+' '+p.name);b.onclick=async()=>{if(busy)return;b.disabled=true;try{await fn()}catch(e){status(fail(e))}finally{b.disabled=false}};actions.append(b)}info.append(actions);row.append(thumb,info);$('product-list').append(row)})}
function preview(){$('photo-preview').hidden=!photo;$('remove-photo').hidden=!photo;if(photo)$('photo-preview').src=photo;else $('photo-preview').removeAttribute('src')}
function edit(p){uploadToken++;editing=p?.id??null;photo=p?.photo??'';busy=false;$('save').disabled=false;showEditor(true);showAdminSection('editor');$('editor-heading').textContent=p?'Editar remera':'Nueva remera';$('name').value=p?.name??'';$('description').value=p?.description??'';$('price').value=p?.price??'';$('category').value=p?.category??'urbano';$('colors').value=p?.colors.join(', ')??'Negro';$('sizes').value=p?.sizes.join(', ')??'S, M, L, XL';$('visible').checked=p?.visible??true;$('featured').checked=p?.featured??false;$('photo').value='';$('error').textContent='';preview();$('editor').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});$('name').focus({preventScroll:true})}
function close(){if(busy)return;uploadToken++;showEditor(false);editing=null;photo='';showAdminSection('stock')}
function toggleBusy(state){busy=state;$('save').disabled=state;$('cancel').disabled=state;$('cancel-top').disabled=state;$('photo').disabled=state;$('remove-photo').disabled=state;$('new').disabled=state;}
$('new').onclick=()=>{if(!busy)edit(null)};$('cancel').onclick=close;$('cancel-top').onclick=close;$('remove-photo').onclick=()=>{if(busy)return;uploadToken++;photo='';$('photo').value='';preview()};
$('photo').onchange=async()=>{const file=$('photo').files[0];if(!file)return;const token=++uploadToken;toggleBusy(true);$('error').textContent='Preparando la foto…';let url;try{if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Elegí un JPG, PNG o WEBP de hasta 8 MB.');url=URL.createObjectURL(file);const image=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('No pudimos abrir esa imagen.'));im.src=url});const scale=Math.min(1,1400/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#f1eee7';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);let data=canvas.toDataURL('image/jpeg',.82);if(data.length>1800000)data=canvas.toDataURL('image/jpeg',.6);if(data.length>1800000)throw Error('La foto sigue siendo pesada. Probá con una imagen más liviana.');if(token!==uploadToken)return;photo=data;preview();$('error').textContent='Foto preparada. Guardá para subirla a la tienda.'}catch(e){if(token===uploadToken){$('error').textContent=fail(e);$('photo').value=''}}finally{if(url)URL.revokeObjectURL(url);if(token===uploadToken)toggleBusy(false)}};
$('editor').onsubmit=async e=>{e.preventDefault();if(busy)return;toggleBusy(true);$('error').textContent='Guardando…';try{const split=id=>[...new Set($(id).value.split(',').map(s=>s.trim()).filter(Boolean))];const existing=products.find(p=>p.id===editing);const value={id:editing??crypto.randomUUID(),name:$('name').value.trim(),description:$('description').value.trim(),price:$('price').value===''?null:Number($('price').value),category:$('category').value,colors:split('colors'),sizes:split('sizes'),visible:$('visible').checked,featured:$('featured').checked,sort_order:existing?.sort_order??products.length,photo:photo.startsWith('data:')?'':photo};api.clean(value);if(value.visible&&value.featured&&products.filter(p=>p.visible&&p.featured&&p.id!==value.id).length>=5)throw Error('Podés destacar hasta 5 remeras. Quitá una de destacados primero.');if(photo.startsWith('data:')){photo=await api.upload(photo);value.photo=photo;preview()}await api.save(value);await reload();toggleBusy(false);close();status('Remera guardada en Supabase. Ya está disponible en los otros dispositivos.')}catch(e){$('error').textContent=fail(e)}finally{toggleBusy(false)}};
$('confirm-delete').onclick=async()=>{if(busy)return;const product=products.find(p=>p.id===pendingDelete);if(!product){$('delete-dialog').close();return}toggleBusy(true);$('confirm-delete').disabled=true;try{await api.remove(product.id);lastDeleted=product;await reload();if(editing===product.id){toggleBusy(false);close()}$('delete-dialog').close();status('Remera eliminada del catálogo.',true)}catch(e){$('delete-dialog').close();status(fail(e))}finally{toggleBusy(false);$('confirm-delete').disabled=false}};$('cancel-delete').onclick=()=>$('delete-dialog').close();$('delete-dialog').querySelector('.close').onclick=()=>$('delete-dialog').close();
$('export').onclick=async()=>{if(busy)return;try{await reload();const blob=new Blob([JSON.stringify({version:3,products},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='VANDAL-catalogo-supabase.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Catálogo exportado. Incluye los enlaces a las fotos guardadas en Supabase.')}catch(e){status(fail(e))}};
function validateImport(data){if(![1,2,3].includes(data.version)||!Array.isArray(data.products)||data.products.length>100)throw Error('Archivo de catálogo incompatible.');const ids=new Set();return data.products.map((p,i)=>{if(ids.has(p.id))throw Error('Hay productos repetidos en el archivo.');ids.add(p.id);const inline=data.version===2&&typeof p.photo==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.photo)&&p.photo.length<=1800000?p.photo:'';const normalized={...p,description:p.description||'',featured:data.version===1?!!p.rack:!!p.featured,sort_order:p.sort_order??i,photo:inline||data.version===1?'':p.photo||''};api.clean(normalized);return {product:normalized,inline}})}
$('import').onchange=async()=>{if(busy)return;try{const file=$('import').files[0];if(!file)return;if(file.size>8*1024*1024)throw Error('El archivo supera 8 MB.');importRows=validateImport(JSON.parse(await file.text()));$('import-message').textContent='Se guardarán '+importRows.length+' productos en Supabase. Los que tengan el mismo identificador se actualizarán. Los demás productos actuales se conservan. Las fotos locales del respaldo se subirán automáticamente.';$('import-dialog').showModal()}catch(e){status('No se pudo leer el archivo: '+fail(e))}finally{$('import').value=''}};
$('confirm-import').onclick=async()=>{if(!importRows||busy)return;toggleBusy(true);$('confirm-import').disabled=true;let saved=0;try{await reload();const merged=new Map(products.map(p=>[p.id,p]));importRows.forEach(row=>merged.set(row.product.id,row.product));if([...merged.values()].filter(p=>p.visible&&p.featured).length>5)throw Error('La combinación supera 5 destacadas. Quitá destacados antes de importar.');for(const row of importRows){status('Importando '+(saved+1)+' de '+importRows.length+'…');if(row.inline){row.product.photo=await api.upload(row.inline);row.inline=''}await api.save(row.product);saved++}await reload();$('import-dialog').close();importRows=null;status('Importación completada: '+saved+' productos.')}catch(e){await reload().catch(()=>{});$('import-dialog').close();status('Se guardaron '+saved+' productos antes del error: '+fail(e)+'. Podés volver a importar para completar lo pendiente.')}finally{toggleBusy(false);$('confirm-import').disabled=false}};$('cancel-import').onclick=()=>$('import-dialog').close();$('import-dialog').querySelector('.close').onclick=()=>$('import-dialog').close();
const requestTable = 'vandal_custom_requests';
const requestBucket = 'vandal-request-files';
let inboxBusy = false, inboxLimit = 20;

function customRequestError(error) {
  if (error?.code === '42501') return 'Faltan permisos en Supabase para completar esta operación.';
  if (['PGRST205', '42P01'].includes(error?.code) || /bucket not found/i.test(error?.message || '')) {
    return 'Falta activar las solicitudes personalizadas en Supabase.';
  }
  return fail(error);
}

async function saveCustomRequest(order, files) {
  const {data, error} = await api.client.auth.getSession();
  if (error) throw error;
  if (!data.session) throw Error('Volvé a iniciar sesión para enviar la solicitud.');
  const folder = data.session.user.id + '/' + order.id + '/';
  const storage = api.client.storage.from(requestBucket);
  const paths = files.map(([filename]) => folder + filename);
  try {
    for (const [index, [, file]] of files.entries()) {
      const {error: uploadError} = await storage.upload(paths[index], file, {contentType: file.type});
      if (uploadError) throw uploadError;
    }
    const {error: insertError} = await api.client.from(requestTable).insert(order);
    if (insertError) throw insertError;
  } catch (problem) {
    // The insert may have succeeded even if its response was lost.
    const result = await api.client.from(requestTable).select('id').eq('id', order.id).maybeSingle();
    if (result.data) return;
    if (!result.error) await storage.remove(paths);
    throw problem;
  }
}

function requestElement(tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}

async function openRequest(row, container, badge) {
  const files = [
    {name: 'vista-frente.png', label: 'Frente', preview: true},
    {name: 'vista-espalda.png', label: 'Espalda', preview: true}
  ];
  for (const [side, label] of [['frente', 'Frente'], ['espalda', 'Espalda']]) {
    const name = row.artwork?.[side]?.archivo;
    if (['png', 'jpg', 'webp'].some(ext => name === 'estampa-' + side + '.' + ext)) {
      files.push({name, label: 'Estampa original · ' + label, preview: false});
    }
  }
  const storage = api.client.storage.from(requestBucket);
  const folder = row.created_by + '/' + row.id + '/';
  const links = await Promise.all(files.map(async file => {
    const options = file.preview ? undefined : {download: file.name};
    const {data, error} = await storage.createSignedUrl(folder + file.name, 600, options);
    if (error) throw error;
    const link = requestElement('a', file.preview ? '' : file.label);
    link.href = data.signedUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (file.preview) {
      const image = document.createElement('img');
      image.src = data.signedUrl;
      image.alt = 'Vista de la remera · ' + file.label;
      link.append(image, requestElement('span', file.label));
    }
    return link;
  }));
  container.replaceChildren(...links);
  if (row.read_at) return;
  const now = new Date().toISOString();
  const {error} = await api.client.from(requestTable).update({read_at: now}).eq('id', row.id);
  if (error) throw error;
  row.read_at = now;
  badge.remove();
  void refreshCustomInbox();
}

function renderRequest(row) {
  const article = document.createElement('article');
  article.className = 'custom-request';
  const cuts = {basica: 'Básica', oversize: 'Oversize', boxy: 'Boxy'};
  const heading = requestElement('h3', cuts[row.cut] + ' · ' + row.color + ' · Talle ' + row.size);
  const badge = requestElement('span', '');
  badge.className = 'request-dot';
  const badgeLabel = requestElement('span', 'Pedido nuevo');
  badgeLabel.className = 'request-sr';
  badge.append(badgeLabel);
  if (!row.read_at) heading.append(' ', badge);
  const date = new Intl.DateTimeFormat('es-PY', {dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Asuncion'}).format(new Date(row.created_at));
  const meta = requestElement('p', date + ' · Cantidad ' + row.quantity + ' · Ref. ' + row.id.slice(0, 8).toUpperCase());
  const contact = requestElement('a', row.phone);
  contact.href = 'tel:' + row.phone;
  const views = document.createElement('details');
  views.append(requestElement('summary', 'Ver diseño y archivos'));
  const gallery = document.createElement('div');
  gallery.className = 'custom-request-files';
  views.append(gallery);
  views.addEventListener('toggle', async () => {
    if (!views.open) return;
    gallery.textContent = 'Cargando archivos…';
    try {
      await openRequest(row, gallery, badge);
    } catch (error) {
      gallery.append(requestElement('p', customRequestError(error)));
    }
  });
  const name = row.artwork?.nombre;
  const remove = requestElement('button', 'Borrar pedido');
  remove.type = 'button';
  remove.className = 'small-button';
  remove.onclick = async () => {
    if (!window.confirm('¿Borrar este pedido y sus archivos?')) return;
    const feedback = $('custom-action-status');
    feedback.textContent = '';
    remove.disabled = true;
    try {
      const result = await api.client.from(requestTable).delete().eq('id', row.id).select('id');
      if (result.error) throw result.error;
      if (!result.data.length) throw Error('No se pudo borrar el pedido. Revisá los permisos en Supabase.');
      article.remove();
      delete $('custom-requests').dataset.version;
      feedback.textContent = 'Pedido borrado.';
      const folder = row.created_by + '/' + row.id + '/';
      const filenames = ['vista-frente.png', 'vista-espalda.png'];
      for (const side of ['frente', 'espalda']) {
        const filename = row.artwork?.[side]?.archivo;
        if (['png', 'jpg', 'webp'].some(ext => filename === 'estampa-' + side + '.' + ext)) filenames.push(filename);
      }
      const storage = api.client.storage.from(requestBucket);
      const cleanup = await storage.remove(filenames.map(filename => folder + filename));
      if (cleanup.error || cleanup.data.length !== filenames.length) {
        feedback.textContent = 'Pedido borrado. Algunos archivos requieren limpieza en Supabase.';
      }
    } catch (problem) {
      feedback.textContent = customRequestError(problem);
    } finally {
      remove.disabled = false;
      void refreshCustomInbox();
    }
  };
  article.append(heading, meta, 'Contacto: ', ...(name ? [requestElement('strong', name), ' · '] : []), contact, views, remove);
  return article;
}

async function refreshCustomInbox() {
  if (inboxBusy || !api || $('admin-content').hidden) return;
  inboxBusy = true;
  const list = $('custom-requests');
  try {
    const unread = await api.client.from(requestTable).select('id', {count: 'exact', head: true}).is('read_at', null);
    if (unread.error) throw unread.error;
    if ($('admin-content').hidden) return;
    $('custom-unread').hidden = !unread.count;
    if ($('custom-inbox').hidden || list.querySelector('details[open]')) return;
    const result = await api.client.from(requestTable).select('*').order('created_at', {ascending: false}).order('id').limit(inboxLimit + 1);
    if (result.error) throw result.error;
    if ($('admin-content').hidden || list.querySelector('details[open]')) return;
    const rows = result.data.slice(0, inboxLimit);
    const key = JSON.stringify(rows);
    if (list.dataset.version !== key) {
      list.replaceChildren(...(rows.length ? rows.map(renderRequest) : [requestElement('p', 'Todavía no hay solicitudes.')]));
      list.dataset.version = key;
    }
    $('custom-more').hidden = result.data.length <= inboxLimit;
  } catch (error) {
    if (!$('custom-inbox').hidden && !list.querySelector('details[open]')) {
      list.textContent = customRequestError(error);
      delete list.dataset.version;
    }
  } finally {
    inboxBusy = false;
  }
}

$('custom-more').addEventListener('click', () => {
  $('custom-requests').querySelectorAll('details[open]').forEach(item => { item.open = false; });
  inboxLimit += 20;
  void refreshCustomInbox();
});
setInterval(() => {
  if (!document.hidden) void refreshCustomInbox();
}, 15000);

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
      await saveCustomRequest(order, files);
      submittedRevision = token;
      void refreshCustomInbox();
      if (token === orderRevision) {
        orderStatus.textContent = 'Solicitud guardada. Referencia ' + order.id.slice(0, 8).toUpperCase() + '.';
      }
    } catch (problem) {
      if (token === orderRevision) orderStatus.textContent = customRequestError(problem);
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

setupShirtPreview();

async function checkAccess(){const {data,error}=await api.client.auth.getSession();if(error)throw error;const session=data.session;$('signed-in').hidden=!session;$('session-email').textContent=session?.user.email||'';if(!session){$('login-panel').hidden=false;$('admin-content').hidden=true;return}if(!await api.isAdmin()){$('login-panel').hidden=false;$('admin-content').hidden=true;$('auth-error').textContent='Tu usuario inició sesión, pero todavía no tiene permiso de administrador. Revisá vandal_admins en Supabase.';return}await reload();$('login-panel').hidden=true;$('admin-content').hidden=false;$('auth-error').textContent='';void refreshCustomInbox()}
$('login-form').onsubmit=async e=>{e.preventDefault();$('sign-in').disabled=true;$('auth-error').textContent='Iniciando sesión…';try{if(!api)api=await window.VandalCloudReady;const {error}=await api.client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)throw error;$('password').value='';await checkAccess()}catch(e){$('auth-error').textContent=fail(e)}finally{$('sign-in').disabled=false}};
$('logout').onclick=async()=>{if(busy)return;try{const {error}=await api.client.auth.signOut();if(error)throw error;showEditor(false);products=[];C.products=[];lastDeleted=null;$('product-list').replaceChildren();showAdminSection('stock');$('custom-unread').hidden=true;$('custom-action-status').textContent='';$('custom-requests').replaceChildren();delete $('custom-requests').dataset.version;inboxLimit=20;await checkAccess()}catch(e){status(fail(e))}};
try{api=await window.VandalCloudReady;await checkAccess()}catch(e){$('auth-error').textContent='No se pudo conectar con Supabase: '+fail(e)}
})();
