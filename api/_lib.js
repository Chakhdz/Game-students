const { get, put, list, del } = require('@vercel/blob');
const crypto = require('crypto');
const ROOT = process.env.VERCEL_ENV === 'production' ? 'prod/' : 'pruebas/';
const DIAS = 180;

async function leer(p) {
  const r = await get(ROOT + p, { access: 'private', useCache: false });
  if (!r || !r.stream) return null;
  return { datos: JSON.parse(await new Response(r.stream).text()), etag: r.blob.etag };
}
async function escribir(p, datos, etag) {
  const o = { access: 'private', addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60 };
  if (etag === '*') o.allowOverwrite = true; else if (etag) o.ifMatch = etag; else o.allowOverwrite = false;
  return (await put(ROOT + p, JSON.stringify(datos), o)).etag;
}
// Buzón: lo que mandan los alumnos vive en archivos aparte, para no chocar con lo que guarda el profesor.
const listar = async pre => (await list({ prefix: ROOT + pre, limit: 500 })).blobs.map(b => b.pathname.slice(ROOT.length));
const quitar = ps => ps.length ? del(ps.map(p => ROOT + p)) : null;
const huella = t => crypto.createHash('sha256').update(t).digest('hex');
const firma = (secreto, v) => crypto.createHmac('sha256', secreto).update(v).digest('hex');
const igual = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };

function cookie(res, secreto) {
  const exp = String(Date.now() + DIAS * 864e5);
  res.setHeader('Set-Cookie', `sesion=${exp}.${firma(secreto, exp)}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${DIAS * 86400}`);
}
function dentro(req, acceso) {
  const m = /(?:^|;\s*)sesion=(\d+)\.([0-9a-f]{64})/.exec(req.headers.cookie || '');
  return !!(m && acceso && Number(m[1]) > Date.now() && igual(m[2], firma(acceso.secreto, m[1])));
}
const esJson = req => /^application\/json/.test(req.headers['content-type'] || '') && req.body && typeof req.body === 'object';
module.exports = { leer, escribir, listar, quitar, huella, igual, cookie, dentro, esJson, crypto };
