window.VandalCloudReady=(async()=>{
  const cfg=window.VANDAL_SUPABASE;
  if(!cfg?.url||!cfg?.publishableKey)throw Error('Falta la configuración de Supabase.');
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const client=createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  const C=window.VandalCatalog;
  function normalize(p){return {id:p.id,name:p.name,description:p.description||'',category:p.category,colors:p.colors,sizes:p.sizes,size_prices:C.sizePrices(p.size_prices,p.sizes),price:p.price===null?null:Number(p.price),visible:p.visible,featured:p.featured,photo:p.photo||'',sort_order:p.sort_order||0}}
  function clean(input){const p=normalize(input);if(typeof p.id!=='string'||!p.id.match(/^[A-Za-z0-9_-]{1,100}$/)||typeof p.name!=='string'||!p.name.trim()||p.name.length>100||typeof p.description!=='string'||p.description.length>1500||!['urbano','minimal','grafico'].includes(p.category)||![p.colors,p.sizes].every(a=>Array.isArray(a)&&a.length>0&&a.length<=20&&a.every(s=>typeof s==='string'&&s.trim()&&s.length<=40))||!(p.price===null||Number.isFinite(p.price)&&Number.isInteger(p.price)&&p.price>=0)||typeof p.visible!=='boolean'||typeof p.featured!=='boolean')throw Error('Revisá los datos de la remera.');if(p.photo){const url=new URL(p.photo);if(url.origin!==new URL(cfg.url).origin||!url.pathname.startsWith('/storage/v1/object/public/'+cfg.bucket+'/'))throw Error('La foto debe estar guardada en el espacio de VANDAL.')}return p}
  function check(error){if(error)throw Error(error.message||'No se pudo completar la operación.');}
  async function load(){const {data,error}=await client.from('vandal_products').select('*').order('sort_order').order('created_at');check(error);C.products=(data||[]).map(normalize);return C.products}
  async function isAdmin(){const {data,error}=await client.rpc('vandal_is_admin');check(error);return data===true}
  async function save(p){const value=clean(p);const {data,error}=await client.from('vandal_products').upsert(value,{onConflict:'id'}).select().single();check(error);await load();return normalize(data)}
  async function remove(id){const {data,error}=await client.from('vandal_products').delete().eq('id',id).select('id');check(error);if(!data?.length)throw Error('No se pudo eliminar. Revisá tus permisos y actualizá el catálogo.');await load()}
  async function upload(data){const {data:session,error:sessionError}=await client.auth.getSession();check(sessionError);const id=session.session?.user.id;if(!id)throw Error('Iniciá sesión para subir fotos.');const blob=await (await fetch(data)).blob();if(!['image/jpeg','image/png','image/webp'].includes(blob.type)||blob.size>8388608)throw Error('Foto inválida o demasiado pesada.');const path=id+'/'+crypto.randomUUID()+'.'+({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[blob.type]);const {error}=await client.storage.from(cfg.bucket).upload(path,blob,{contentType:blob.type,upsert:false,cacheControl:'31536000'});check(error);return client.storage.from(cfg.bucket).getPublicUrl(path).data.publicUrl}
  C.products=[];C.warning='';C.cloud=true;C.validate=data=>{if(!Array.isArray(data)||data.length>100)throw Error('El catálogo debe contener hasta 100 productos.');return data.map(clean)};
  return {client,load,isAdmin,save,remove,upload,clean};
})();
// El consumidor muestra el error en pantalla; evita rechazos sin manejar durante la carga.
window.VandalCloudReady.catch(()=>{});
