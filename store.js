(async()=>{const C=window.VandalCatalog,$=s=>document.querySelector(s),visible=()=>C.products.filter(p=>p.visible);let current=null,filter='all',cart=[];const cartKey='vandal-cart-v3';try{const raw=JSON.parse(localStorage.getItem(cartKey)||'[]');cart=Array.isArray(raw)?raw.filter(x=>x&&typeof x.id==='string'&&typeof x.color==='string'&&typeof x.size==='string'&&Number.isInteger(x.qty)&&x.qty>0&&x.qty<=99):[]}catch{}const pd=$('#product-dialog'),cd=$('#cart-dialog');
$('#featured').textContent='Cargando colección…';
try{const cloud=await window.VandalCloudReady;await cloud.load()}catch(e){C.products=[];$('#featured').textContent='No pudimos cargar la colección. Probá recargar la página.';$('#products').textContent='El catálogo no está disponible por el momento.';$('#product-count').textContent='';const retry=document.createElement('button');retry.className='button secondary';retry.textContent='Volver a intentar';retry.onclick=()=>location.reload();$('#products').append(retry);$('.cart-open').disabled=true;return}
function card(p,featured=false){const b=document.createElement('button');b.className='product-card';b.setAttribute('aria-label','Ver '+p.name);b.dataset.id=p.id;const frame=C.photo(p,{eager:featured});const tag=document.createElement('span');tag.className='photo-tag';tag.textContent={urbano:'URBANO',minimal:'MINIMAL',grafico:'GRÁFICO'}[p.category];const arrow=document.createElement('span');arrow.className='photo-arrow';arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');frame.append(tag,arrow);const info=document.createElement('div');info.className='card-info';const h=document.createElement('h3');h.textContent=p.name;const meta=document.createElement('p');meta.className='card-meta';meta.textContent=p.colors.join(' / ');const price=document.createElement('p');price.className='card-price';price.textContent=C.format(p.price);info.append(h,meta,price);b.append(frame,info);b.onclick=()=>open(p);return b}
const featuredRoot = $('#featured');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let featuredKey;
let featuredIndex = 0;
let featuredPaused = reducedMotion.matches;
let featuredTimer;
let featuredVisible = true;

function renderFeatured(products) {
  const marked = products.filter(product => product.featured);
  const featured = (marked.length ? marked : products).slice(0, 5);
  const key = JSON.stringify(featured);
  if (key === featuredKey) return;
  featuredKey = key;
  clearInterval(featuredTimer);
  featuredIndex = Math.min(featuredIndex, Math.max(0, featured.length - 1));

  if (!featured.length) {
    const note = document.createElement('p');
    note.className = 'no-featured';
    note.textContent = 'Próximamente, nuevas remeras.';
    featuredRoot.replaceChildren(note);
    return;
  }

  const slides = featured.map(product => {
    const slide = card(product, true);
    slide.querySelector('.card-price').remove();
    return slide;
  });
  const viewport = document.createElement('div');
  viewport.className = 'featured-viewport';
  viewport.append(...slides);
  featuredRoot.replaceChildren(viewport);
  if (slides.length === 1) return;

  const controls = document.createElement('div');
  controls.className = 'featured-controls';
  const position = document.createElement('span');
  position.className = 'featured-position';
  controls.append(position);

  let animations = [];

  function show(index, direction = 0) {
    const previous = slides[featuredIndex];
    featuredIndex = (index + slides.length) % slides.length;
    const current = slides[featuredIndex];
    const animate = direction && previous !== current && !reducedMotion.matches && current.animate;

    animations.forEach(animation => animation.cancel());
    animations = [];
    slides.forEach(slide => {
      slide.hidden = slide !== current && !(animate && slide === previous);
      slide.inert = slide !== current;
    });

    if (animate) {
      const timing = { duration: 450, easing: 'cubic-bezier(.25,.7,.25,1)' };
      const resting = { transform: 'translateX(0)' };
      const exiting = previous.animate([resting, { transform: 'translateX(' + (-direction * 100) + '%)' }], timing);
      const entering = current.animate([{ transform: 'translateX(' + (direction * 100) + '%)' }, resting], timing);
      exiting.onfinish = () => { previous.hidden = true; };
      animations = [exiting, entering];
    }
    position.textContent = (featuredIndex + 1) + ' / ' + slides.length;
  }

  function resetTimer() {
    clearInterval(featuredTimer);
    if (featuredPaused) return;
    featuredTimer = setInterval(() => {
      if (document.hidden || !featuredVisible || document.querySelector('dialog[open]')) return;
      if (featuredRoot.matches(':focus-within') || (window.matchMedia('(hover: hover)').matches && featuredRoot.matches(':hover'))) return;
      show(featuredIndex + 1, 1);
    }, 5000);
  }

  function control(text, label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.setAttribute('aria-label', label);
    button.addEventListener('click', action);
    controls.append(button);
    return button;
  }

  control('←', 'Remera anterior', () => { show(featuredIndex - 1, -1); resetTimer(); });
  control('→', 'Remera siguiente', () => { show(featuredIndex + 1, 1); resetTimer(); });
  const pause = control('', '', () => {
    featuredPaused = !featuredPaused;
    updatePause();
    resetTimer();
  });

  function updatePause() {
    pause.textContent = featuredPaused ? '▶︎' : 'Ⅱ';
    pause.setAttribute('aria-label', featuredPaused ? 'Reproducir carrusel' : 'Pausar carrusel');
  }

  featuredRoot.append(controls);
  show(featuredIndex);
  updatePause();
  resetTimer();
}

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    featuredVisible = entry.isIntersecting;
  });
  observer.observe(featuredRoot);
}
reducedMotion.addEventListener('change', event => {
  featuredPaused = event.matches;
  featuredKey = undefined;
  renderFeatured(visible());
});

function renderCatalog(){const products=visible();renderFeatured(products);const filtered=products.filter(p=>filter==='all'||p.category===filter);$('#products').replaceChildren(...filtered.map(p=>card(p)));$('#product-count').textContent=filtered.length+' '+(filtered.length===1?'prenda':'prendas');$('#empty-filter').hidden=filtered.length>0}
function open(p){current=p;$('#product-title').textContent=p.name;$('#product-description').textContent=p.description;$('#product-price').textContent=C.format(p.price);$('#detail-photo').replaceChildren(C.photo(p,{eager:true}));$('#product-color-select').replaceChildren(...p.colors.map(c=>new Option(c,c)));$('#size').replaceChildren(new Option('Seleccioná tu talle',''),...p.sizes.map(s=>new Option(s,s)));$('#quantity').value=1;$('#product-error').textContent='';pd.showModal()}
function pick(){const p=C.products.find(x=>x.id===current?.id),size=$('#size').value,color=$('#product-color-select').value,qty=Number($('#quantity').value);if(!p?.visible||!p.sizes.includes(size)||!p.colors.includes(color)||!Number.isInteger(qty)||qty<1||qty>99){$('#product-error').textContent='Seleccioná un talle, un color y una cantidad de 1 a 99.';return null}return {id:p.id,size,color,qty}}
function resolve(line){const p=C.products.find(p=>p.id===line.id);return p?.visible&&p.sizes.includes(line.size)&&p.colors.includes(line.color)?p:null}
function orderURL(lines){const valid=lines.map(l=>({line:l,p:resolve(l)})).filter(x=>x.p);const msg='Hola VANDAL, me gustaría pedir:\n\n'+valid.map(({line:l,p},i)=>`${i+1}. ${p.name}\nColor: ${l.color} | Talle: ${l.size} | Cantidad: ${l.qty}\nPrecio unitario: ${C.format(p.price)}`).join('\n\n')+'\n\n¿Me confirman disponibilidad, total, formas de pago y entrega?';return 'https://wa.me/595985780905?text='+encodeURIComponent(msg)}
function persist(){try{localStorage.setItem(cartKey,JSON.stringify(cart))}catch{}renderCart()}
function renderCart(){$('#cart-count').textContent=cart.reduce((s,l)=>s+l.qty,0);const host=$('#cart-lines');host.replaceChildren();let known=0,unknown=false,invalid=false;if(!cart.length){const note=document.createElement('p');note.className='cart-empty';note.textContent='Tu carrito está vacío. Explorá la colección y encontrá tu próxima remera.';host.append(note)}cart.forEach((line,i)=>{const p=resolve(line);if(!p)invalid=true;else if(p.price===null)unknown=true;else known+=p.price*line.qty;const row=document.createElement('article');row.className='cart-line';if(p)row.append(C.photo(p));else row.append(document.createElement('span'));const info=document.createElement('div'),h=document.createElement('h3'),desc=document.createElement('p'),price=document.createElement('p');h.textContent=p?.name||'Producto no disponible';desc.textContent=`${line.color} · Talle ${line.size}`;price.textContent=p?C.format(p.price):'Quitá este producto para continuar.';const controls=document.createElement('div');controls.className='cart-controls';const minus=document.createElement('button'),count=document.createElement('span'),plus=document.createElement('button'),remove=document.createElement('button');minus.textContent='−';minus.setAttribute('aria-label','Restar una unidad de '+h.textContent);minus.onclick=()=>{if(line.qty===1)cart.splice(i,1);else line.qty--;persist()};count.textContent=line.qty;plus.textContent='+';plus.setAttribute('aria-label','Sumar una unidad de '+h.textContent);plus.disabled=line.qty>=99||!p;plus.onclick=()=>{line.qty++;persist()};remove.textContent='Quitar';remove.className='remove';remove.setAttribute('aria-label','Quitar '+h.textContent);remove.onclick=()=>{cart.splice(i,1);persist()};controls.append(minus,count,plus,remove);info.append(h,desc,price,controls);row.append(info);host.append(row)});const summary=$('#cart-summary');summary.replaceChildren();if(cart.length){const label=document.createElement('span'),total=document.createElement('strong');label.textContent=invalid?'Revisá tu selección':unknown?'Subtotal conocido':'Subtotal';total.textContent=invalid?'Hay prendas no disponibles':unknown&&known===0?'A consultar':C.format(known)+(unknown?' + a consultar':'');summary.append(label,total)}const checkout=$('#checkout');checkout.hidden=!cart.length||invalid;if(!checkout.hidden)checkout.href=orderURL(cart);else checkout.removeAttribute('href')}
$('#add-cart').onclick=()=>{const line=pick();if(!line)return;const same=cart.find(x=>x.id===line.id&&x.color===line.color&&x.size===line.size);if(same&&same.qty+line.qty>99){$('#product-error').textContent='El máximo por talle y color es de 99 unidades.';return}if(same)same.qty+=line.qty;else cart.push(line);persist();pd.close();cd.showModal()};$('#buy-now').onclick=()=>{const line=pick();if(line)window.open(orderURL([line]),'_blank','noopener,noreferrer')};$('.cart-open').onclick=()=>{renderCart();cd.showModal()};$('#keep-shopping').onclick=()=>cd.close();[pd, cd].forEach(d=>{d.querySelector('.close').onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}})});document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});renderCatalog()});document.querySelectorAll('.ticker-track').forEach(track=>{for(let i=0;i<4;i++){const group=document.createElement('span');group.className='ticker-group';group.innerHTML='MENOS REGLAS. MÁS IDENTIDAD. <b>✳</b> VANDAL / REMERAS CON IDENTIDAD. <b>✳</b>';if(i)group.setAttribute('aria-hidden','true');track.append(group)}});window.addEventListener('storage',e=>{if(e.key===C.key){try{C.products=C.validate(JSON.parse(e.newValue||'[]'));pd.close();renderCatalog();renderCart()}catch{}}if(e.key===cartKey){try{const data=JSON.parse(e.newValue||'[]');if(Array.isArray(data)){cart=data.filter(x=>x&&typeof x.id==='string'&&Number.isInteger(x.qty)&&x.qty>0&&x.qty<=99);renderCart()}}catch{}}});renderCatalog();renderCart();})();
