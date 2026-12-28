const L = require('./_lib.js');
const huella = L.huella;
const CLAVE = /^\d{4}$/, FACIL = c => /^(\d)\1+$/.test(c) || '01234567890'.includes(c) || '9876543210'.includes(c);
const cifra = (c, sal) => new Promise((ok, no) => L.crypto.scrypt(c, sal, 32, (e, k) => e ? no(e) : ok(k.toString('hex'))));
const guarda = async c => { const sal = L.crypto.randomBytes(16).toString('hex'); return { sal, clave: await cifra(c, sal) }; };
// Cinco intentos por red y espera de 15 minutos. Se apunta antes de revisar la clave, para que no se pueda probar en paralelo.
async function intento(req) {
  const p = 'intentos/' + huella(String(req.headers['x-forwarded-for'] || 'local').split(',')[0].trim()).slice(0, 24) + '.json', r = await L.leer(p), t = Date.now(), v = r && r.datos.hasta > t ? r.datos : { n: 0 };
  if (v.n >= 5) return null;
  try { await L.escribir(p, { n: v.n + 1, hasta: t + 9e5 }, r ? r.etag : null); } catch (e) { return null; }
  return { quedan: 4 - v.n, limpia: () => L.quitar([p]) };
}
// Sin contraseña: el primer dispositivo se queda con el acceso y conecta a los demás con un link de un solo uso.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const a = await L.leer('acceso.json'), dentro = L.dentro(req, a && a.datos);
    if (req.method === 'GET') { if (dentro) L.cookie(res, a.datos.secreto); return res.status(200).json({ configurado: !!a, dentro, clave: !!(a && a.datos.clave) }); }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
    if (!L.esJson(req)) return res.status(400).json({ error: 'Solicitud inválida' });

    if (typeof req.body.crear === 'string') {
      if (a) return res.status(409).json({ error: 'Ya hay una clave de profesor' });
      if (!CLAVE.test(req.body.crear) || FACIL(req.body.crear)) return res.status(400).json({ error: 'Esa clave es muy fácil' });
      const datos = { secreto: L.crypto.randomBytes(32).toString('hex'), ...await guarda(req.body.crear) };
      try { await L.escribir('acceso.json', datos, null); }
      catch (e) { if (await L.leer('acceso.json')) return res.status(409).json({ error: 'Ya hay una clave de profesor' }); throw e; }
      L.cookie(res, datos.secreto);
      return res.status(200).json({ ok: true });
    }
    if (typeof req.body.clave === 'string') {
      if (!a || !a.datos.clave) return res.status(409).json({ error: 'Todavía no hay clave' });
      if (!CLAVE.test(req.body.clave)) return res.status(400).json({ error: 'Son 4 números' });
      const q = await intento(req);
      if (!q) return res.status(429).json({ error: 'Demasiados intentos. Espera 15 minutos' });
      if (!L.igual(await cifra(req.body.clave, a.datos.sal), a.datos.clave)) return res.status(401).json({ error: q.quedan ? 'Esa no es la clave' : 'Demasiados intentos. Espera 15 minutos' });
      await q.limpia(); L.cookie(res, a.datos.secreto);
      return res.status(200).json({ ok: true });
    }
    if (typeof req.body.nueva === 'string') {
      if (!dentro) return res.status(401).json({ error: 'Sin acceso' });
      if (!CLAVE.test(req.body.nueva) || FACIL(req.body.nueva)) return res.status(400).json({ error: 'Esa clave es muy fácil' });
      await L.escribir('acceso.json', { ...a.datos, ...await guarda(req.body.nueva) }, a.etag);
      return res.status(200).json({ ok: true });
    }
    if (req.body.salir === true) { res.setHeader('Set-Cookie', 'sesion=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0'); return res.status(200).json({ ok: true }); }
    if (req.body.enlace === true) {
      if (!dentro) return res.status(401).json({ error: 'Sin acceso' });
      const t = L.crypto.randomBytes(24).toString('hex');
      await L.escribir('enlace.json', { h: huella(t), hasta: Date.now() + 9e5 }, '*');
      return res.status(200).json({ t });
    }
    if (typeof req.body.token === 'string' && a) {
      const e = await L.leer('enlace.json');
      if (!e || e.datos.hasta < Date.now() || !L.igual(huella(req.body.token), e.datos.h)) return res.status(401).json({ error: 'Ese link ya venció' });
      try { await L.escribir('enlace.json', { h: huella(L.crypto.randomBytes(24)), hasta: 0 }, e.etag); }
      catch (x) { return res.status(401).json({ error: 'Ese link ya venció' }); }
      L.cookie(res, a.datos.secreto);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'Solicitud inválida' });
  } catch (e) { console.error('acceso', e && e.name, e && e.message); return res.status(500).json({ error: 'No hay conexión con la base' }); }
};
