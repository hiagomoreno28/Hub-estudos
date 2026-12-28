'use strict';
/* Acha questões, acertos e tempo nas linhas de texto que o reconhecimento devolve.
   Cada linha: { t: texto, x, y, w, h } em pixels da imagem. */
const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function lerPrint(linhas) {
  const L = linhas.map((l) => ({ ...l, s: semAcento(l.t), cx: l.x + l.w / 2, cy: l.y + l.h / 2 })), marcas = [], r = {};
  const ROT = { e: /\berr(o|os|ad[ao]s?|ou)\b|\bincorret[ao]s?\b/, a: /\bacert(o|os|ou)\b|\bcorret[ao]s?\b|\bcert[ao]s?\b/, q: /\bquest(ao|oes)\b|\brespondidas\b|\bresolvidas\b/, min: /\btempo\b|\bduracao\b/ };
  const tempo = (s) => {
    let m = s.match(/\b(\d{1,2}):(\d{2}):(\d{2})\b/); if (m) return +m[1] * 60 + +m[2] + (+m[3] >= 30 ? 1 : 0);
    m = s.match(/\b(\d{1,2})\s*h(?:oras?)?\s*(?:e\s*)?(\d{1,2})?/); if (m) return +m[1] * 60 + +(m[2] || 0);
    m = s.match(/\b(\d{1,3})\s*(?:min|m\b|')/); if (m) return +m[1];
    m = s.match(/\b(\d{1,3}):(\d{2})\b/); if (m) return +m[1] + (+m[2] >= 30 ? 1 : 0);
    return null;
  };
  const guarda = (k, v, ...l) => { if (r[k] == null && v != null) { r[k] = v; marcas.push(...l); } };
  const limpa = (s) => s.replace(/\d+([.,]\d+)?\s*%/g, ' ');
  // 1. rótulo e número na mesma linha, ou "10 de 20 acertos"
  for (const l of L) {
    const s = limpa(l.s), par = s.match(/\b(\d{1,3})\s*(?:de|\/)\s*(\d{1,3})\b/);
    if (par && (ROT.a.test(s) || ROT.q.test(s)) && !/\d{1,2}\/\d{1,2}\/\d/.test(s) && +par[1] <= +par[2] && !ROT.e.test(s) && !/^\s*questao\b/.test(s)) { guarda('a', +par[1], l); guarda('q', +par[2], l); continue; }
    for (const k of ['e', 'a', 'q']) {
      const rot = ROT[k].source, m = s.match(new RegExp('(\\d{1,3})\\s*(?:' + rot + ')')) || s.match(new RegExp('(?:' + rot + ')\\s*[:\\-]?\\s*(\\d{1,3})\\b'));
      if (m && !/^\s*questao\b/.test(s)) guarda(k, +m.slice(1).filter((x) => /^\d+$/.test(x || ''))[0], l);
    }
    if (ROT.min.test(s) && tempo(s) != null) guarda('min', tempo(s), l);
  }
  // 2. rótulo numa linha e número em outra, a mais próxima
  const nums = L.filter((l) => /^\s*\d{1,3}\s*$/.test(l.s) && !marcas.includes(l)), pares = [];
  for (const k of ['e', 'a', 'q']) if (r[k] == null) for (const l of L) {
    if (!ROT[k].test(l.s) || /\d/.test(limpa(l.s)) || l.s.split(/\s+/).length > 4) continue;
    for (const n of nums) {
      const dx = Math.max(0, Math.abs(n.cx - l.cx) - (n.w + l.w) / 2), dy = Math.max(0, Math.abs(n.cy - l.cy) - (n.h + l.h) / 2), alt = Math.max(n.h, l.h);
      const alinhado = dx === 0 || dy === 0;
      // número sozinho na mesma linha do rótulo vale mesmo no outro canto da tela
      const so = dy === 0 && nums.filter((o) => Math.abs(o.cy - l.cy) < alt).length === 1;
      if (alinhado && dy < alt * 3 && (so || dx < alt * 14)) pares.push([dx + dy * 1.5, k, n, l]);
    }
  }
  const usados = new Set();
  for (const [, k, n, l] of pares.sort((a, b) => a[0] - b[0])) if (r[k] == null && !usados.has(n)) { usados.add(n); guarda(k, +n.s.trim(), n, l); }
  if (r.min == null) {
    const rot = L.find((l) => ROT.min.test(l.s)), cand = L.filter((l) => tempo(l.s) != null && l.y > 0.05 * Math.max(...L.map((x) => x.y + x.h)));
    const d = (l) => (rot ? Math.hypot(l.cx - rot.cx, l.cy - rot.cy) : 0);
    if (rot && cand.length) { const l = cand.sort((a, b) => d(a) - d(b))[0]; guarda('min', tempo(l.s), l, rot); }
    else { const l = cand.find((x) => /^\s*\d{1,3}\s*min/.test(x.s) || /^\s*\d{1,2}h\s*\d/.test(x.s)); if (l) guarda('min', tempo(l.s), l); }
  }
  // 3. o que falta sai da conta
  if (r.a != null && r.e != null && (r.q == null || r.q < r.a + r.e)) r.q = r.a + r.e;
  if (r.a == null && r.q != null && r.e != null && r.e <= r.q) r.a = r.q - r.e;
  if (r.a > r.q) delete r.a;
  return { q: r.q ?? null, a: r.a ?? null, min: r.min ?? null, marcas: [...new Set(marcas)].map(({ x, y, w, h }) => ({ x, y, w, h })), texto: L.map((l) => l.s).join('\n') };
}
if (typeof module !== 'undefined') module.exports = { lerPrint, semAcento };
