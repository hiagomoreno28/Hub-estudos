'use strict';
const $ = (id) => document.getElementById(id);
const nat = window.Nativo || null;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (x, d = 0) => x.toLocaleString('pt-BR', { maximumFractionDigits: d });
const pl = (n, um, varios) => num(n) + ' ' + (n === 1 ? um : varios);
const data = (n, o) => new Date(n * DIA).toLocaleDateString('pt-BR', { timeZone: 'UTC', ...o });
const hm = (m) => (m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''));
/** O tempo por extenso no tablet e curto, 2:53, no celular. */
const cabe = (m) => `<span class="lg">${hm(m)}</span><span class="ct">${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}</span>`;
const curta = (n) => data(n, { day: '2-digit', month: '2-digit' });
const longa = (n) => data(n, { day: 'numeric', month: 'long' });

/* ---------- dados ---------- */
const CHAVE = 'estudos';
let E, primeira = false;
try { E = validar(JSON.parse(localStorage.getItem(CHAVE))); } catch { E = null; }
if (!E) {
  // Um arquivo que não abriu fica guardado à parte, em vez de ser apagado pelo novo.
  const velho = localStorage.getItem(CHAVE);
  if (velho) localStorage.setItem(CHAVE + '-ilegivel', velho);
  E = novo(); primeira = true;
}
const salva = () => { try { localStorage.setItem(CHAVE, JSON.stringify(E)); return true; } catch { avisa('Não consegui salvar. Libere espaço no tablet.'); return false; } };

/* Folhas escritas à mão ficam no IndexedDB, uma por tópico: listas de traços com x, y e pressão. */
const banco = new Promise((ok) => {
  const p = indexedDB.open('folhas', 1);
  p.onupgradeneeded = () => p.result.createObjectStore('f');
  p.onsuccess = () => ok(p.result); p.onerror = () => ok(null);
});
const folhas = async (modo, f) => { const b = await banco; if (!b) return null; return new Promise((ok) => { const t = b.transaction('f', modo), r = f(t.objectStore('f')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => ok(null); }); };
const folhaLe = (k) => folhas('readonly', (s) => s.get(k)), folhaGrava = (k, v) => folhas('readwrite', (s) => (v.length ? s.put(v, k) : s.delete(k)));

/* ---------- peças de tela ---------- */
const IC = {
  inicio: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', ciclo: 'M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4', numeros: 'M5 20V11M12 20V4M19 20v-6',
  revisoes: 'M5 4h11l3 3v13H5zM9 12l2.5 2.5L15.5 10', ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 4.5v5M11 14.5v5', seta: 'M9 6l6 6-6 6', volta: 'M15 6l-6 6 6 6', foto: 'M4 8h4l2-3h4l2 3h4v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', revisao: 'M5 4h11l3 3v13H5zM9 12l2.5 2.5L15.5 10', ok: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18', lixo: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', baixa: 'M12 4v11M8 11l4 4 4-4M5 20h14', sobe: 'M12 15V4M8 8l4-4 4 4M5 20h14', dia: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', mais: 'M12 5v14M5 12h14',
};
const ic = (k, s = 20) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[k]}"/></svg>`;
const dot = (c) => `<span class="d" style="--p:${c == null ? 'var(--mudo)' : `var(--c${+c})`}"></span>`;
const SETA = `<span class="mu">${ic('seta', 18)}</span>`;
const tit = (t, r = '') => `<div class="x tit"><h2 class="sec">${t}</h2><span class="m mu">${r}</span></div>`;
const cab = (o, t, r = '') => `<header class="x"><div><p class="m mu">${o}</p><h1>${t}</h1></div>${r}</header>`;
const voltar = (t) => `<button class="voltar" data-a="voltar">${ic('volta', 18)}${t}</button>`;
const passo = (t, k, v, s = '') => `<div class="r" style="min-height:64px"><span class="g">${t}${s}</span><button class="q" data-seg data-a="muda" data-k="${k}" data-d="-1" aria-label="Menos ${t.toLowerCase()}">−</button><span class="v" id="v-${k}">${v}</span><button class="q" data-seg data-a="muda" data-k="${k}" data-d="1" aria-label="Mais ${t.toLowerCase()}">+</button></div>`;
const linhaDia = () => `<div class="r" style="min-height:64px"><span class="g">Dia</span><button class="q" data-a="dia" data-d="-1" aria-label="Dia anterior">−</button><span class="v" style="width:104px;font-size:15px">${R.dia === hojeN() ? 'Hoje' : R.dia === hojeN() - 1 ? 'Ontem' : data(R.dia, { weekday: 'short' }).replace('.', '') + ' ' + curta(R.dia)}</span><button class="q" data-a="dia" data-d="1" aria-label="Dia seguinte" ${R.dia >= hojeN() ? 'disabled style="opacity:.4"' : ''}>+</button></div>`;
const cor = (id) => (id === 'rev' ? null : materia(E, id)?.cor);
const nome = (id) => (id === 'rev' ? 'Revisão' : materia(E, id)?.nome || id);

const NAV = [['inicio', 'Início'], ['ciclo', 'Ciclo'], ['revisoes', 'Revisões'], ['numeros', 'Números']];
const menu = (a) => `<nav aria-label="Principal"><span>Estudos</span>${NAV.map(([k, t]) => `<button data-a="ir" data-t="${k}"${k === a ? ' aria-current="page"' : ''}>${ic(k)}${t}</button>`).join('')}<button class="fim" data-a="ajustes">${ic('ajustes')}Ajustes</button></nav>`;

/* ---------- estado da tela ---------- */
let T = 'inicio', sel = 0, roda = null, matSel = null, R = null, P = null, folhaAberta = null, relogio = 0;
/* Números: a aba aberta e o dia que ela mostra; null é hoje. */
let aba = 'prova', ref = null;
/* Revisões: a que está aberta ao lado. */
let qualRev = null;
const rolagem = {};

function mostra(t = T) {
  const troca = t !== T, m0 = document.querySelector('main');
  if (m0) rolagem[T] = m0.scrollTop;
  T = t;
  soltaFolha();
  $('app').innerHTML = TELAS[T]();
  const m = document.querySelector('main');
  if (troca) m.classList.add('entra'); else m.scrollTop = rolagem[T] || 0;
  if (T === 'sessao') abreFolha();
  bate();
}

/* ---------- início ---------- */
/** Quantas sessões do ciclo ainda faltam hoje. */
const faltam = () => Math.max(0, E.porDia - periodo(E, hojeN(), hojeN()).sessoes);
/** As sessões que faltam no dia (ou as próximas, com o dia já cumprido), com as revisões vencidas no fim. */
function doDia() {
  const l = sessoes(E).filter((s) => !s.feita).slice(0, faltam() || E.porDia), v = grupos(E, hojeN()).filter((g) => g.d === hojeN());
  return [...l, ...(v.length ? [{ rev: v }] : [])];
}
const passos = (s) => (s.agora.redacao ? [{ t: s.agora.t }, { t: 'Conferir pelos critérios da banca' }]
    : [...(s.agora.aula ? [{ t: s.agora.t, b: 'pdf' }] : []), { t: '15 questões do tópico', b: 'gran' }, ...(s.agora.aula ? [{ t: 'Vídeo só no que travou', b: 'gran' }] : [])]);

function previa(s) {
  if (!s) return `<section class="c col enche"><h2>Nada na volta</h2><p class="s">Aumente as sessões de alguma matéria no Ciclo.</p></section>`;
  const M = s.m, semQ = M && !E.registros.some((r) => r.m === M.id && r.q), vistas = M ? M.fila.filter((a) => a.ok).length : 0;
  const l = s.rev ? [['Agora', esc(s.rev[0].t) + '.'], ['10', 'Questões, e reler a regra de cada erro.'], ['Fim', 'A próxima data sai do seu acerto.']]
    : [s.agora.redacao ? ['S Pen', s.agora.t.replace(', com a S Pen', '') + ', na folha da sessão.'] : s.agora.aula ? [M.id === 'leg' ? 'Lei' : 'PDF', 'Ler ' + esc(s.agora.t) + '.'] : ['Rever', 'O que ficou marcado nas suas folhas.'],
      ...(s.agora.redacao ? [] : [['15', 'Questões do tópico.' + (semQ && vistas ? ` Você fez ${pl(vistas, 'aula', 'aulas')} e ainda nenhuma questão.` : '')]]), ['Depois', 'Na próxima vez, ' + esc(s.depois.t) + '.']];
  const chave = s.rev ? '' : s.id + '|' + s.agora.top;
  return `<section class="c col enche" aria-label="Prévia da sessão"><div><p class="m mu">${s.rev ? 'Fora do ciclo, na última sessão' : `Sessão ${s.i + 1} da volta${s.i === E.ciclo.feitas ? ', a próxima' : ''}`}</p><h2 style="margin-top:6px;display:flex;align-items:center;gap:10px">${dot(s.rev ? null : M.cor)}${s.rev ? 'Revisões de hoje' : esc(M.nome)}</h2><p class="s" style="margin-top:2px">${s.rev ? pl(s.rev.length, 'revisão', 'revisões') : esc(s.agora.t)}</p></div>
<ol class="passos enche">${l.map(([a, b]) => `<li><span class="m mu">${a}</span><span>${b}</span></li>`).join('')}</ol>
<div class="bts"><button class="b p g" data-a="comecar">Começar</button>${s.rev ? '<button class="b" data-a="ir" data-t="revisoes">Ver todas</button>' : s.agora.aula ? `<button class="b" data-a="pdf" data-k="${esc(chave)}">Abrir PDF</button>` : ''}</div></section>`;
}

/* ---------- números: dia, semana e mês ---------- */
const abas = () => `<div class="seg abas" role="group" aria-label="Período">${[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['prova', 'Prova']].map(([k, t]) => `<button data-a="ver" data-t="${k}" aria-pressed="${k === aba}">${t}</button>`).join('')}</div>`;
const topo = (o, t, ant, dep, nome) => `<header class="x topo"><div class="x"><div style="display:flex;gap:4px"><button class="q" data-a="ver" data-t="${aba}" data-d="${ant}" aria-label="${nome} anterior">${ic('volta', 18)}</button><button class="q" data-a="ver" data-t="${aba}" data-d="${dep}" aria-label="${nome} seguinte" ${dep > hojeN() ? 'disabled' : ''}>${ic('seta', 18)}</button></div><div><p class="m mu">${o}</p><h1>${t}</h1></div></div>${abas()}</header>`;
const kq = (v, t) => `<div><b class="kq">${v}</b><p class="s">${t}</p></div>`;
const acerto = (p) => kq(p.q ? Math.round(p.a / p.q * 100) + '%' : '–', p.q ? `de acerto, a meta é ${E.meta}%` : 'sem questões');
const barra = (p, c = 'var(--jade)', alta = '') => `<span class="t ${alta}"><i style="width:${Math.min(100, p * 100)}%;background:${c}"></i></span>`;
const corDe = (id) => (cor(id) == null ? 'var(--mudo)' : `var(--c${+cor(id)})`);
const certas = (p) => (p.q ? `${p.a} de ${pl(p.q, 'questão', 'questões')} ${p.a === 1 ? 'certa' : 'certas'}` : '');
const VISTAS = {
  dia(h) {
    const p = periodo(E, h, h), g = progresso(E, h), md = periodo(E, 0, hojeN()).media, dif = p.min - md, L = E.registros.filter((r) => r.data === iso(h)), M = porMateria(E, h, h);
    return `<main>${topo(data(h, { weekday: 'long' }).replace('-feira', '').replace(/^./, (x) => x.toUpperCase()) + ' · ' + (!p.min ? 'sem tempo registrado' : Math.abs(dif) < 5 ? 'na sua média' : `${hm(Math.abs(dif))} ${dif > 0 ? 'acima' : 'abaixo'} da sua média`), longa(h), h - 1, h + 1, 'Dia')}
<div class="cols" style="--cols:minmax(0,1fr) minmax(0,1fr)"><div class="col"><section class="c" style="padding:24px"><div class="x"><p class="s">Tempo de foco</p><span class="m j">${p.min >= g.meta ? 'meta batida' : ''}</span></div><div style="white-space:nowrap;margin-bottom:14px"><span class="n g2">${hm(p.min)}</span><span class="de">de ${hm(g.meta)}</span></div>${barra(p.min / g.meta, undefined, 'alta')}<div class="kqs">${kq(p.aulas, p.aulas === 1 ? 'aula' : 'aulas')}${kq(p.q, p.q === 1 ? 'questão' : 'questões')}${acerto(p)}</div></section>
${M.length ? `<section>${tit('Por matéria')}<div class="c l">${M.map((x) => `<div class="r" style="min-height:72px">${dot(cor(x.id))}<span class="g"><b>${esc(nome(x.id))}</b><br><span class="s">${[x.aulas ? pl(x.aulas, 'aula', 'aulas') : '', certas(x)].filter(Boolean).join(', ') || 'sem questões'}</span></span><span class="m">${x.min ? hm(x.min) : x.q ? Math.round(x.a / x.q * 100) + '%' : ''}</span></div>`).join('')}</div></section>` : ''}
<button class="b xl fim" data-a="registrarEm" data-d="${h}">Registrar estudo neste dia</button></div>
<section class="col" style="gap:0">${tit('O que você fez', L.length ? pl(L.length, 'registro', 'registros') : '')}<div class="c l">${L.map((r) => { const t = r.nota || r.top || (r.q ? pl(r.q, 'questão', 'questões') : 'Estudo'); return `<button class="r" data-a="historico" style="min-height:68px">${dot(cor(r.m))}<span class="g" style="padding:10px 0"><b>${esc(t.length > 90 ? t.slice(0, 90).trim() + '…' : t)}</b><br><span class="s">${esc(nome(r.m))}${r.q ? ', ' + certas(r) : ''}</span></span><span class="m" style="white-space:nowrap">${r.min ? hm(r.min) : r.q ? Math.round(r.a / r.q * 100) + '%' : ''}</span></button>`; }).join('') || '<p class="vazio">Nenhum registro neste dia.</p>'}</div></section></div></main>`;
  },
  semana(ref) {
    const s = segunda(ref), f = s + 6, p = periodo(E, s, f), g = progresso(E, ref), ant = periodo(E, s - 7, s - 1), M = porMateria(E, s, f), dias = [0, 1, 2, 3, 4, 5, 6].map((k) => { const d = s + k; return { d, min: periodo(E, d, d).min, m: porMateria(E, d, d).filter((x) => x.min) }; });
    const esc1 = Math.max(g.meta * 1.6, ...dias.map((x) => x.min)), mesmo = iso(s).slice(0, 7) === iso(f).slice(0, 7), maior = Math.max(1, ...M.map((x) => x.min));
    return `<main>${topo('Semana · ' + (p.dias ? pl(p.dias, 'dia', 'dias') + ' com estudo' : 'sem tempo registrado'), mesmo ? +iso(s).slice(8) + ' a ' + longa(f) : curta(s) + ' a ' + curta(f), s - 7, s + 7, 'Semana')}
<div class="cols" style="--cols:minmax(0,1.25fr) minmax(0,1fr)"><section class="c col" style="padding:24px;gap:0"><div class="x"><p class="s">Tempo de foco</p><span class="m mu">na anterior, ${hm(ant.min)}</span></div><div style="white-space:nowrap;margin-bottom:14px"><span class="n g2">${hm(p.min)}</span><span class="de">de ${hm(g.metaSemana)}</span></div>${barra(p.min / g.metaSemana, undefined, 'alta')}
<div class="graf"><div class="area"><p class="s" style="bottom:${g.meta / esc1 * 100}%">meta ${hm(g.meta)}</p></div>${dias.map((x) => `<button data-a="ver" data-t="dia" data-d="${x.d}" ${x.d > hojeN() ? 'disabled' : ''} aria-label="${data(x.d, { weekday: 'long' })}, ${x.min ? hm(x.min) : 'sem estudo'}"><span class="area"><span class="pilha" style="height:${x.min / esc1 * 100}%">${x.min ? `<span class="m">${cabe(x.min)}</span>` : ''}${x.m.map((y) => `<i style="flex:${y.min};background:${corDe(y.id)}"></i>`).join('') || '<i class="nada"></i>'}</span></span><span class="s">${data(x.d, { weekday: 'short' }).replace('.', '')}</span><span class="m mu">${+iso(x.d).slice(8)}</span></button>`).join('')}</div></section>
<div class="col"><section class="c kqs solto">${kq(hm(p.media), 'por dia de estudo')}${kq(p.q, p.q === 1 ? 'questão' : 'questões')}${acerto(p)}</section>
<section class="col enche" style="gap:0">${tit('Por matéria', 'tempo')}<div class="c l enche col" style="gap:0">${M.map((x) => `<div class="r" style="flex:1;min-height:60px;max-height:96px">${dot(cor(x.id))}<span class="g" style="display:flex;flex-direction:column;gap:8px"><span class="x"><span>${esc(nome(x.id))} <span class="s mu" style="margin-left:4px;display:inline-block">${x.id === 'rev' && !x.q ? '' : x.q ? pl(x.q, 'questão', 'questões') : 'sem questões'}</span></span><span class="m" style="white-space:nowrap">${x.min ? hm(x.min) : '–'}</span></span>${barra(x.min / maior, corDe(x.id))}</span></div>`).join('') || '<p class="vazio">Nenhum registro nesta semana.</p>'}</div></section></div></div></main>`;
  },
  mes(ref) {
    const h = hojeN(), a = primeiro(ref), prox = primeiro(a + 31), f = prox - 1, p = periodo(E, a, f), g = progresso(E, ref), dias = Array.from({ length: prox - a }, (_, k) => ({ d: a + k, min: periodo(E, a + k, a + k).min })), melhor = dias.reduce((x, y) => (y.min > x.min ? y : x)), bateu = dias.filter((x) => x.min >= g.meta).length;
    const comeco = E.registros.length ? Math.min(...E.registros.map((r) => dn(r.data))) : h, sem = []; for (let s = segunda(a); s <= Math.min(f, h); s += 7) if (s + 6 >= comeco || s === segunda(h)) sem.push(s);
    const leg = (c, t) => `<span><i style="background:${c}"></i>${t}</span>`;
    return `<main>${topo('Mês · ' + (p.dias ? pl(p.dias, 'dia', 'dias') + ' com estudo' : 'sem tempo registrado'), data(a, { month: 'long', year: 'numeric' }).replace(/^./, (x) => x.toUpperCase()), primeiro(a - 1), prox, 'Mês')}
<div class="cols" style="--cols:minmax(0,1.35fr) minmax(0,1fr)"><section class="c col" style="gap:10px"><div class="cal nomes">${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((x) => `<span class="s">${x}</span>`).join('')}</div><div class="cal enche">${'<span></span>'.repeat(a - segunda(a))}${dias.map((x) => `<button data-a="ver" data-t="dia" data-d="${x.d}" class="${x.d > h ? 'futuro' : x.min >= g.meta ? 'bateu' : x.min ? 'fez' : ''}${x.d === h ? ' agora' : ''}" ${x.d > h ? 'disabled' : ''} aria-label="${longa(x.d)}, ${x.min ? hm(x.min) : 'sem estudo'}"><span class="m">${+iso(x.d).slice(8)}</span><b>${x.min ? cabe(x.min) : ''}</b></button>`).join('')}</div><div class="s leg">${leg('var(--jade)', 'meta batida' + (bateu ? ', ' + pl(bateu, 'dia', 'dias') : ''))}${leg('var(--jadebg)', 'estudou')}${leg('var(--alto)', 'sem estudo')}</div></section>
<div class="col"><section class="c" style="padding:24px"><p class="s">Tempo de foco no mês</p><span class="n g2">${hm(p.min)}</span><div class="kqs">${kq(melhor.min ? curta(melhor.d) : '–', melhor.min ? 'melhor dia, ' + hm(melhor.min) : 'melhor dia')}${kq(p.dias ? hm(p.media) : '–', 'por dia de estudo')}${kq(p.q, p.q === 1 ? 'questão' : 'questões')}${acerto(p)}</div></section>
<section class="col enche" style="gap:0">${tit('Semana a semana')}<div class="c l enche col" style="gap:0">${sem.map((s) => { const x = periodo(E, s, s + 6).min; return `<button class="r" data-a="ver" data-t="semana" data-d="${s + 6}" style="flex:1;min-height:60px;max-height:96px"><span class="g" style="display:flex;flex-direction:column;gap:8px"><span class="x"><span>${+iso(s).slice(8)} a ${+iso(s + 6).slice(8)}${s === segunda(h) ? ', a atual' : ''}</span><span class="m">${hm(x)} <span class="mu">/ ${hm(g.metaSemana)}</span></span></span>${barra(x / g.metaSemana)}</span>${SETA}</button>`; }).join('')}</div></section></div></div></main>`;
  },
};

/* ---------- revisões: peças ---------- */
const quando = (d) => { const h = hojeN(); return d <= h ? 'hoje' : d === h + 1 ? 'amanhã' : data(d, { weekday: 'short' }).replace('.', '') + ' ' + curta(d); };
const maiuscula = (t) => t.replace(/^./, (x) => x.toUpperCase());
const porExtenso = (d) => maiuscula(data(d, { weekday: 'long', day: 'numeric', month: 'long' }));
const emDias = (d) => { const n = d - hojeN(); return n <= 0 ? 'Hoje' : n === 1 ? 'Amanhã' : `Em ${n} dias`; };
const detalheRev = (g) => `<div><p class="s" style="display:flex;align-items:center;gap:8px">${dot(cor(g.m))}${esc(nome(g.m))}</p><h2 style="margin-top:6px">${esc(g.t)}</h2></div><div><p class="s">Próxima revisão</p><span class="n" style="white-space:nowrap">${emDias(g.d)}</span><p style="color:var(--soft)">${porExtenso(g.d)}</p></div>
<ol><li class="lt ok"><i></i><span class="g">${g.ids[0].split('|')[1] === g.top ? 'Assunto estudado' : g.ids.length > 1 ? 'Aulas estudadas' : 'Aula estudada'}</span><span class="m mu">${g.est ? curta(dn(g.est)) : ''}</span></li>${caminho(g).map((x, i) => `<li class="lt${x.feita ? ' ok' : x.agora ? ' agora' : ''}"><i></i><span class="g">${i + 1}ª revisão <span class="s mu" style="margin-left:4px;display:inline-block">${x.p} dias depois</span></span><span class="m${x.agora ? '' : ' mu'}">${x.feita ? 'feita' : x.agora ? quando(x.d) : curta(x.d)}</span></li>`).join('')}</ol>
<div class="bts"><button class="b p g xl" data-a="revisar" data-id="${esc(g.id)}">Revisar agora</button><button class="b xl" data-a="revisei" data-id="${esc(g.id)}">Já revisei</button></div>`;
const acertoR = () => (R.q ? Math.round(R.a / R.q * 100) : null);
/** Para quando vai cada revisão marcada, com o acerto que está na tela. */
function depoisDeRevisar() {
  const pc = acertoR(), rs = R.revs.map((id) => E.revisoes.find((r) => r.id === id)).filter(Boolean).map((r) => { const c = { ...r }; revisou(c, R.dia, pc, E.meta); return c; });
  if (!rs.length) return '';
  const ruim = pc != null && pc < E.meta, d = [...new Set(rs.map((r) => r.prox))], frase = ruim ? 'Ficou abaixo da meta, então esta revisão se repete em 3 dias.' : pc == null ? 'Sem questões, vale o próximo intervalo.' : 'Você chegou à meta, então vale o próximo intervalo.';
  if (d.length > 1) return tit('Próximas revisões') + `<div class="c l">${rs.map((r) => `<div class="r"><span class="g">${esc(r.assunto)}</span><span class="m">${r.prox ? quando(dn(r.prox)) : 'completa'}</span></div>`).join('')}</div>`;
  return `<div class="c" style="padding:24px"><p class="s">Próxima revisão</p>${d[0] ? `<span class="n">${emDias(dn(d[0]))}</span><p style="color:var(--soft)">${porExtenso(dn(d[0]))}</p><p style="margin-top:16px">${frase}</p>` : '<span class="n">Completa</span><p style="margin-top:16px">Você fez as cinco revisões.</p>'}</div>`;
}

const TELAS = {
  inicio() {
    const h = hojeN(), l = doDia(), c = E.ciclo, dias = E.prova.data ? dn(E.prova.data) - h : null, pts = pontos(E), g = progresso(E, h), t = g.hoje, f = faltam(), rev = l.some((x) => x.rev), prox = grupos(E, h)[0];
    sel = Math.min(sel, Math.max(0, l.length - 1));
    const s = E.sessao;
    return menu('inicio') + `<main>${cab(data(h, { weekday: 'long' }).replace('-feira', '').replace(/^./, (x) => x.toUpperCase()) + (dias == null || dias < 0 ? ' · volta ' + c.volta + ' do ciclo' : ' · ' + (dias ? pl(dias, 'dia', 'dias') + ' até o ' : 'é hoje o ') + esc(E.prova.nome)), longa(h), '<button class="b" data-a="registrar">Registrar estudo</button>')}
<div class="cols" style="--cols:minmax(0,1.12fr) minmax(0,1fr)"><div class="col">
${s ? `<button class="c r" data-a="retomar" style="min-height:72px">${dot(cor(s.m))}<span class="g"><b>Sessão aberta: ${esc(s.t)}</b><br><span class="s" id="mini"></span></span>${SETA}</button>` : ''}
<button class="c hj" data-a="ver" data-t="dia" aria-label="Hoje, ${hm(t.min)} de ${hm(g.meta)}. Ver o dia"><span class="x" style="align-items:flex-end"><span><span class="s" style="display:block">Hoje</span><span style="white-space:nowrap"><span class="n">${hm(t.min)}</span><span class="de">de ${hm(g.meta)}</span></span></span><span class="sete">${g.dias.map((x) => `<span${x.d === h ? ' class="on"' : ''}><i><i style="height:${Math.min(100, x.min / g.meta * 100)}%"></i></i>${x.d === h ? 'hoje' : data(x.d, { weekday: 'short' }).replace('.', '')}</span>`).join('')}</span></span><span class="t alta" style="margin-top:14px"><i class="v1" style="width:${Math.min(100, t.min / g.meta * 100)}%"></i></span><span class="x s" style="margin-top:12px"><span>${t.sessoes} de ${pl(E.porDia, 'sessão', 'sessões')}</span><span>${pl(t.aulas, 'aula', 'aulas')}</span><span>${t.q ? pl(t.q, 'questão', 'questões') + ', ' + Math.round(t.a / t.q * 100) + '% de acerto' : 'sem questões'}</span></span></button>
<section>${tit(f ? 'Faltam hoje' : 'Meta de hoje feita. Próximas sessões', f ? pl(f, 'sessão', 'sessões') + (rev ? ' e a revisão' : '') : '')}<div class="c l">${l.map((x, i) => `<button class="r${i === sel ? ' sel' : ''}" style="min-height:68px" data-a="sel" data-i="${i}" aria-pressed="${i === sel}">${dot(x.rev ? null : x.m.cor)}<span class="g"><b>${x.rev ? 'Revisões de hoje' : esc(x.m.nome)}</b><br><span class="s">${esc(x.rev ? x.rev.map((r) => r.t).slice(0, 2).join('; ') + (x.rev.length > 2 ? ` e mais ${x.rev.length - 2}` : '') : x.agora.t)}</span></span><span class="m mu">${i + 1}</span></button>`).join('')}${!rev && prox ? `<button class="r" style="min-height:68px" data-a="ir" data-t="revisoes"><span class="mu" style="margin-left:-4px;margin-right:-4px">${ic('revisao', 16)}</span><span class="g"><b>Próxima revisão</b><br><span class="s">${esc(prox.t)}</span></span><span class="m" style="white-space:nowrap">${quando(prox.d)}</span></button>` : ''}</div></section>
<div class="c l fim"><button class="r linha" data-a="ir" data-t="ciclo"><span class="x"><span>Volta ${c.volta} do ciclo</span><span class="m">${c.feitas} <span class="mu">/ ${c.ordem.length}</span></span></span><span class="volta">${c.ordem.map((_, i) => `<i${i < c.feitas ? ' class="on"' : ''}></i>`).join('')}</span></button>
<button class="r linha" data-a="ver" data-t="semana"><span class="x"><span>Esta semana</span><span class="m">${hm(g.semana.min)} <span class="mu">/ ${hm(g.metaSemana)}</span></span></span><span class="t alta"><i class="v1" style="width:${Math.min(100, g.semana.min / g.metaSemana * 100)}%"></i></span></button>
<button class="r" data-a="ver" data-t="mes"><span class="g">${data(h, { month: 'long' }).replace(/^./, (x) => x.toUpperCase())} <span class="s mu" style="margin-left:4px;display:inline-block">${g.mes.dias ? `${pl(g.mes.dias, 'dia', 'dias')}, média de ${hm(g.mes.media)}` : 'nenhum estudo ainda'}</span></span><span class="m">${hm(g.mes.min)}</span></button></div>
</div><div class="col">${previa(l[sel])}
<section>${tit('Pontos a ganhar', num(soma(pts, (p) => p.g)) + ' / ' + num(soma(pts, (p) => p.m.peso)))}<button class="c col" data-a="ir" data-t="numeros" style="width:100%;gap:18px;align-items:stretch">${pts.slice(0, 3).map((p, i) => `<span style="display:flex;flex-direction:column;gap:8px"><span class="x"><span style="display:flex;align-items:center;gap:10px">${dot(p.m.cor)}${esc(p.m.nome)}</span><span class="m">${p.g} <span class="mu">/ ${p.m.peso}</span></span></span><span class="t"><i${i ? '' : ' class="v1"'} style="width:${p.falta / p.m.peso * 100}%"></i></span></span>`).join('')}</button></section></div></div></main>`;
  },

  /* ---------- ciclo ---------- */
  ciclo() {
    const L = sessoes(E), c = E.ciclo, n = L.length;
    if (roda == null || roda >= n || L[roda]?.feita) roda = c.feitas;
    const s = L[roda], lado = Math.min(16.5, 220 / Math.max(1, n)), dias = E.prova.data ? dn(E.prova.data) - hojeN() : 0;
    return menu('ciclo') + `<main>${cab(dias > 0 && n ? `Cerca de ${num(Math.round(dias * E.porDia * 6 / 7 / n))} voltas até ${curta(dn(E.prova.data))}, com ${E.porDia} sessões por dia` : 'Cada matéria continua de onde parou', 'Ciclo de estudos')}
<div class="cols" style="--cols:minmax(0,1.3fr) minmax(0,1fr)"><section class="c col" aria-label="Volta do ciclo" style="align-items:center"><div class="roda"><div class="aro"></div><div class="meio"><span class="s">Volta ${c.volta}</span><span style="white-space:nowrap"><span class="n">${c.feitas}</span><span class="de">de ${n}</span></span><span class="s">sessões de 1 h</span></div>
${L.map((x, i) => { const a = i / n * 2 * Math.PI - Math.PI / 2; return `<button data-a="roda" data-i="${i}" ${x.feita ? 'disabled' : ''} aria-pressed="${i === roda}" aria-label="Sessão ${i + 1}, ${esc(x.m.nome)}${x.feita ? ', feita' : ''}" class="${x.feita ? 'feito' : i < c.feitas + E.porDia ? 'hoje' : ''}" style="left:${50 + 38.5 * Math.cos(a)}%;top:${50 + 38.5 * Math.sin(a)}%;width:${lado}%;font-size:clamp(10px,${(lado * .15).toFixed(2)}cqw,14px)">${dot(x.m.cor)}${esc(x.m.curto)}</button>`; }).join('')}</div><p class="s">Se um dia falhar, o ciclo espera. Nenhuma aula é pulada.</p></section>
<div class="col">${s ? `<section class="c col enche" aria-label="Prévia da sessão" style="justify-content:space-between"><div><p class="m mu">Sessão ${s.i + 1} da volta${s.i === c.feitas ? ', a próxima' : ''}</p><h2 style="margin-top:6px;font-size:20px;display:flex;align-items:center;gap:10px">${dot(s.m.cor)}${esc(s.m.nome)}</h2><p style="margin-top:8px">${esc(s.agora.t)}</p><p class="s" style="margin-top:2px">Depois vem ${esc(s.depois.t)}.</p></div><div class="bts"><button class="b p g" data-a="comecarRoda">Começar</button>${s.i < n - 1 ? '<button class="b" data-a="trocar">Trocar com a próxima</button>' : ''}</div></section>` : ''}
<section>${tit('Sessões por volta', 'peso em 2021')}<div class="c l">${E.materias.map((m) => `<div class="r" style="min-height:54px;gap:10px;padding:0 12px 0 0"><button class="r" data-a="fila" data-id="${m.id}" style="flex:1;border:0;gap:10px;min-height:54px;padding-right:0" aria-label="Aulas de ${esc(m.nome)}">${dot(m.cor)}<span class="g" style="font-size:14px;line-height:18px">${esc(m.nome)}<br><span class="s mu">${m.peso ? m.peso + ' pontos' : 'metade da nota'}${m.fila.length ? ', ' + pl(pendentes(m).length, 'aula na fila', 'aulas na fila') : ''}</span></span></button><button class="q" data-a="volta" data-id="${m.id}" data-d="-1" aria-label="Menos ${esc(m.nome)}">−</button><b style="width:20px;text-align:center">${m.volta}</b><button class="q" data-a="volta" data-id="${m.id}" data-d="1" aria-label="Mais ${esc(m.nome)}">+</button></div>`).join('')}</div></section></div></div></main>`;
  },

  /* ---------- revisões ---------- */
  revisoes() {
    const h = hojeN(), G = grupos(E, h), n = G.filter((g) => g.d === h).length, s = G.find((g) => g.id === qualRev) || G[0];
    const partes = [['Hoje', (g) => g.d === h], ['Nos próximos 7 dias', (g) => g.d > h && g.d <= h + 7], ['Depois', (g) => g.d > h + 7]];
    return menu('revisoes') + `<main>${cab(n ? `${n} para hoje, 10 questões${n > 1 ? ' cada' : ''}` : G.length ? 'Nada para hoje. A próxima é ' + quando(G[0].d) : 'Nenhuma na fila', 'Revisões')}
${s ? `<div class="cols rv" style="--cols:minmax(0,1.2fr) minmax(0,1fr)"><div class="col"><section class="c dd" aria-label="Revisões por dia">${Array.from({ length: 10 }, (_, k) => { const x = G.filter((g) => g.d === h + k).length; return `<span class="${k ? '' : 'on'}"><b class="${x ? 'tem' : ''}">${x || ''}</b><span class="s">${k ? data(h + k, { weekday: 'short' }).replace('.', '') : 'hoje'}</span><span class="m mu">${+iso(h + k).slice(8)}</span></span>`; }).join('')}</section>
${partes.map(([t, f]) => { const l = G.filter(f); return l.length ? `<section>${tit(t, l.length)}<div class="c l">${l.map((g) => `<button class="r${g === s ? ' sel' : ''}" style="min-height:62px" data-a="selRev" data-id="${esc(g.id)}">${dot(cor(g.m))}<span class="g"><b>${esc(g.t)}</b><br><span class="s">${esc(nome(g.m))}, ${g.n + 1}ª revisão${g.pc == null ? '' : `, último acerto ${g.pc}%`}</span></span><span class="m${g.d === h ? ' j' : ''}" style="white-space:nowrap">${quando(g.d)}</span></button>`).join('')}</div></section>` : ''; }).join('')}</div>
<div class="col lado"><section class="c col" style="padding:24px" aria-label="Próxima revisão">${detalheRev(s)}</section></div></div>` : '<section class="c vazio">Quando você registrar uma aula, a primeira revisão aparece aqui, 3 dias depois.</section>'}</main>`;
  },

  /* ---------- números ---------- */
  numeros() {
    if (VISTAS[aba]) return menu('numeros') + VISTAS[aba](ref ?? hojeN());
    const pts = pontos(E), n = numeros(E), max = Math.max(...pts.map((p) => p.m.peso)), f = E.cartoes;
    if (!pts.some((p) => p.m.id === matSel)) matSel = pts[0].m.id;
    const p = pts.find((x) => x.m.id === matSel), [frase, bt] = conselho(p, max);
    const kp = (v, t) => `<div><b style="font-size:26px;line-height:32px;letter-spacing:-.4px;white-space:nowrap">${v}</b><p class="s">${t}</p></div>`;
    return menu('numeros') + `<main>${cab('Peso da prova de 2021 e o seu acerto', 'Pontos a ganhar', abas())}
<div class="cols" style="--cols:minmax(0,1.25fr) minmax(0,1fr)"><section class="c l" aria-label="Matérias" style="display:flex;flex-direction:column">${pts.map((x) => { const on = x === p; return `<button class="r${on ? ' sel' : ''}" data-a="mat" data-id="${x.m.id}" aria-pressed="${on}" style="flex:1;min-height:68px;padding:0 20px">${dot(x.m.cor)}<span class="g" style="display:flex;flex-direction:column;gap:10px"><span class="x"><b>${esc(x.m.nome)}</b><span class="m">${x.g} <span class="mu">/ ${x.m.peso}</span></span></span><span class="t" style="width:${x.m.peso / max * 100}%"><i${on ? ' class="v1"' : ''} style="width:${x.falta / x.m.peso * 100}%"></i></span></span></button>`; }).join('')}</section>
<section class="c col" style="justify-content:space-between;padding:24px"><div><p class="s" style="display:flex;align-items:center;gap:8px">${dot(p.m.cor)}${esc(p.m.nome)}</p><div style="margin-top:8px"><span class="n gg">${p.g}</span><span class="de">de ${p.m.peso} pontos</span></div></div><p style="font-size:17px;line-height:25px">${frase}</p><button class="b p xl" data-a="conselho" data-k="${bt[1]}" data-id="${p.m.id}">${bt[0]}</button></section></div>
<div class="cols" style="--cols:minmax(0,1.6fr) minmax(0,1fr);flex:none"><section>${tit('Estudo', 'toque para ver os registros')}<button class="c quatro" data-a="historico" style="width:100%;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px">${kp(n.q ? Math.round(n.a / n.q * 100) + '%' : '–', 'de acerto em ' + pl(n.q, 'questão', 'questões'))}${kp(num(n.min / 60, 1) + ' h', 'em ' + pl(n.dias, 'dia', 'dias') + ' de estudo')}${kp(n.aulas + ' / ' + n.total, 'aulas feitas')}${kp(n.disc, 'discursivas')}</button></section>
<section>${tit('App Flashcards', f ? curta(dn(f.data)) : '')}<div class="c" style="display:grid;grid-template-columns:repeat(${f ? 3 : 1},minmax(0,1fr));gap:16px;min-height:92px">${f ? kp(Math.round((1 - f.erros / Math.max(1, f.respostas)) * 100) + '%', 'de acerto') + kp(f.respostas, 'respostas') + kp(f.vistos, 'cartões vistos') : '<p class="s">As estatísticas aparecem aqui quando o app Flashcards passar a enviá-las.</p>'}</div></section></div></main>`;
  },

  /* ---------- sessão com Pomodoro ---------- */
  sessao() {
    const s = E.sessao, M = MODOS[s.modo];
    return `<main class="larga"><div class="cols" style="--cols:392px minmax(0,1fr)"><section class="col" aria-label="Pomodoro" style="gap:16px"><div>${voltar('Início')}<h1>${esc(s.t)}</h1><p class="s" style="display:flex;align-items:center;gap:8px;margin-top:4px">${dot(cor(s.m))}${s.m === 'rev' ? 'Fora do ciclo' : esc(nome(s.m))}${s.ciclo ? ', sessão ' + (E.ciclo.feitas + 1) + ' da volta' : ''}</p></div>
<div class="c col enche" style="justify-content:space-between;padding:24px"><div class="seg" role="group" aria-label="Duração do Pomodoro">${MODOS.map((m, i) => `<button data-a="modo" data-i="${i}" aria-pressed="${i === s.modo}">${m.t}</button>`).join('')}</div>
<div><div class="x"><b id="fase"></b><span style="display:flex;gap:4px" id="blocos">${Array.from({ length: M.n }, () => '<i style="width:32px;height:8px;border-radius:4px"></i>').join('')}</span></div><div class="tempo" role="timer" id="tempo"></div><span class="t"><i class="v1" id="feito"></i></span><p class="s" style="margin-top:12px" id="depois"></p></div>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px"><button class="b p xl" data-a="ligar" id="ligar" style="grid-column:1/-1;font-size:17px"></button><button class="b" data-a="pular" id="pular" style="padding:0"></button><button class="b" data-a="terminar">Terminar</button></div></div></section>
<div class="col" style="padding-top:8px"><section>${tit('Nesta sessão')}<div class="c l">${s.passos.map((p, i) => `<div class="r" style="padding:0 8px 0 0"><button class="r" data-a="passo" data-i="${i}" aria-pressed="${!!p.ok}" style="flex:1;border:0"><span class="ck${p.ok ? ' on' : ''}">${ic('ok', 14)}</span><span class="g">${esc(p.t)}</span></button>${p.b === 'pdf' ? `<button class="b" style="min-height:44px" data-a="pdf" data-k="${esc(s.m + '|' + s.top)}">Abrir PDF ao lado</button><button class="icb" id="trocaPdf" data-a="trocarPdf" data-k="${esc(s.m + '|' + s.top)}" aria-label="Trocar o PDF"${nat?.temPdf(s.m + '|' + s.top) ? '' : ' hidden'}>${ic('ciclo', 18)}</button>` : p.b === 'gran' ? '<button class="b" style="min-height:44px" data-a="gran">Abrir Gran</button>' : ''}</div>`).join('')}</div></section>
<section class="col enche" style="gap:0">${tit(s.redacao ? 'Folha' : 'Pontos difíceis')}<div class="c l pauta"><canvas id="pauta" aria-label="Folha para escrever à mão"></canvas><p class="s" id="dica" hidden>Escreva com a S Pen. Fica guardado em ${esc(s.top)}.</p><div class="bts"><button class="b" data-a="desfazer">Desfazer</button><button class="b" data-a="limpar">Limpar</button></div></div></section></div></div></main>`;
  },

  /* ---------- registrar ---------- */
  registrar() {
    const r = R, rev = r.m === 'rev', M = rev ? null : materia(E, r.m), s = E.sessao;
    if (rev && r.sessao && s.revs) return `<main class="larga meio"><div>${voltar('Sessão')}${cab(`${esc(nome(s.de))}, ${s.n + 1}ª revisão`, esc(s.t))}</div>
<div class="cols" style="--cols:minmax(0,1fr) minmax(0,1fr);gap:24px"><div class="col"><section class="c"><p class="s">Acerto nesta revisão</p><div class="x" style="align-items:flex-end"><span class="n gg" id="pct"></span><span class="m mu" style="padding-bottom:14px">meta ${E.meta}%</span></div><span class="t alta" style="margin-top:8px"><i class="v1" id="pctb"></i></span></section>
<section>${tit('Números da revisão')}<div class="c l">${linhaDia()}${passo('Questões', 'q', r.q)}${passo('Acertos', 'a', r.a)}${passo('Minutos', 'min', r.min)}<button class="r" data-a="escolherPrint"><span class="j">${ic('foto')}</span><span class="g">Ler questões de um print</span>${SETA}</button></div></section></div>
<div class="col"><section id="datas">${datas()}</section><section>${tit('Como o intervalo muda')}<div class="c l"><div class="r"><span class="g">${E.meta}% ou mais</span><span class="s">vai para o próximo intervalo</span></div><div class="r"><span class="g">Menos de ${E.meta}%</span><span class="s">repete em 3 dias</span></div></div></section>
<div class="pe fim"><button class="b xl" data-a="descartar">Descartar</button><button class="b p xl" data-a="salvar">Salvar</button></div></div></div></main>`;
    return `<main class="larga meio"><div>${voltar(r.sessao ? 'Sessão' : 'Início')}${cab(rev ? 'Fora do ciclo' : esc(M.nome), r.sessao ? esc(E.sessao.t) : 'Registrar estudo')}</div>
<div class="cols" style="--cols:minmax(0,1fr) minmax(0,1fr);gap:24px"><div class="col"><section class="c"><p class="s">Acerto neste bloco</p><div class="x" style="align-items:flex-end"><span class="n gg" id="pct"></span><span class="m mu" style="padding-bottom:14px">meta ${E.meta}%</span></div><span class="t alta" style="margin-top:8px"><i class="v1" id="pctb"></i></span></section>
${r.sessao ? '' : `<section>${tit('Matéria')}<div class="chips">${[...E.materias.map((m) => [m.id, m.nome]), ['rev', 'Revisão']].map(([id, t]) => `<button class="chip" data-a="regMat" data-id="${id}" aria-pressed="${r.m === id}">${esc(t)}</button>`).join('')}</div></section>`}
<section id="datas">${datas()}</section></div>
<div class="col"><section>${tit('Números da sessão')}<div class="c l">${linhaDia()}${passo('Minutos', 'min', r.min)}${passo('Questões', 'q', r.q)}${passo('Acertos', 'a', r.a)}<button class="r" data-a="escolherPrint"><span class="j">${ic('foto')}</span><span class="g">Ler questões de um print</span>${SETA}</button></div></section>
${escolhas()}
${r.sessao && E.sessao.ciclo ? `<p class="s fim" style="margin:auto 4px -20px">Ao salvar, o ciclo passa para ${esc(proximaDepois())}.</p>` : ''}<div class="pe fim"><button class="b xl" data-a="descartar">Descartar</button><button class="b p xl" data-a="salvar">Salvar</button></div></div></div></main>`;
  },

  /* ---------- registrar por print ---------- */
  print() {
    const r = R;
    return `<main class="larga meio"><div>${voltar(P.volta ? 'Registrar' : 'Início')}${cab('Leitura feita no próprio tablet', P.lido.q == null && P.lido.a == null ? 'Não achei os números' : 'Confira o que o hub leu')}</div>
<div class="cols" style="--cols:392px minmax(0,1fr);gap:24px"><section>${tit('Print recebido', 'sem internet')}<div class="c" style="background:var(--alto);display:flex;padding:16px"><div class="foto"><img alt="Print recebido" src="${P.img}">${P.lido.marcas.map((m) => `<i style="left:${m.x / P.w * 100 - .8}%;top:${m.y / P.h * 100 - .5}%;width:${m.w / P.w * 100 + 1.6}%;height:${m.h / P.h * 100 + 1}%"></i>`).join('')}</div></div></section>
<div class="col"><section>${tit(P.lido.q == null && P.lido.a == null ? 'Preencha pelos botões' : 'O que foi lido')}<div class="c l">${P.volta ? '' : linhaDia()}${passo('Questões', 'q', r.q)}${passo('Acertos', 'a', r.a)}${passo('Minutos', 'min', r.min)}</div></section>
${P.volta ? '' : `<section>${tit('Matéria')}<div class="chips">${E.materias.filter((m) => m.peso).map((m) => `<button class="chip" data-a="regMat" data-id="${m.id}" aria-pressed="${r.m === m.id}">${esc(m.nome)}</button>`).join('')}</div></section>${escolhas(true)}`}
<p class="s fim" style="margin-inline:4px"><span id="pct"></span> de acerto, e a meta é ${E.meta}%. Nada é salvo antes do seu ok.</p>
<div class="pe"><button class="b xl" data-a="${P.volta ? 'escolherPrint' : 'voltar'}">${P.volta ? 'Outro print' : 'Descartar'}</button><button class="b p xl" data-a="${P.volta ? 'usarPrint' : 'salvar'}">${P.volta ? 'Usar estes números' : 'Salvar no registro'}</button></div></div></div></main>`;
  },
};

function conselho(p, max) {
  const m = p.m, vistas = m.fila.filter((a) => a.ok).length, a = p.rq ? Math.round(p.ra / p.rq * 100) : 0, topo = m.peso === max ? ' É a matéria de maior peso.' : '';
  if (!m.volta) return [(p.rq ? `${a}% de acerto em ${pl(p.rq, 'questão', 'questões')}. ` : '') + 'Ainda está fora do ciclo.' + topo, ['Pôr no ciclo', 'por']];
  if (!p.rq && vistas) return [`Você já fez ${pl(vistas, 'aula', 'aulas')} e nenhuma questão.` + topo, ['Fazer 15 questões', 'questoes']];
  if (!p.rq) return [`Você ainda não começou. No ciclo, entra ${pl(m.volta, 'vez', 'vezes')} por volta.` + topo, ['Ver no ciclo', 'ciclo']];
  return [`${a}% de acerto em ${pl(p.rq, 'questão', 'questões')}, ${a < E.meta ? 'abaixo' : 'dentro'} da meta de ${E.meta}%.` + topo, a < E.meta ? ['Fazer 15 questões', 'questoes'] : ['Continuar de onde parou', 'ciclo']];
}

/* ---------- registrar: peças que mudam com a matéria ---------- */
function novoR(m, extra = {}) { return { m, dia: hojeN(), min: 0, q: 0, a: 0, aulas: [], revs: [], top: '', ...extra }; }
const topicos = (m) => [...new Set([...m.fila.filter((a) => a.ok).map((a) => a.top).reverse(), ...pendentes(m).slice(0, 1).map((a) => a.top), ...E.revisoes.filter((r) => r.m === m.id && !r.top).map((r) => r.assunto)])].slice(0, 6);
function escolhas(soTopico) {
  if (R.m === 'rev') {
    const v = grupos(E, hojeN()).slice(0, 12);
    return v.length ? `<section>${tit('O que você revisou')}<div class="chips">${v.map((g) => `<button class="chip" data-a="rev" data-id="${esc(g.id)}" aria-pressed="${R.revs.includes(g.id)}">${esc(g.t)}</button>`).join('')}</div></section>` : '';
  }
  const m = materia(E, R.m), f = pendentes(m).slice(0, 3);
  if (!soTopico && f.length) return `<section>${tit('Aulas que você terminou')}<div class="chips">${f.map((a) => `<button class="chip" data-a="aula" data-i="${m.fila.indexOf(a)}" aria-pressed="${R.aulas.includes(m.fila.indexOf(a))}">${esc(a.t.replace(/ de \d+$/, ''))}</button>`).join('')}</div></section>`;
  const t = topicos(m);
  return t.length && !m.rodizio ? `<section>${tit('Assunto')}<div class="chips">${t.map((x) => `<button class="chip" data-a="top" data-t="${esc(x)}" aria-pressed="${R.top === x}">${esc(x)}</button>`).join('')}</div></section>` : '';
}
/** Assunto que entra na fila de revisões: a aula marcada, o escolhido ou o da sessão. */
function assunto() {
  if (R.m === 'rev') return '';
  const m = materia(E, R.m);
  if (m.rodizio) return '';
  if (R.aulas.length) return m.fila[R.aulas[R.aulas.length - 1]].top;
  return R.top || (R.sessao && R.q ? E.sessao.top : '');
}
function datas() {
  if (R.m === 'rev') return depoisDeRevisar();
  const top = assunto(), m = materia(E, R.m), ts = R.aulas.map((i) => m.fila[i].t), a = ts.length ? tituloAulas(top, ts) : top;
  if (!a) return '';
  const ja = E.revisoes.find((r) => r.m === R.m && (ts.length ? r.assunto === ts[0] : r.assunto === a || r.top === a) && r.prox), l = ja ? (ja.prox ? [[dn(ja.prox), 'próxima']] : []) : PRAZOS.map((p) => [R.dia + p, p + ' dias']);
  return tit('Próximas revisões de ' + esc(a)) + `<div class="c l">${l.length ? l.map(([d, t]) => `<div class="r"><span class="g">${longa(d)}</span><span class="m mu">${t}</span></div>`).join('') : '<p class="vazio">Revisões completas.</p>'}</div>`;
}
function proximaDepois() { const l = sessoes(E).filter((s) => !s.feita)[1]; return l ? l.m.nome : 'a volta ' + (E.ciclo.volta + 1); }
function pct() {
  if (!R || !$('pct')) return;
  const p = R.q ? Math.round(R.a / R.q * 100) : null;
  $('pct').textContent = p == null ? '–' : p + '%';
  if ($('pctb')) { $('pctb').style.width = (p || 0) + '%'; $('pctb').style.background = R.m === 'rev' && p != null && p < E.meta ? 'var(--err)' : ''; }
}

/* ---------- relógio ---------- */
function bate() {
  const s = E.sessao, t = Date.now();
  if (s && andar(s, t)) { salva(); nat?.telaLigada(s.on); }
  if (T === 'sessao' && s) {
    const f = falta(s, t), seg = Math.ceil(f / 1000), M = MODOS[s.modo], tam = tamanho(s), p = (x) => String(x).padStart(2, '0');
    $('tempo').textContent = p(Math.floor(seg / 60)) + ':' + p(seg % 60);
    $('fase').textContent = s.pausa ? 'Pausa' : 'Foco ' + (s.k + 1) + ' de ' + M.n;
    $('feito').style.width = (1 - f / tam) * 100 + '%';
    $('depois').textContent = s.pausa ? 'Levante e beba água. A pausa não entra nas horas.' : 'Depois, ' + M.pausa + ' min de pausa. O aparelho avisa com som.';
    $('ligar').textContent = s.on ? 'Pausar' : f < tam || s.pausa ? 'Continuar' : 'Começar';
    $('pular').textContent = s.pausa ? 'Pular a pausa' : 'Ir para a pausa';
    [...$('blocos').children].forEach((b, i) => { b.style.background = i < s.k || (i === s.k && (s.on || s.pausa || f < tam)) ? 'var(--jade)' : 'var(--trilha)'; });
  }
  if ($('mini') && s) { const f = Math.ceil(falta(s, t) / 60000); $('mini').textContent = s.on ? (s.pausa ? 'Pausa' : 'Foco') + ', faltam ' + f + ' min' : 'Parada, ' + pl(Math.round(focado(s, t) / 60000), 'minuto contado', 'minutos contados'); }
  clearTimeout(relogio);
  if (s?.on) relogio = setTimeout(bate, 250);
}
function alarma() { const s = E.sessao; nat?.alarmes(JSON.stringify(s ? alarmes(s, Date.now()) : [])); nat?.telaLigada(!!s?.on); }

function iniciar(s) {
  if (E.sessao) { mostra('sessao'); return avisa('Termine a sessão aberta antes de começar outra.'); }
  E.sessao = { foco: 0, passos: [], ...s }; zerar(E.sessao, 0); salva(); mostra('sessao');
}
/** A sessão de uma revisão abre a mesma folha escrita à mão do tópico. */
const revisar = (g) => g && iniciar({ m: 'rev', de: g.m, t: g.t, top: g.top, revs: g.ids, n: g.n, passos: [{ t: '10 questões, banca da prova', b: 'gran' }, { t: 'Reler a regra de cada erro' }] });
function comeca(s) {
  if (!s) return;
  if (E.sessao) return iniciar();
  if (s.rev) return revisar(s.rev[0]);
  if (s.i !== E.ciclo.feitas) { puxar(E, s.i); roda = null; sel = 0; }
  iniciar({ m: s.id, ciclo: true, t: s.agora.t, top: s.agora.top, aula: !!s.agora.aula, redacao: !!s.agora.redacao, passos: passos(s) });
}

/* ---------- folha escrita à mão ---------- */
let F = null;
function abreFolha() {
  const cv = $('pauta'), chave = (E.sessao.de || E.sessao.m) + '|' + E.sessao.top, f = F = { cv, chave, tr: [], caneta: false, mudou: false }, c = cv.getContext('2d');
  const cor = () => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
  const risca = (t, i) => { const W = cv.clientWidth, a = t[i - 1], b = t[i]; c.lineWidth = 1 + 2.4 * b[2]; c.beginPath(); c.moveTo(a[0] * W, a[1] * W); c.lineTo(b[0] * W, b[1] * W); c.stroke(); };
  const conta = () => { $('dica').hidden = !!f.tr.length; cv.setAttribute('aria-label', 'Folha para escrever à mão' + (f.tr.length ? ', ' + pl(f.tr.length, 'traço', 'traços') : '')); };
  f.pinta = () => {
    const e = devicePixelRatio || 1; cv.width = cv.clientWidth * e; cv.height = cv.clientHeight * e; c.scale(e, e); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = cor();
    for (const t of f.tr) for (let i = 1; i < t.length; i++) risca(t, i);
    conta();
  };
  f.ro = new ResizeObserver(f.pinta); f.ro.observe(cv);
  let atual = null, apaga = false;
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [+((e.clientX - r.left) / r.width).toFixed(4), +((e.clientY - r.top) / r.width).toFixed(4), +(e.pressure || .4).toFixed(2)]; };
  const borracha = (p) => { const n = f.tr.length; f.tr = f.tr.filter((t) => !t.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < .014)); if (f.tr.length !== n) { f.mudou = true; f.pinta(); } };
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen') f.caneta = true;
    if ((f.caneta && e.pointerType === 'touch') || atual || apaga) return; // com a caneta em uso, a mão apoiada não risca
    cv.setPointerCapture(e.pointerId); $('dica').hidden = true;
    apaga = e.pointerType === 'pen' && (e.buttons & 34) > 0; // botão da S Pen vira borracha
    if (apaga) borracha(pt(e)); else { const p = pt(e); atual = { id: e.pointerId, t: [p, [p[0] + .0005, p[1], p[2]]] }; risca(atual.t, 1); }
  });
  cv.addEventListener('pointermove', (e) => {
    if (apaga) return borracha(pt(e));
    if (!atual || e.pointerId !== atual.id) return;
    for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = pt(x), u = atual.t[atual.t.length - 1]; if (Math.hypot(p[0] - u[0], p[1] - u[1]) > .0012) { atual.t.push(p); risca(atual.t, atual.t.length - 1); } }
  });
  const fim = (e) => { if (apaga) { apaga = false; guarda(); } else if (atual && e.pointerId === atual.id) { f.tr.push(atual.t); atual = null; f.mudou = true; conta(); guarda(); } };
  cv.addEventListener('pointerup', fim); cv.addEventListener('pointercancel', fim);
  let espera; const guarda = f.guarda = () => { clearTimeout(espera); espera = setTimeout(() => { if (f.mudou) { f.mudou = false; folhaGrava(chave, f.tr); } }, 400); };
  folhaLe(chave).then((v) => { if (F === f && Array.isArray(v)) { f.tr = [...v, ...f.tr]; } if (F === f) f.pinta(); });
}
function soltaFolha() { if (!F) return; F.ro.disconnect(); if (F.mudou) { F.mudou = false; folhaGrava(F.chave, F.tr); } F = null; }

/* ---------- folhas de detalhe ---------- */
const FOLHAS = {
  boasVindas: () => `<h2>Seu hub de estudos</h2><p>Se você tem o arquivo com as suas aulas e registros, importe agora. Também dá para começar vazio e importar depois, em Ajustes.</p><button class="b p xl" data-a="importar">Importar arquivo</button><button class="b xl" data-a="fecha">Começar vazio</button>`,
  ajustes: () => `<div class="x"><h2>Ajustes</h2>${FECHA}</div><section>${tit('Aparência')}<div class="seg">${[['auto', 'Do tablet'], ['claro', 'Claro'], ['escuro', 'Escuro']].map(([k, t]) => `<button data-a="tema" data-k="${k}" aria-pressed="${E.tema === k}">${t}</button>`).join('')}</div></section>
<section>${tit('Data da prova ou do simulado')}<div class="bts"><input id="aj-nome" aria-label="Nome" maxlength="30" value="${esc(E.prova.nome)}"><input id="aj-data" type="date" aria-label="Data" value="${esc(E.prova.data)}"></div></section>
<section class="c l"><div class="r" style="min-height:64px"><span class="g">Sessões do ciclo por dia</span><button class="q" data-a="porDia" data-d="-1" aria-label="Menos">−</button><span class="v">${E.porDia}</span><button class="q" data-a="porDia" data-d="1" aria-label="Mais">+</button></div></section>
<section>${tit('Backup')}<div class="c l"><button class="r" data-a="exportar" data-k="salvar"><span class="mu">${ic('baixa')}</span><span class="g">Salvar arquivo no tablet</span>${SETA}</button><button class="r" data-a="exportar" data-k="compartilhar"><span class="mu">${ic('sobe')}</span><span class="g">Enviar para o Drive ou outro app</span>${SETA}</button><button class="r" data-a="importar"><span class="mu">${ic('dia')}</span><span class="g">Importar arquivo</span>${SETA}</button></div><p class="s" style="margin:10px 4px 0">O arquivo leva aulas, registros, revisões e as folhas escritas à mão. Os PDFs não entram.</p></section>`,
  revisao: () => { const g = grupos(E, hojeN()).find((x) => x.id === qualRev); return g ? `<div class="x"><h2>Revisão</h2>${FECHA}</div><section class="c col">${detalheRev(g)}</section>` : `<div class="x"><h2>Revisão</h2>${FECHA}</div>`; },
  historico: () => `<div class="x"><h2 class="g">Registros</h2>${FECHA}</div><div class="c l">${[...E.registros].map((r, i) => [r, i]).sort((a, b) => dn(b[0].data) - dn(a[0].data) || b[1] - a[1]).map(([r]) => `<div class="r" style="padding-right:4px">${dot(cor(r.m))}<span class="g"><b>${esc(nome(r.m))}</b> <span class="m mu">${curta(dn(r.data))}</span><br><span class="s">${[r.min ? r.min + ' min' : '', r.q ? `${r.a} de ${pl(r.q, 'questão', 'questões')}` : '', r.nota ? esc(r.nota.length > 140 ? r.nota.slice(0, 140).trim() + '…' : r.nota) : ''].filter(Boolean).join(', ') || 'Sem números'}</span></span><button class="icb" data-a="apagar" data-id="${esc(r.id)}" aria-label="Apagar registro">${ic('lixo')}</button></div>`).join('') || '<p class="vazio">Nenhum registro ainda.</p>'}</div>`,
  fila: () => { const m = materia(E, folhaAberta[1]), volta = (a) => { const r = a.ok && E.revisoes.find((x) => x.m === m.id && x.assunto === a.t); return r ? `<br><span class="s">${r.prox ? `${r.feitas + 1}ª revisão ${dn(r.prox) <= hojeN() ? '<span class="j">hoje</span>' : 'em ' + curta(dn(r.prox))}` : 'Revisões completas'}</span>` : ''; }; return `<div class="x"><h2 style="display:flex;align-items:center;gap:10px">${dot(m.cor)}${esc(m.nome)}</h2>${FECHA}</div><section>${tit('Aulas, na ordem', m.fila.filter((a) => a.ok).length + ' / ' + m.fila.length)}<div class="c l">${m.fila.map((a, i) => `<button class="r" data-a="aulaOk" data-i="${i}" aria-pressed="${!!a.ok}"><span class="ck${a.ok ? ' on' : ''}">${ic('ok', 14)}</span><span class="g">${esc(a.t)}${volta(a)}</span></button>`).join('') || '<p class="vazio">Nenhuma aula na fila.</p>'}</div></section><section>${tit('Acrescentar aulas, uma por linha')}<textarea id="novas" placeholder="Atos administrativos, aula 1 de 10"></textarea><button class="b p" data-a="novas" style="margin-top:8px;width:100%">Acrescentar no fim da fila</button></section>`; },
  confirma: () => `<h2>${folhaAberta[1]}</h2><p>${folhaAberta[2]}</p><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px"><button class="b xl" data-a="fecha">Cancelar</button><button class="b xl er" data-a="sim">${folhaAberta[3]}</button></div>`,
};
const FECHA = `<button class="icb" data-a="fecha" aria-label="Fechar">${ic('x')}</button>`;
function abre(k, ...a) {
  const mesma = folhaAberta?.[0] === k, y = mesma ? $('folha').firstChild?.scrollTop : 0;
  folhaAberta = [k, ...a]; $('folha').hidden = false;
  $('folha').innerHTML = `<div class="papel" role="dialog" aria-modal="true"${mesma ? ' style="animation:none"' : ''}>${FOLHAS[k]()}</div>`;
  $('folha').firstChild.scrollTop = y;
}
function fecha() {
  primeira = false;
  if (folhaAberta?.[0] === 'ajustes') { E.prova = { nome: $('aj-nome').value.trim() || 'simulado', data: $('aj-data').value }; salva(); }
  folhaAberta = null; $('folha').hidden = true; $('folha').innerHTML = ''; mostra();
}
let some;
function avisa(t, desfaz) {
  clearTimeout(some); $('aviso').hidden = false; $('aviso').textContent = t;
  if (desfaz) { const b = document.createElement('button'); b.textContent = 'Desfazer'; b.onclick = () => { $('aviso').hidden = true; desfaz(); }; $('aviso').append(b); }
  some = setTimeout(() => { $('aviso').hidden = true; }, desfaz ? 7000 : 3500);
}
/** Desfazer volta o estado inteiro de antes da ação. */
avisa.texto = (t) => { $('aviso').firstChild.data = t; };
function comVolta(texto, f) { const antes = JSON.stringify(E); f(); salva(); avisa(texto, () => { E = JSON.parse(antes); salva(); folhaAberta ? abre(...folhaAberta) : mostra(); }); }

/* ---------- backup ---------- */
async function exporta(como) {
  const b = await banco, f = {};
  if (F?.mudou) { F.mudou = false; await folhaGrava(F.chave, F.tr); }
  if (b) { const ks = await folhas('readonly', (s) => s.getAllKeys()) || [], vs = await folhas('readonly', (s) => s.getAll()) || []; ks.forEach((k, i) => { f[k] = vs[i]; }); }
  const txt = JSON.stringify({ hub: 'estudos', em: new Date().toISOString(), estado: { ...E, sessao: null }, folhas: f }), arq = `estudos-${iso(hojeN())}.json`;
  if (nat) return nat[como](arq, txt);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = arq; a.click();
}
function importa(txt) {
  let o; try { o = JSON.parse(txt); } catch { return avisa('Esse arquivo não é um backup do hub.'); }
  const e = o?.hub === 'estudos' && validar(o.estado);
  if (!e) return avisa('Esse arquivo não é um backup do hub.');
  const entra = async () => {
    e.sessao = null; e.tema = E.tema; E = e; primeira = false; sel = 0; roda = null; matSel = null; R = P = null;
    if (!salva()) return;
    soltaFolha();
    await folhas('readwrite', (s) => { s.clear(); for (const [k, v] of Object.entries(o.folhas || {})) if (Array.isArray(v)) s.put(v, k); });
    folhaAberta = null; $('folha').hidden = true; alarma(); mostra('inicio');
    avisa(`Importado: ${pl(numeros(E).total, 'aula', 'aulas')} e ${pl(E.registros.length, 'registro', 'registros')}.`);
  };
  if (!E.registros.length && !E.materias.some((m) => m.fila.length)) return entra();
  aoSim = entra; abre('confirma', 'Trocar os dados do hub?', `O arquivo tem ${pl(e.registros.length, 'registro', 'registros')}. Ele entra no lugar dos ${pl(E.registros.length, 'registro', 'registros')} e das folhas que estão aqui.`, 'Trocar');
}
let aoSim = null;

/* ---------- ações ---------- */
const DURO = { min: [0, 600, 5], q: [0, 200, 1], a: [0, 200, 1] };
function muda(k, d) {
  const [mi, ma, p] = DURO[k], v = R[k], passo = k === 'min' && T === 'print' ? 1 : p;
  R[k] = Math.min(ma, Math.max(mi, d > 0 ? Math.floor(v / passo) * passo + passo : Math.ceil(v / passo) * passo - passo));
  if (k === 'q') R.a = Math.min(R.a, R.q);
  if (k === 'a') R.a = Math.min(R.a, R.q);
  for (const x of ['min', 'q', 'a']) if ($('v-' + x)) $('v-' + x).textContent = R[x];
  pct(); if ($('datas')) $('datas').innerHTML = datas();
}
const mostraR = () => { mostra(); pct(); };
const troca = (l, x) => { const i = l.indexOf(x); if (i < 0) l.push(x); else l.splice(i, 1); };

const A = {
  ir: (d) => { roda = null; aba = 'prova'; ref = null; mostra(d.t); },
  ver: (d) => { aba = d.t; if (d.d) ref = +d.d >= hojeN() ? null : +d.d; const m = document.querySelector('main'); if (m) m.scrollTop = 0; mostra('numeros'); },
  voltar: () => volta(),
  sel: (d) => { sel = +d.i; mostra(); },
  comecar: () => comeca(doDia()[sel]),
  comecarRoda: () => comeca(sessoes(E)[roda]),
  retomar: () => mostra('sessao'),
  roda: (d) => { roda = +d.i; mostra(); },
  trocar: () => { const o = E.ciclo.ordem; [o[roda], o[roda + 1]] = [o[roda + 1], o[roda]]; salva(); mostra(); },
  volta: (d) => {
    const m = materia(E, d.id), n = Math.min(8, Math.max(0, m.volta + +d.d));
    if (E.sessao?.ciclo) return avisa('Termine a sessão aberta antes de mudar o ciclo.');
    if (n === m.volta || (!n && soma(E.materias, (x) => x.volta) === m.volta)) return;
    m.volta = n; refazerVolta(E); roda = null; salva(); mostra();
  },
  fila: (d) => abre('fila', d.id),
  aulaOk: (d) => { const m = materia(E, folhaAberta[1]), a = m.fila[+d.i]; a.ok = !a.ok; if (a.ok) agendar(E, m.id, a.t, hojeN(), { top: a.top }); else E.revisoes = E.revisoes.filter((r) => r.m !== m.id || r.assunto !== a.t); salva(); abre(...folhaAberta); },
  novas: () => { const m = materia(E, folhaAberta[1]), l = $('novas').value.split('\n').map((x) => x.trim().slice(0, 120)).filter(Boolean); if (!l.length) return; m.fila.push(...l.map((t) => ({ t, top: t.replace(/,?\s*aulas?\s.*$/i, '') || t }))); salva(); abre(...folhaAberta); avisa(pl(l.length, 'aula acrescentada', 'aulas acrescentadas') + '.'); },
  mat: (d) => { matSel = d.id; mostra(); },
  conselho: (d) => {
    const m = materia(E, d.id);
    if (d.k === 'por') { if (E.sessao?.ciclo) return avisa('Termine a sessão aberta antes de mudar o ciclo.'); m.volta = 1; refazerVolta(E); salva(); roda = E.ciclo.ordem.indexOf(m.id, E.ciclo.feitas); return mostra('ciclo'); }
    if (d.k === 'ciclo') { const i = E.ciclo.ordem.indexOf(m.id, E.ciclo.feitas); roda = i < 0 ? null : i; return mostra('ciclo'); }
    const ok = m.fila.filter((a) => a.ok), top = ok.length ? ok[ok.length - 1].top : m.nome;
    iniciar({ m: m.id, t: 'Questões de ' + top, top, passos: [{ t: '15 questões, banca da prova', b: 'gran' }, { t: 'Reler a regra de cada erro' }] });
  },
  historico: () => abre('historico'),
  apagar: (d) => { comVolta('Registro apagado.', () => { E.registros = E.registros.filter((r) => r.id !== d.id); }); abre('historico'); },
  selRev: (d) => { qualRev = d.id; mostra(); if (innerWidth <= 1000) abre('revisao'); },
  revisar: (d) => { const g = grupos(E, hojeN()).find((x) => x.id === d.id); fechaSo(); revisar(g); },
  revisei: (d) => {
    const g = grupos(E, hojeN()).find((x) => x.id === d.id); if (!g) return;
    fechaSo(); const rs = E.revisoes.filter((r) => g.ids.includes(r.id));
    comVolta('Revisão feita.', () => rs.forEach((r) => revisou(r, hojeN()))); if (rs[0].prox) avisa.texto('Revisão feita. A próxima é ' + quando(dn(rs[0].prox)) + '.');
    qualRev = null; mostra();
  },
  // sessão
  modo: (d) => { const s = E.sessao; if (+d.i === s.modo) return; s.foco = focado(s, Date.now()); zerar(s, +d.i); salva(); alarma(); mostra(); },
  ligar: () => { ligar(E.sessao, Date.now()); salva(); alarma(); bate(); },
  pular: () => { virar(E.sessao, Date.now()); salva(); alarma(); bate(); },
  passo: (d) => { const p = E.sessao.passos[+d.i]; p.ok = !p.ok; salva(); nat?.toque(); const b = document.querySelector(`[data-a=passo][data-i="${d.i}"]`); b.setAttribute('aria-pressed', p.ok); b.firstElementChild.classList.toggle('on', p.ok); },
  terminar: () => {
    const s = E.sessao; if (s.on) ligar(s, Date.now()); salva(); alarma();
    const m = materia(E, s.m), i = s.aula ? m.fila.findIndex((a) => !a.ok && a.t === s.t) : -1;
    R = novoR(s.m, { sessao: true, q: s.q || 0, a: s.a || 0, min: Math.round(focado(s, Date.now()) / 60000), aulas: i < 0 ? [] : [i], top: s.aula || s.redacao ? '' : s.top, revs: s.m === 'rev' ? s.revs || [] : [] });
    if (!m?.fila.some((a) => a.top === R.top)) R.top = '';
    mostra('registrar'); pct();
  },
  desfazer: () => { if (!F?.tr.length) return; F.tr.pop(); F.mudou = true; F.pinta(); F.guarda(); },
  limpar: () => { if (!F?.tr.length) return; const f = F, antes = f.tr; f.tr = []; f.mudou = true; f.pinta(); f.guarda(); avisa('Folha limpa.', () => { if (F === f) { f.tr = [...antes, ...f.tr]; f.mudou = true; f.pinta(); f.guarda(); } else folhaGrava(f.chave, antes); }); },
  pdf: (d) => (nat ? nat.abrirPdf(d.k) : avisa('O PDF abre no app instalado.')),
  trocarPdf: (d) => nat?.trocarPdf(d.k),
  gran: () => (nat ? nat.abrirGran() : avisa('O Gran abre no app instalado.')),
  // registrar
  registrarEm: (d) => { A.registrar(); if (R) { R.dia = +d.d; mostraR(); } },
  registrar: () => { if (E.sessao) { mostra('sessao'); return avisa('Há uma sessão aberta. Toque em Terminar para registrar.'); } R = novoR(doDia()[0]?.id || E.materias[0].id); mostra('registrar'); pct(); },
  regMat: (d) => { R.m = d.id; R.aulas = []; R.revs = []; R.top = ''; mostraR(); },
  aula: (d) => { troca(R.aulas, +d.i); R.aulas.sort((a, b) => a - b); mostraR(); },
  rev: (d) => { const g = grupos(E, hojeN()).find((x) => x.id === d.id), tem = R.revs.includes(d.id); R.revs = R.revs.filter((x) => !g.ids.includes(x)); if (!tem) R.revs.push(...g.ids); mostraR(); },
  top: (d) => { R.top = R.top === d.t ? '' : d.t; mostraR(); },
  dia: (d) => { R.dia = Math.min(hojeN(), R.dia + +d.d); mostraR(); },
  muda: () => {},
  salvar: () => {
    if (!R.min && !R.q && !R.aulas.length && !R.revs.length) return avisa('Informe os minutos, as questões ou a aula que terminou.');
    const s = R.sessao ? E.sessao : null, m = materia(E, R.m), a = assunto(), r = R, pc = acertoR(), revs = r.revs.map((x) => E.revisoes.find((y) => y.id === x)).filter(Boolean), gs = grupos(E, hojeN()).filter((g) => r.revs.includes(g.id)).map((g) => g.t);
    comVolta('Estudo registrado.', () => {
      const aulas = r.aulas.map((i) => m.fila[i].t);
      E.registros.push({ id: Date.now().toString(36), data: iso(r.dia), m: r.m, min: r.min, q: r.q, a: r.a, top: a, aulas: aulas.length, ...(s?.ciclo ? { ciclo: true } : {}), nota: r.m === 'rev' ? gs.join('; ') || (s ? s.t : '') : aulas.join(', ') || a || (s ? s.t : ''), ...(s?.redacao && /discursiva/i.test(s.t) ? { discursiva: true } : {}) });
      r.aulas.forEach((i) => { m.fila[i].ok = true; });
      if (r.aulas.length) r.aulas.forEach((i) => agendar(E, r.m, m.fila[i].t, r.dia, { top: m.fila[i].top, pc }));
      else if (a) agendar(E, r.m, a, r.dia, { pc });
      revs.forEach((x) => revisou(x, r.dia, pc, E.meta));
      if (s) { if (s.redacao && m.rodizio) m.vez++; if (s.ciclo) { E.ciclo.feitas++; fecharVolta(E); } E.sessao = null; }
      R = P = null; sel = 0; roda = null; qualRev = null;
    });
    alarma(); nat?.toque(); mostra(r.m === 'rev' ? 'revisoes' : 'inicio');
  },
  descartar: () => {
    if (!R.sessao) { R = null; return mostra('inicio'); }
    aoSim = () => { E.sessao = null; R = null; salva(); alarma(); fechaSo(); mostra('inicio'); };
    abre('confirma', 'Descartar a sessão?', `O tempo contado, ${pl(R.min, 'minuto', 'minutos')}, não será registrado. A folha escrita continua guardada, e o ciclo não avança.`, 'Descartar');
  },
  // print
  escolherPrint: () => { if (nat) return nat.escolherPrint(); avisa('A leitura do print funciona no app instalado.'); },
  usarPrint: () => { P = null; mostra('registrar'); pct(); },
  // ajustes
  ajustes: () => abre('ajustes'),
  tema: (d) => { guardaAjuste(); E.tema = d.k; salva(); tema(); abre('ajustes'); },
  porDia: (d) => { guardaAjuste(); E.porDia = Math.min(8, Math.max(1, E.porDia + +d.d)); salva(); abre('ajustes'); },
  exportar: (d) => { guardaAjuste(); exporta(d.k); },
  importar: () => { if (folhaAberta?.[0] === 'ajustes') guardaAjuste(); $('arquivo').value = ''; $('arquivo').click(); },
  fecha: () => fecha(),
  sim: () => { const f = aoSim; aoSim = null; f?.(); },
};
const fechaSo = () => { folhaAberta = null; $('folha').hidden = true; $('folha').innerHTML = ''; };
const guardaAjuste = () => { E.prova = { nome: $('aj-nome').value.trim() || 'simulado', data: $('aj-data').value }; salva(); };

function volta() {
  if (folhaAberta) { fecha(); return true; }
  if (T === 'print' && P?.volta) { R = P.volta; P = null; mostra('registrar'); pct(); return true; }
  if (T === 'registrar' && R?.sessao) { Object.assign(E.sessao, { q: R.q, a: R.a }); salva(); R = null; mostra('sessao'); return true; } // os números digitados esperam na sessão
  if (T !== 'inicio') { R = P = null; mostra('inicio'); return true; }
  return false;
}

document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a]?.(b.dataset); else if (e.target.id === 'folha' && !primeira) fecha(); });
/* mais e menos: segurar repete */
let rep;
const para = () => { clearTimeout(rep); rep = 0; };
document.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-seg]'); if (!b) return; const f = () => muda(b.dataset.k, +b.dataset.d); let n = 0; const vai = () => { f(); rep = setTimeout(vai, ++n > 12 ? 45 : 110); }; f(); rep = setTimeout(vai, 420); });
for (const x of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) addEventListener(x, para, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') volta(); const b = e.target.closest?.('[data-seg]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); muda(b.dataset.k, +b.dataset.d); } });
$('arquivo').onchange = async () => { const f = $('arquivo').files[0]; if (f) importa(await f.text()); };

/* ---------- aparência ---------- */
const escuro = matchMedia('(prefers-color-scheme:dark)');
function tema() { const d = E.tema === 'escuro' || (E.tema === 'auto' && (nat ? nat.noite() : escuro.matches)); document.documentElement.classList.toggle('escuro', d); nat?.tema(d); F?.pinta(); }
escuro.addEventListener('change', tema);

/* ---------- o que chega do Android ---------- */
window.nativo = {
  voltar: volta,
  tema: () => tema(),
  pdf: () => { if (T === 'sessao') { const b = $('trocaPdf'); if (b) b.hidden = false; } },
  salvou: () => avisa('Backup salvo.'),
  arquivo: importa,
  /** Print lido: imagem reduzida e linhas de texto com posição. */
  print(o) {
    if (o.erro) return avisa(o.erro);
    if (E.sessao && T !== 'registrar' && T !== 'print') { if (folhaAberta) fechaSo(); A.terminar(); } // print no meio da sessão entra no registro dela
    const lido = lerPrint(o.linhas), volta = T === 'registrar' || (T === 'print' && P?.volta) ? (P?.volta || R) : null;
    if (folhaAberta) fechaSo();
    P = { img: o.img, w: o.w, h: o.h, lido, volta };
    const min = lido.min ?? (volta ? volta.min : 0);
    if (volta) R = { ...volta, q: lido.q ?? volta.q, a: lido.a ?? volta.a, min: volta.min || min };
    else {
      const t = lido.texto, m = E.materias.find((x) => x.peso && t.includes(semAcento(x.nome))) || E.materias.find((x) => x.peso && topicos(x).some((y) => y.length > 4 && t.includes(semAcento(y)))) || E.materias.find((x) => x.peso);
      R = novoR(m.id, { q: lido.q ?? 0, a: lido.a ?? 0, min, top: topicos(m).find((y) => y.length > 4 && t.includes(semAcento(y))) || '' });
    }
    R.a = Math.min(R.a, R.q);
    mostra('print'); pct();
  },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (F?.mudou) { F.mudou = false; folhaGrava(F.chave, F.tr); } } else if (['inicio', 'ciclo', 'revisoes', 'numeros'].includes(T) && !folhaAberta) mostra(); else bate(); });

tema(); andar(E.sessao || { on: false }, Date.now()); mostra('inicio');
if (primeira) abre('boasVindas');
