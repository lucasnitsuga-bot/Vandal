(() => {
  let clientPromise;
  const bucket = 'vandal-request-files';

  async function getClient() {
    if (!clientPromise) {
      clientPromise = import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm').then(({createClient}) => {
        const cfg = window.VANDAL_SUPABASE;
        return createClient(cfg.url, cfg.publishableKey, {
          auth: {storageKey: 'vandal-custom-guest', detectSessionInUrl: false}
        });
      }).catch(error => {
        clientPromise = undefined;
        throw error;
      });
    }
    return clientPromise;
  }

  async function saved(client) {
    const {data, error} = await client.rpc('vandal_guest_request_saved');
    if (error) throw error;
    return data === true;
  }

  async function save(order, files) {
    const client = await getClient();
    const current = await client.auth.getSession();
    if (current.error) throw current.error;
    let session = current.data.session;
    if (session && (!session.user.is_anonymous || await saved(client))) {
      const {error} = await client.auth.signOut({scope: 'local'});
      if (error) throw error;
      session = null;
    }
    if (!session) {
      const {data, error} = await client.auth.signInAnonymously();
      if (error) throw error;
      session = data.session;
    }
    // Check the public migration before uploading any assets.
    await saved(client);
    const id = session.user.id;
    const folder = id + '/' + id + '/';
    const storage = client.storage.from(bucket);
    const paths = files.map(([filename]) => folder + filename);
    try {
      for (const [index, [, file]] of files.entries()) {
        const {error} = await storage.upload(paths[index], file, {contentType: file.type, upsert: false});
        if (error) throw error;
      }
      const {error} = await client.from('vandal_custom_requests').insert({...order, id});
      if (error) throw error;
    } catch (problem) {
      const recorded = await saved(client).catch(() => null);
      if (!recorded) {
        if (recorded === false) await storage.remove(paths);
        throw problem;
      }
    }
    return id;
  }

  window.setupVandalShirtPreview({
    authorize: async () => {},
    save,
    report: error => { document.getElementById('shirt-launch-status').textContent = error.message; },
    formatError: error => {
      if (error?.code === 'over_request_rate_limit' || error?.status === 429) {
        return 'Hay demasiados intentos. Esperá unos minutos antes de volver a probar.';
      }
      if (error?.code === 'anonymous_provider_disabled') {
        return 'Supabase tiene desactivado el acceso de visitantes (anonymous_provider_disabled).';
      }
      if (error?.code === 'PGRST202') {
        return 'Supabase no encuentra la función de solicitudes públicas (PGRST202).';
      }
      return 'No pudimos guardar la solicitud. Volvé a intentar en unos minutos.';
    }
  });
})();
