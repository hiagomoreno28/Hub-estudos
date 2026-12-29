// Percorre o app no Chromium. Uso: node testes/telas.js [arquivo-de-backup.json] [pasta-das-fotos]
const { chromium } = require('playwright'), assert = require('node:assert/strict'), http = require('http'), fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '../app/src/main/assets'), [arq, fotos] = process.argv.slice(2);
const sv = http.createServer((q, r) => { const f = path.join(raiz, q.url === '/' ? 'index.html' : path.basename(q.url)); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' }[path.extname(f)] || 'font/woff2' }).end(fs.readFileSync(f)); });
(async () => {
  await new Promise((ok) => sv.listen(0, ok));
  const url = `http://localhost:${sv.address().port}/`, b = await chromium.launch(), erros = [], cobertos = [];
  const nova = async (o) => { const c = await b.newContext({ viewport: { width: 1408, height: 808 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', hasTouch: true, ...o }), p = await c.newPage(); p.setDefaultTimeout(4000); p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.text()) && erros.push(m.text())); await p.clock.install({ time: new Date('2026-12-28T20:00:00-03:00') }); await p.goto(url); return p; };
  const foto = async (p, n) => {
    await p.clock.runFor(600); await p.waitForTimeout(350);
    const corta = await p.evaluate(() => { const l = [], v = innerWidth; for (const e of document.querySelectorAll('main *, .papel *')) { const r = e.getBoundingClientRect(); if (r.width && r.right > v + 1) l.push('passa da tela: ' + e.textContent.slice(0, 30)); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && e.clientWidth && !e.matches('.tempo,.n')) l.push('largo: ' + e.className + ' ' + e.textContent.slice(0, 30)); } return l.slice(0, 5); });
    if (corta.length) console.log(n, corta);
    const cobre = await p.evaluate(() => {
      const raiz = document.querySelector('.papel') || document.querySelector('#app'), w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT), t = [];
      while (w.nextNode()) { const x = w.currentNode; if (!x.data.trim() || x.parentElement.closest('.roda')) continue; const g = document.createRange(); g.selectNodeContents(x); const b = g.getBoundingClientRect(), nav = !!x.parentElement.closest('nav,.pe'); if (b.width) t.push([x.data.trim().slice(0, 20), b, nav]); if (b.right > innerWidth + 1) return ['fora: ' + x.data]; const bt = x.parentElement.closest('button,.r,.c'); if (bt && b.right > bt.getBoundingClientRect().right + 1) return ['sai da caixa: ' + x.data]; }
      const l = []; t.forEach(([m, a, na], i) => t.slice(i + 1).forEach(([o, b, nb]) => { if (na === nb && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 8) l.push(m + ' × ' + o); })); return l.slice(0, 6);
    });
    if (cobre.length) { console.log(n, cobre); cobertos.push(n); }
    if (fotos) await p.screenshot({ path: `${fotos}/${n}.png` });
  };
  const bt = (p, t, onde = 'body') => p.locator(onde).getByRole('button', { name: t, exact: true }).first().click();
  const estado = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('estudos')));

  // vazio: dá para usar sem arquivo
  let p = await nova();
  await bt(p, 'Começar vazio'); await foto(p, '0-vazio');
  await p.click('nav >> text=Ciclo'); await p.click('[aria-label="Aulas de Administração Pública"]');
  await p.fill('#novas', 'Atos, aula 1 de 2\n<b>Atos</b>, aula 2 de 2'); await bt(p, 'Acrescentar no fim da fila'); assert.equal(await p.locator('.papel b').count(), 0);
  assert.equal((await estado(p)).materias[0].fila.length, 2); await foto(p, '0-fila'); await p.context().close();

  p = await nova();
  if (arq) { await p.setInputFiles('#arquivo', arq); await p.waitForSelector('text=Importado'); }
  else await bt(p, 'Começar vazio');
  await foto(p, '1-inicio');
  await p.click('text=Legislação Complementar >> nth=0'); assert.match(await p.textContent('section[aria-label^=Prévia] h2'), /Legislação/);
  await p.click('text=Administração Pública >> nth=0');

  // sessão inteira: foco, pausa, caneta, terminar, registrar
  await p.click('section[aria-label^=Prévia] >> text=Começar'); await foto(p, '2-sessao');
  await p.click('#ligar'); await p.clock.fastForward(10 * 60000); assert.match(await p.textContent('#tempo'), /^1[45]:/);
  const cv = await p.locator('#pauta').boundingBox();
  await p.mouse.move(cv.x + 80, cv.y + 90); await p.mouse.down(); for (let i = 0; i < 40; i++) await p.mouse.move(cv.x + 80 + i * 8, cv.y + 90 + 24 * Math.sin(i / 3)); await p.mouse.up();
  // caneta: o traço entra, a mão apoiada depois não risca e o botão lateral apaga
  const cdp = await p.context().newCDPSession(p), rato = (type, x, y, o) => cdp.send('Input.dispatchMouseEvent', { type, x: cv.x + x, y: cv.y + y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: .6, ...o });
  const tracos = async () => +((await p.getAttribute('#pauta', 'aria-label')).match(/, (\d+) traço/)?.[1] || 0), linha = async (y, o) => { await rato('mousePressed', 60, y, o); for (let i = 1; i < 9; i++) await rato('mouseMoved', 60 + i * 20, y, o); await rato('mouseReleased', 220, y, o); };
  assert.equal(await tracos(), 1); await linha(300); assert.equal(await tracos(), 2);
  await p.touchscreen.tap(cv.x + 300, cv.y + 250); assert.equal(await tracos(), 2);
  await linha(300, { button: 'right', buttons: 2 }); assert.equal(await tracos(), 1);
  await p.clock.fastForward(15.5 * 60000); assert.equal(await p.textContent('#fase'), 'Pausa');
  await p.clock.fastForward(5 * 60000); assert.equal(await p.textContent('#fase'), 'Foco 2 de 2');
  await foto(p, '3-sessao-andando');
  await p.reload(); await p.clock.runFor(300); assert.match(await p.textContent('#mini'), /Foco/); // reabre com o tempo certo
  await p.click('text=Sessão aberta'); await p.clock.runFor(600); await p.waitForTimeout(200);
  const tinta = await p.evaluate(() => { const c = document.getElementById('pauta'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v); }); assert.ok(tinta, 'a escrita voltou');
  await p.clock.fastForward(24 * 60000 + 6 * 60000); assert.equal(await p.textContent('#fase'), 'Foco 1 de 2'); assert.equal((await estado(p)).sessao.on, false);
  await bt(p, 'Terminar'); assert.equal(await p.textContent('#v-min'), '50');
  for (let i = 0; i < 15; i++) await p.click('[aria-label="Mais questões"]'); for (let i = 0; i < 20; i++) await p.click('[aria-label="Mais acertos"]');
  assert.equal(await p.textContent('#v-a'), '15'); for (let i = 0; i < 5; i++) await p.click('[aria-label="Menos acertos"]');
  assert.equal(await p.textContent('#pct'), '67%'); await foto(p, '4-registrar');
  const antes = await estado(p); await bt(p, 'Salvar'); let e = await estado(p);
  assert.equal(e.ciclo.feitas, 1); assert.equal(e.sessao, null); assert.equal(e.registros.length, antes.registros.length + 1);
  assert.deepEqual([e.registros.at(-1).min, e.registros.at(-1).q, e.registros.at(-1).a], [50, 15, 10]);
  if (arq) { assert.ok(e.materias[0].fila[6].ok); assert.deepEqual([e.revisoes.at(-1).assunto, e.revisoes.at(-1).prox, e.revisoes.at(-1).pc], ['Modelos e reformas, aula 7 de 7', '2026-12-31', 67]); }
  await foto(p, '5-depois');
  await bt(p, 'Desfazer'); assert.deepEqual((await estado(p)).registros.length, antes.registros.length); assert.ok((await estado(p)).sessao); // desfazer devolve a sessão
  await p.click('text=Sessão aberta'); await bt(p, 'Terminar'); await bt(p, 'Descartar'); await foto(p, '6-descartar'); await p.click('.papel .er'); assert.equal((await estado(p)).sessao, null); assert.equal((await estado(p)).ciclo.feitas, 0);

  // ciclo
  await p.click('nav >> text=Ciclo'); await foto(p, '7-ciclo');
  await p.click('.roda [aria-label^="Sessão 3,"]'); await bt(p, 'Trocar com a próxima');
  await p.click('[aria-label="Mais História e Geografia de Goiás"]'); assert.equal((await estado(p)).ciclo.ordem.length, 15);
  await p.click('.roda [aria-label^="Sessão 5,"]'); const quinta = (await estado(p)).ciclo.ordem[4]; await p.click('section[aria-label^=Prévia] >> text=Começar'); assert.equal((await estado(p)).ciclo.ordem[0], quinta);
  await bt(p, 'Terminar'); await p.click('[aria-label="Mais minutos"]'); await bt(p, 'Salvar'); await p.click('nav >> text=Ciclo'); await foto(p, '8-ciclo-1-feita');

  // números, registros, revisões
  await p.click('nav >> text=Números'); await foto(p, '9-numeros'); await p.click('main >> text=Português'); await p.click('text=toque para ver >> xpath=../../button'); await foto(p, '10-registros');
  const nR = (await estado(p)).registros.length; await p.click('[aria-label="Apagar registro"] >> nth=0'); assert.equal((await estado(p)).registros.length, nR - 1); await bt(p, 'Desfazer'); assert.equal((await estado(p)).registros.length, nR); await p.click('[aria-label=Fechar]');
  await p.click('nav >> text=Início');
  if (arq) {
    await p.click('button.r:has-text("Revisões de hoje")'); await foto(p, '11-inicio-rev'); await bt(p, 'Ver todas'); await foto(p, '11-revisoes');
    // abaixo da meta: a mesma revisão em 3 dias; na meta: o próximo intervalo; as aulas do grupo andam juntas
    const grupo = async () => { await p.click('button.r:has-text("Direitos fundamentais")'); await bt(p, 'Revisar agora'); await foto(p, '11-sessao-rev'); await p.click('#ligar'); await p.clock.fastForward(12 * 60000); await bt(p, 'Terminar'); assert.equal(await p.textContent('#v-min'), '12'); for (let i = 0; i < 10; i++) await p.click('[aria-label="Mais questões"]'); };
    const consts = async () => (await estado(p)).revisoes.filter((r) => r.m === 'const').map((r) => [r.prox, r.feitas]);
    await grupo(); for (let i = 0; i < 5; i++) await p.click('[aria-label="Mais acertos"]'); await foto(p, '11-resultado'); assert.match(await p.textContent('#datas'), /Em 3 dias.*31 de dezembro.*abaixo da meta/);
    await p.click('[aria-label="Mais acertos"]'); assert.match(await p.textContent('#datas'), /Em 4 dias.*1 de janeiro/); await p.click('[aria-label="Menos acertos"]');
    await bt(p, 'Salvar'); assert.deepEqual(await consts(), Array(5).fill(['2026-12-31', 0])); let u = (await estado(p)).registros.at(-1); assert.deepEqual([u.m, u.q, u.a, u.min, u.nota], ['rev', 10, 5, 12, 'Direitos fundamentais, aulas 1 a 5']); await foto(p, '11-revisoes-depois');
    await bt(p, 'Desfazer'); assert.equal((await consts())[0][0], '2026-12-20'); await bt(p, 'Início'); await p.click('text=Sessão aberta'); await bt(p, 'Terminar'); await bt(p, 'Descartar'); await p.click('.papel .er');
    await p.click('nav >> text=Revisões'); await p.click('button.r:has-text("Direitos fundamentais")'); await bt(p, 'Já revisei'); assert.deepEqual(await consts(), Array(5).fill(['2027-01-01', 1])); assert.match(await p.textContent('#aviso'), /A próxima é sex 01\/01/);
    await p.click('nav >> text=Ciclo'); await p.click('[aria-label="Aulas de Direito Constitucional"]'); assert.match(await p.textContent('.papel'), /aula 1 de 142ª revisão em 01\/01/); await foto(p, '11-aulas');
    await p.click('.papel >> text=Direitos fundamentais, aula 6 de 14'); assert.equal((await estado(p)).revisoes.at(-1).prox, '2026-12-31'); await p.click('.papel >> text=Direitos fundamentais, aula 6 de 14'); assert.equal((await consts()).length, 5); await p.click('[aria-label=Fechar]'); await p.click('nav >> text=Início');
    await bt(p, 'Registrar estudo'); await p.click('.chip >> text=/^Revisão$/'); await p.click('.chip >> text=Hífen >> nth=0'); await foto(p, '11-registrar-rev'); await p.evaluate(() => nativo.voltar());
  }

  // progresso: do Início para o dia, a semana e o mês, e de um para o outro
  await p.click('nav >> text=Início'); await p.click('button[aria-label^="Hoje,"]'); assert.match(await p.textContent('h1'), /28 de dezembro/); assert.ok(await p.locator('[aria-label="Dia seguinte"]').isDisabled()); await foto(p, '16-dia');
  if (arq) for (let i = 0; i < 11; i++) await p.click('[aria-label="Dia anterior"]'); else await p.click('[aria-label="Dia anterior"]');
  await foto(p, '17-dia-antes'); if (arq) assert.match(await p.textContent('main'), /3 h 33/);
  const dAntes = await p.textContent('h1'); await bt(p, 'Registrar estudo neste dia'); assert.doesNotMatch(await p.textContent('main'), /Hoje/); await bt(p, 'Início');
  await p.click('nav >> text=Início'); await p.click('button:has-text("Esta semana")'); await p.click('[aria-label="Semana anterior"]'); if (arq) await p.click('[aria-label="Semana anterior"]'); await foto(p, '18-semana'); if (arq) assert.match(await p.textContent('main'), /14 a 20 de dezembro.*54 min.*11 h 19.*2 h 16.*103.*59%/s);
  await p.click('nav >> text=Início'); await p.click('button.r:has-text("Dezembro")'); assert.match(await p.textContent('h1'), /Dezembro de 2026/i); await foto(p, '19-mes'); await p.click('[aria-label^="17 de dezembro"]'); assert.match(await p.textContent('h1'), /17 de dezembro/);
  await p.click('.abas >> text=Mês'); await p.click('button:has-text("a atual")'); assert.match(await p.textContent('.abas [aria-pressed=true]'), /Semana/); await p.click('.abas >> text=Prova'); await foto(p, '20-prova'); await p.click('nav >> text=Início');

  // print que chega por Compartilhar, com o app parado e no meio de uma sessão
  const print = { img: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1000"><rect width="720" height="1000" fill="#fff"/><g font-size="30" font-family="sans-serif"><text x="50" y="66">Hífen</text><text x="80" y="326">20</text><text x="50" y="366">Questões</text><text x="380" y="326">10</text><text x="340" y="366">Acertos</text></g></svg>'), w: 720, h: 1000, linhas: [{ t: 'Hífen', x: 50, y: 40, w: 80, h: 30 }, { t: '20', x: 80, y: 300, w: 34, h: 30 }, { t: 'Questões', x: 50, y: 340, w: 130, h: 30 }, { t: '10', x: 380, y: 300, w: 34, h: 30 }, { t: 'Acertos', x: 340, y: 340, w: 110, h: 30 }] };
  await p.evaluate((o) => nativo.print(o), print); assert.equal(await p.textContent('#v-q'), '20'); await foto(p, '12-print'); await bt(p, 'Salvar no registro'); e = (await estado(p)).registros.at(-1); assert.deepEqual([e.q, e.a], [20, 10]); if (arq) assert.equal(e.m, 'port');
  await p.click('section[aria-label^=Prévia] >> text=Começar'); await p.evaluate((o) => nativo.print(o), print); await bt(p, 'Usar estes números'); assert.equal(await p.textContent('#v-q'), '20'); assert.equal(await p.evaluate(() => nativo.voltar()), true); await bt(p, 'Terminar'); assert.equal(await p.textContent('#v-q'), '20'); await bt(p, 'Salvar');

  // backup: exporta, apaga, importa e volta igual, com a folha escrita
  await p.click('nav >> text=Ajustes'); await p.fill('#aj-data', '2027-02-20'); await foto(p, '13-ajustes');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('text=Salvar arquivo no tablet')]), bk = await dl.path(), era = await estado(p); assert.equal(era.prova.data, '2027-02-20'); assert.ok(Object.keys(JSON.parse(fs.readFileSync(bk)).folhas).length);
  await p.click('.seg >> text=Escuro'); await p.click('[aria-label=Fechar]'); await foto(p, '14-escuro');
  await p.click('nav >> text=Ciclo'); await foto(p, '15-escuro-ciclo');
  const p2 = await nova(); await p2.setInputFiles('#arquivo', bk); await p2.waitForSelector('text=Importado'); const veio = await estado(p2); assert.deepEqual({ ...veio, tema: 0 }, { ...era, tema: 0 });
  await p2.setInputFiles('#arquivo', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await p2.waitForSelector('text=não é um backup'); assert.deepEqual(await estado(p2), veio);
  assert.equal(await p2.evaluate(() => nativo.voltar()), false); await p2.context().close();

  // tablet em pé e tela dividida
  for (const [n, w, h] of [['baixa', 1280, 740], ['em-pe', 880, 1330], ['dividida', 700, 808], ['cel', 379, 740], ['cel-estreito', 340, 640], ['cel-largo', 430, 850], ['cel-deitado', 820, 360]]) {
    await p.setViewportSize({ width: w, height: h });
    for (const t of ['Início', 'Ciclo', 'Revisões', 'Números']) { await p.click('nav >> text=' + t); await foto(p, `16-${n}-${t.normalize('NFD').replace(/[^a-z]/gi, '')}`); }
    for (const t of ['Dia', 'Semana', 'Mês']) { await p.click('nav >> text=Números'); await bt(p, t, '.abas'); if (arq && t === 'Semana') for (let i = 0; i < 2; i++) await p.click('[aria-label="Semana anterior"]'); await foto(p, `16-${n}-${t[0]}`); }
    if (arq) { await p.click('nav >> text=Revisões'); await p.click('button.r:has-text("Direitos fundamentais")'); await foto(p, `16-${n}-rev`); await bt(p, 'Revisar agora', w > 1000 ? 'body' : '.papel'); await bt(p, 'Terminar'); await foto(p, `16-${n}-resultado`); await bt(p, 'Descartar'); await p.click('.papel .er'); }
    await p.click('nav >> text=Início'); await p.click('section[aria-label^=Prévia] >> text=Começar'); await foto(p, `16-${n}-sessao`); await bt(p, 'Terminar'); await foto(p, `16-${n}-registrar`); { const b = await p.locator('[data-a=salvar]').boundingBox(); assert.ok(n !== 'baixa' || b.y + b.height <= h, 'Salvar à vista'); } await bt(p, 'Descartar'); await p.click('.papel .er');
  }
  assert.deepEqual(erros, []); assert.deepEqual(cobertos, []); console.log('telas ok'); await b.close(); sv.close();
})().catch((e) => { console.error(e); process.exit(1); });
