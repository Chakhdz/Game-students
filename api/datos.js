const L = require('./_lib.js');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const a = await L.leer('acceso.json');
    if (!L.dentro(req, a && a.datos)) return res.status(401).json({ error: 'Sin acceso' });
    if (req.method === 'GET') { const d = await L.leer('datos.json'); return res.status(200).json(d || { datos: null, etag: null }); }
    if (req.method !== 'PUT') return res.status(405).json({ error: 'Método no permitido' });
    if (!L.esJson(req)) return res.status(400).json({ error: 'Solicitud inválida' });
    const { datos, etag } = req.body;
    if (!datos || datos.v !== 1 || !datos.grupos || typeof datos.grupos !== 'object' || JSON.stringify(datos).length > 2e6) return res.status(400).json({ error: 'Datos inválidos' });
    try { return res.status(200).json({ etag: await L.escribir('datos.json', datos, etag || null) }); }
    catch (e) {
      const d = await L.leer('datos.json');
      if (d && d.etag !== etag) return res.status(409).json(d);
      throw e;
    }
  } catch (e) { console.error('datos', e && e.name, e && e.message); return res.status(500).json({ error: 'No hay conexión con la base' }); }
};
