'use strict';
/* Regras do hub, sem tela: ciclo, filas de aulas, revisões, Pomodoro e números. */
const DIA = 864e5, PRAZOS = [3, 7, 15, 30, 60];
const dn = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / DIA; };
const iso = (n) => new Date(n * DIA).toISOString().slice(0, 10);
const hojeN = (t = Date.now()) => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DIA; };
const soma = (l, f) => l.reduce((s, x) => s + (f(x) || 0), 0);

/* Pesos da objetiva de 2021 (Analista Judiciário, Área de Apoio). "fase" espalha as sessões de cada matéria pela volta. */
const MATERIAS = [
  ['adm', 'Administração Pública', 'Adm. Púb.', 0, 36, 5, 0.2],
  ['dadm', 'Direito Administrativo', 'Dir. Adm.', 1, 14, 2, 0.4],
  ['port', 'Português', 'Port.', 2, 15, 2, 0.6],
  ['leg', 'Legislação Complementar', 'Legisl.', 3, 20, 2, 0.3],
  ['const', 'Direito Constitucional', 'Const.', 4, 10, 1, 0.5],
  ['red', 'Redação', 'Redação', 5, 0, 2, 0.8],
  ['goias', 'História e Geografia de Goiás', 'História', 6, 5, 0, 0.35],
];

function novo() {
  const e = {
    v: 1, prova: { nome: 'simulado', data: '' }, meta: 60, porDia: 3, tema: 'auto',
    materias: MATERIAS.map(([id, nome, curto, cor, peso, volta, fase]) => ({ id, nome, curto, cor, peso, volta, fase, fila: [], provaQ: 0, provaA: 0, ...(id === 'red' ? { rodizio: ['Treino de tese, com a S Pen', 'Discursiva completa'], vez: 0 } : {}) })),
    ciclo: { volta: 1, feitas: 0, ordem: [] }, registros: [], revisoes: [], cartoes: null, sessao: null, porAula: true,
  };
  e.ciclo.ordem = montar(e.materias);
  return e;
}

/** Um backup só entra se tiver a forma certa; campos novos recebem o valor padrão. */
function validar(o) {
  if (!o || typeof o !== 'object' || o.v !== 1 || !Array.isArray(o.materias) || !o.materias.length || !Array.isArray(o.registros) || !Array.isArray(o.revisoes) || !o.ciclo || !Array.isArray(o.ciclo.ordem)) return null;
  const ids = new Set(o.materias.map((m) => m && m.id));
  if (!o.materias.every((m) => m && typeof m.id === 'string' && typeof m.nome === 'string' && Array.isArray(m.fila)) || !o.registros.every((r) => r && /^\d{4}-\d\d-\d\d$/.test(r.data))) return null;
  const e = { ...novo(), ...o };
  if (!e.ciclo.ordem.every((id) => ids.has(id))) e.ciclo = { volta: e.ciclo.volta || 1, feitas: 0, ordem: montar(e.materias) };
  if (!o.porAula) passarParaAulas(e);
  return e;
}

function montar(materias, fora = {}) {
  const l = [];
  materias.forEach((m, i) => { const n = Math.max(0, m.volta - (fora[m.id] || 0)); for (let k = 0; k < n; k++) l.push([(k + m.fase) / n, i, m.id]); });
  return l.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
}

const materia = (e, id) => e.materias.find((m) => m.id === id);
const pendentes = (m) => m.fila.filter((a) => !a.ok);

/** O que estudar na k-ésima sessão ainda não feita de uma matéria. */
function aula(m, k = 0) {
  const p = pendentes(m);
  if (p[k]) return { t: p[k].t, top: p[k].top, aula: true };
  if (m.rodizio) { const t = m.rodizio[(m.vez + k) % m.rodizio.length]; return { t, top: t, redacao: true }; }
  return { t: m.fila.length ? 'Questões e revisão' : 'Questões do que você já viu', top: m.fila.length ? m.fila[m.fila.length - 1].top : m.nome };
}

/** Sessões da volta: as feitas, a próxima e as que faltam, cada uma com a sua aula. */
function sessoes(e) {
  const conta = {};
  return e.ciclo.ordem.map((id, i) => {
    const feita = i < e.ciclo.feitas, m = materia(e, id), k = feita ? 0 : (conta[id] = (conta[id] ?? -1) + 1);
    return { i, id, m, feita, k, ...(feita ? {} : { agora: aula(m, k), depois: aula(m, k + 1) }) };
  });
}

function refazerVolta(e) {
  const c = e.ciclo, antes = c.ordem.slice(0, c.feitas), fora = {};
  antes.forEach((id) => { fora[id] = (fora[id] || 0) + 1; });
  c.ordem = [...antes, ...montar(e.materias, fora)];
  fecharVolta(e);
}
function fecharVolta(e) {
  const c = e.ciclo;
  if (c.feitas && c.feitas >= c.ordem.length) { c.volta++; c.feitas = 0; c.ordem = montar(e.materias); }
}
/** Traz a sessão i para ser a próxima, sem perder nenhuma. */
function puxar(e, i) { const o = e.ciclo.ordem, [x] = o.splice(i, 1); o.splice(e.ciclo.feitas, 0, x); }

/* ---------- revisões: 3, 7, 15, 30 e 60 dias depois da aula ---------- */
const nAula = (t) => +(t.match(/\baula (\d+)/i)?.[1] || 0);
/** Uma revisão por aula, ou por tópico quando só houve questões. Quem já está na fila não entra de novo. */
function agendar(e, m, assunto, dia, { top, pc } = {}) {
  const ja = e.revisoes.find((r) => r.m === m && (r.assunto === assunto || (!top && r.top === assunto)));
  if (ja) return ja;
  const r = { id: m + '|' + assunto, m, assunto, ...(top ? { top } : {}), est: iso(dia), feitas: 0, prox: iso(dia + PRAZOS[0]), ...(pc == null ? {} : { pc }) };
  e.revisoes.push(r);
  return r;
}
/** Com acerto abaixo da meta, a mesma revisão volta em 3 dias; senão, vem o próximo intervalo. */
function revisou(r, dia, pc = null, meta = 60) {
  if (pc != null) r.pc = pc;
  if (pc != null && pc < meta) { r.prox = iso(dia + PRAZOS[0]); return; }
  r.feitas++;
  r.prox = r.feitas < PRAZOS.length ? iso(dia + PRAZOS[r.feitas] - PRAZOS[r.feitas - 1]) : null;
}
/** Dados de antes da revisão por aula: cada aula já feita entra na fila, contando do dia em que foi estudada. */
function passarParaAulas(e) {
  e.porAula = true;
  const lista = (n) => (n.match(/\baulas? \d+(?:, \d+)*(?: e \d+)?/gi) || []).flatMap((x) => x.match(/\d+/g).map(Number));
  for (const m of e.materias) {
    const R = e.registros.filter((r) => r.m === m.id).sort((a, b) => dn(a.data) - dn(b.data));
    if (!R.length) continue;
    for (const a of m.fila.filter((x) => x.ok)) {
      const n = nAula(a.t), r = R.find((x) => (x.nota || '').includes(a.t)) || (n && R.find((x) => lista(x.nota || '').includes(n))) || R[R.length - 1];
      e.revisoes = e.revisoes.filter((x) => !(x.m === m.id && !x.top && x.assunto === a.top && !x.feitas));
      agendar(e, m.id, a.t, dn(r.data), { top: a.top });
    }
  }
}
/** "aula 4", "aulas 4 e 5", "aulas 1 a 3" ou, sem número, o que vem depois do tópico. */
function tituloAulas(top, ts) {
  const n = ts.map(nAula).sort((a, b) => a - b), seguidas = n.every((x, i) => !i || x === n[i - 1] + 1);
  if (ts.length === 1) return ts[0].replace(/ de \d+$/, '');
  if (n[0]) return top + ', aulas ' + (n.length > 2 && seguidas ? n[0] + ' a ' + n[n.length - 1] : n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1]);
  return top + ', ' + ts.length + ' partes';
}
/** Revisões na ordem do dia. As aulas do mesmo tópico que caem juntas viram uma só; as atrasadas contam como de hoje. */
function grupos(e, h) {
  const g = new Map();
  for (const r of e.revisoes) {
    if (!r.prox) continue;
    const d = Math.max(h, dn(r.prox)), k = r.m + '|' + (r.top ? r.top : r.assunto + '|') + '|' + d;
    if (g.has(k)) g.get(k).rs.push(r); else g.set(k, { m: r.m, d, rs: [r] });
  }
  return [...g.values()].map((x) => {
    const rs = x.rs.sort((a, b) => a.feitas - b.feitas), r = rs[0];
    return { id: r.id, m: x.m, d: x.d, t: r.top ? tituloAulas(r.top, rs.map((y) => y.assunto)) : r.assunto, top: r.top || r.assunto, ids: rs.map((y) => y.id), n: r.feitas, est: r.est, pc: r.pc, antiga: Math.min(...rs.map((y) => dn(y.prox))) };
  }).sort((a, b) => a.d - b.d || a.antiga - b.antiga);
}
/** Datas das cinco revisões de um grupo; as que faltam andam junto se a próxima atrasar. */
function caminho(g) {
  const l = PRAZOS.map((p, i) => ({ p, feita: i < g.n, agora: i === g.n, d: null }));
  for (let i = g.n, d = g.d; i < l.length; i++) { if (i > g.n) d += PRAZOS[i] - PRAZOS[i - 1]; l[i].d = d; }
  return l;
}
const vencidas = (e, dia) => e.revisoes.filter((r) => r.prox && dn(r.prox) <= dia).sort((a, b) => dn(a.prox) - dn(b.prox));

/* ---------- Pomodoro: guarda a hora do fim, então continua certo com a tela apagada ---------- */
const MODOS = [{ t: '25 e 5 min', foco: 25, pausa: 5, n: 2 }, { t: '50 e 10 min', foco: 50, pausa: 10, n: 1 }];
const tamanho = (s, pausa = s.pausa) => (pausa ? MODOS[s.modo].pausa : MODOS[s.modo].foco) * 60000;
const zerar = (s, modo = s.modo) => Object.assign(s, { modo, k: 0, pausa: false, on: false, resta: MODOS[modo].foco * 60000, fim: 0 });
const falta = (s, t) => Math.max(0, s.on ? s.fim - t : s.resta);
const focado = (s, t) => s.foco + (s.pausa ? 0 : tamanho(s) - falta(s, t));
/** Passa para a próxima fase. Depois da última pausa, para e espera. */
function virar(s, t) {
  if (!s.pausa) { s.foco += tamanho(s) - falta(s, t); s.pausa = true; }
  else { s.pausa = false; s.k++; if (s.k >= MODOS[s.modo].n) { zerar(s); return; } }
  s.resta = tamanho(s);
  if (s.on) s.fim = t + s.resta;
}
function andar(s, t) { let mudou = false; while (s.on && s.fim <= t) { virar(s, s.fim); mudou = true; } return mudou; }
function ligar(s, t) { if (s.on) { s.resta = falta(s, t); s.on = false; } else { s.fim = t + s.resta; s.on = true; } }
/** Horas em que o tablet precisa tocar até o fim da sessão. */
function alarmes(s, t) {
  const c = { ...s }, l = [];
  while (c.on) {
    const em = c.fim, era = c.pausa; virar(c, em);
    l.push({ em, titulo: era ? (c.on ? 'Hora de voltar ao foco' : 'Pausa terminada') : 'Hora da pausa', texto: era ? (c.on ? 'Foco ' + (c.k + 1) + ' de ' + MODOS[c.modo].n + ', ' + MODOS[c.modo].foco + ' minutos.' : 'Sessão completa. Registre o que você fez.') : MODOS[c.modo].pausa + ' minutos. Levante e beba água.' });
  }
  return l.filter((a) => a.em > t);
}

/* ---------- números ---------- */
function numeros(e) {
  const R = e.registros, q = soma(R, (r) => r.q), a = soma(R, (r) => r.a), min = soma(R, (r) => r.min);
  return { q, a, min, dias: new Set(R.map((r) => r.data)).size, aulas: soma(e.materias, (m) => m.fila.filter((x) => x.ok).length), total: soma(e.materias, (m) => m.fila.length), disc: soma(R, (r) => (r.discursiva ? 1 : 0)) };
}
/** Pontos que faltam garantir: o peso da matéria menos o acerto até agora, com a prova de referência junto. */
function pontos(e) {
  return e.materias.filter((m) => m.peso).map((m) => {
    const R = e.registros.filter((r) => r.m === m.id), rq = soma(R, (r) => r.q), ra = soma(R, (r) => r.a), q = rq + m.provaQ, a = ra + m.provaA;
    const falta = m.peso * (1 - (q ? a / q : 0));
    return { m, rq, ra, min: soma(R, (r) => r.min), falta, g: Math.round(falta) };
  }).sort((x, y) => y.falta - x.falta);
}
/** Aulas terminadas num registro. Os importados do painel antigo só têm a anotação. */
function aulasDe(r) {
  if (r.aulas != null) return r.aulas;
  if (r.m === 'rev') return 0;
  const n = r.nota || '', l = n.match(/\baula \d+/gi) || [], v = n.match(/\baulas ((?:\d+(?:, | e )?)+)/i);
  return l.length + (v ? v[1].match(/\d+/g).length : 0);
}
/** Minutos, dias com estudo, aulas, questões e sessões do ciclo entre dois dias, os dois incluídos. */
function periodo(e, de, ate) {
  const l = e.registros.filter((r) => { const d = dn(r.data); return d >= de && d <= ate; }), min = soma(l, (r) => r.min), dias = new Set(l.filter((r) => r.min > 0).map((r) => r.data)).size;
  return { min, dias, media: dias ? Math.round(min / dias) : 0, aulas: soma(l, aulasDe), q: soma(l, (r) => r.q), a: soma(l, (r) => r.a), sessoes: l.filter((r) => r.ciclo).length };
}
const segunda = (n) => n - (new Date(n * DIA).getUTCDay() + 6) % 7;
const primeiro = (n) => dn(iso(n).slice(0, 8) + '01');
/** O período de cada matéria, com a revisão à parte: primeiro a de mais tempo. */
function porMateria(e, de, ate) {
  return [...e.materias.map((m) => m.id), 'rev'].map((id) => ({ id, ...periodo({ registros: e.registros.filter((r) => r.m === id) }, de, ate) })).filter((x) => x.min || x.q || x.aulas).sort((a, b) => b.min - a.min || b.q - a.q);
}
/** Hoje, a semana (de segunda a domingo), o mês e os últimos 7 dias. A meta conta 50 min de foco por sessão e 6 dias por semana. */
function progresso(e, h) {
  const seg = segunda(h), dia1 = primeiro(h), meta = e.porDia * 50;
  return { hoje: periodo(e, h, h), semana: periodo(e, seg, h), mes: periodo(e, dia1, h), meta, metaSemana: meta * 6, dias: [6, 5, 4, 3, 2, 1, 0].map((k) => ({ d: h - k, min: periodo(e, h - k, h - k).min })) };
}

if (typeof module !== 'undefined') module.exports = { PRAZOS, grupos, caminho, tituloAulas, aulasDe, segunda, primeiro, porMateria, periodo, progresso, dn, iso, hojeN, novo, validar, montar, materia, aula, sessoes, refazerVolta, fecharVolta, puxar, agendar, revisou, vencidas, MODOS, zerar, falta, focado, virar, andar, ligar, alarmes, numeros, pontos };
