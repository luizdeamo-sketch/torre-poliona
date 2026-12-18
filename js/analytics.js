// Analytics: estatística da operação (clientes, períodos, quantidades). Tudo sai das mesmas ordens (DB.itens) das outras telas.
// O painel de uso do sistema ficou em "Uso da Torre" (js/uso.js), no menu da engrenagem.
const Es = { dias: Number(localStorage.getItem(CHAVE + '-es') ?? 90) };
if (![30, 90, 0].includes(Es.dias)) Es.dias = 90;
const segDe = d => somaDias(d, -((new Date(d + 'T12:00').getDay() + 6) % 7));
const kgReal = i => i.kgBoa ?? kgProg(i) ?? 0;
const mediana = l => { const s = [...l].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const COR_A = 'var(--acao)', COR_B = '#1c1917';

// barras horizontais: [rótulo, valor, observação]
function gBarras(linhas, f = t1, cor = COR_A) {
  const m = Math.max(1, ...linhas.map(l => l[1]));
  return `<div class="hb">${linhas.map(([r, v, x]) => `<div class="hl" title="${esc(r)}: ${esc(f(v))}"><span class="hr">${esc(r)}</span><span class="hbar"><i style="width:${Math.max(1.5, v / m * 100)}%;background:${cor}"></i></span><span class="hv">${esc(f(v))}${x ? ` <small>${esc(x)}</small>` : ''}</span></div>`).join('')}</div>`;
}
// colunas por semana. series: [{nome, cor, v:[...]}]. empilhado: soma na mesma coluna; senão lado a lado.
function gColunas(rotulos, series, empilhado) {
  const tot = i => empilhado ? soma(series, s => s.v[i]) : Math.max(...series.map(s => s.v[i]));
  const m = Math.max(1, ...rotulos.map((_, i) => tot(i)));
  const leg = `<div class="gleg">${series.map(s => `<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join('')}</div>`;
  const cols = rotulos.map((r, i) => {
    const dica = `Semana de ${r}: ` + series.map(s => `${s.nome} ${t1(s.v[i])}`).join(' · ') + (i === rotulos.length - 1 ? ' (semana em andamento)' : '');
    const barras = series.map(s => `<b style="height:${s.v[i] / m * 100}%;background:${s.cor}"></b>`).join('');
    return `<div class="cg ${i === rotulos.length - 1 ? 'parcial' : ''}" title="${esc(dica)}"><div class="cb ${empilhado ? 'emp' : ''}">${barras}</div><span class="cl">${r}</span></div>`;
  }).join('');
  return `${leg}<div class="cols" role="img" aria-label="${esc(series.map(s => s.nome).join(' e '))} por semana"><span class="gmax">${t1(m)}</span>${cols}</div>`;
}
const variacao = (a, b) => b > 0 ? `${a >= b ? '▲' : '▼'} ${fmt(Math.abs(a / b - 1) * 100)}% no período anterior` : '';

TELAS.analytics = el => {
  const h = hoje(), todos = DB.itens;
  const primeiro = todos.map(i => i.dataPedido).filter(Boolean).sort()[0] || h;
  const de = Es.dias ? somaDias(h, -Es.dias) : primeiro, antDe = Es.dias ? somaDias(de, -Es.dias) : null;
  const rot = d => dBR(d).slice(0, 5);
  const ped = todos.filter(i => i.dataPedido && i.dataPedido >= de && i.dataPedido <= h);
  const pedAnt = antDe ? todos.filter(i => i.dataPedido >= antDe && i.dataPedido < de) : [];
  const feitas = todos.filter(i => i.status === 'produzido' && i.dataFim && i.dataFim >= de && i.dataFim <= h);
  const feitasAnt = antDe ? todos.filter(i => i.status === 'produzido' && i.dataFim >= antDe && i.dataFim < de) : [];
  const chavePed = i => i.pedido || 'sem nº · ' + (i.cliente || '?');
  const nPed = l => new Set(l.map(chavePed)).size;
  const kgFeito = soma(feitas, kgReal), kgPed = soma(ped, i => kgProg(i) || 0), kgAberto = soma(todos.filter(aberta), i => kgProg(i) || 0);

  // semanas do período
  const semanas = []; for (let s = segDe(de); s <= h; s = somaDias(s, 7)) semanas.push(s);
  const naSemana = (l, campo, s) => l.filter(i => i[campo] >= s && i[campo] < somaDias(s, 7));
  const entrou = semanas.map(s => soma(naSemana(ped, 'dataPedido', s), i => kgProg(i) || 0));
  const saiu = semanas.map(s => soma(naSemana(feitas, 'dataFim', s), kgReal));
  const porMaq = m => semanas.map(s => soma(naSemana(feitas.filter(i => i.maquina === m), 'dataFim', s), kgReal));
  const rotulos = semanas.map(rot);

  // clientes
  const cli = {}; for (const i of ped) { const c = i.cliente || 'sem cliente'; (cli[c] ||= { kg: 0, ped: new Set() }).kg += kgProg(i) || 0; cli[c].ped.add(chavePed(i)); }
  const ranking = Object.entries(cli).sort((a, b) => b[1].kg - a[1].kg);
  const top5 = soma(ranking.slice(0, 5), x => x[1].kg), nClientes = ranking.length;
  const temHistorico = primeiro <= somaDias(de, -30);
  const comparavel = !!antDe && primeiro <= antDe;
  const antes = new Set(todos.filter(i => i.dataPedido && i.dataPedido < de).map(i => i.cliente));
  const novos = temHistorico ? ranking.filter(([c]) => !antes.has(c)).length : 0;

  // prazo: do pedido até ficar pronto
  const prazos = feitas.filter(i => i.dataPedido).map(i => dias(i.dataPedido, i.dataFim)).filter(d => d != null && d >= 0);
  const faixas = [['Até 3 dias', 0, 3], ['4 a 7 dias', 4, 7], ['8 a 14 dias', 8, 14], ['15 a 30 dias', 15, 30], ['Mais de 30 dias', 31, 1e9]]
    .map(([r, a, b]) => [r, prazos.filter(d => d >= a && d <= b).length, prazos.length ? fmt(prazos.filter(d => d >= a && d <= b).length / prazos.length * 100) + '%' : '']);
  const med = mediana(prazos);

  // o que mais sai
  const larg = {}; for (const i of ped) { const k = i.largura ? fmt(i.largura, 1) + ' m' : 'sem largura'; larg[k] = (larg[k] || 0) + (kgProg(i) || 0); }
  const pag = {}; for (const i of ped) { const k = i.etiqueta || 'Sem etiqueta'; pag[k] = (pag[k] || 0) + (kgProg(i) || 0); }
  const kgBob = {}; for (const i of ped) { const k = i.kgBobina ? fmt(i.kgBobina) + ' kg' : '—'; kgBob[k] = (kgBob[k] || 0) + (i.bobinas || 0); }
  const topBob = Object.entries(kgBob).sort((a, b) => b[1] - a[1]).slice(0, 6);

  const saldo = kgPed - kgFeito;
  const sem = (a, b) => `<p class="nota">${a}</p>${b || ''}`;
  el.innerHTML = `${topo('Analytics', 'A operação em números')}
    <div class="barra"><span class="nota">Período:</span>${[[30, '30 dias'], [90, '90 dias'], [0, 'Tudo']].map(([n, t]) => `<button class="${Es.dias === n ? 'b' : 's'}" data-es="${n}">${t}</button>`).join('')}<span class="nota">${dBR(de)} a ${dBR(h)}</span></div>
    <div class="kpis cinco">
      ${kpi('Produzido', t1(kgFeito), 'nada')}${kpi('Pedidos recebidos', fmt(nPed(ped)), 'nenhum')}${kpi('Clientes com pedido', fmt(nClientes), 'nenhum')}
      ${kpi('Prazo típico', med == null ? null : fmt(med) + ' dias', 'sem dados')}${kpi('Fila aberta hoje', t1(kgAberto), 'vazia')}
    </div>
    <p class="nota">${comparavel ? [variacao(kgFeito, soma(feitasAnt, kgReal)) && 'Produção: ' + variacao(kgFeito, soma(feitasAnt, kgReal)), variacao(nPed(ped), nPed(pedAnt)) && 'Pedidos: ' + variacao(nPed(ped), nPed(pedAnt))].filter(Boolean).join(' · ') : `Os dados do Trello começam em ${dBR(primeiro)}; por isso ainda não dá para comparar com o período anterior.`}</p>

    <div class="gcols">
    <section class="graf cheia"><h2>O que entrou e o que saiu, por semana</h2>
      ${sem(`Entraram ${t1(kgPed)} em pedidos e saíram ${t1(kgFeito)} de produção: a fila ${saldo >= 0 ? 'cresceu' : 'diminuiu'} ${t1(Math.abs(saldo))} no período. Se a barra escura passa da laranja várias semanas seguidas, a fábrica está acumulando.`, gColunas(rotulos, [{ nome: 'Entrou (pedidos)', cor: COR_B, v: entrou }, { nome: 'Saiu (produzido)', cor: COR_A, v: saiu }]))}
    </section>
    <section class="graf cheia"><h2>Produção por semana e por máquina</h2>
      ${sem(`75 mm: ${t1(soma(porMaq('75'), x => x))} · 120 mm: ${t1(soma(porMaq('120'), x => x))} no período. A última coluna é a semana em andamento.`, gColunas(rotulos, [{ nome: '120 mm', cor: COR_B, v: porMaq('120') }, { nome: '75 mm', cor: COR_A, v: porMaq('75') }], true))}
    </section>
    <section class="graf"><h2>Quem mais pede <small>kg no período</small></h2>
      ${sem(`${nClientes} clientes fizeram pedido${novos ? `, ${novos} deles pela primeira vez` : ''}. Os 5 maiores respondem por ${kgPed ? fmt(top5 / kgPed * 100) : 0}% do volume.`,
        gBarras(ranking.slice(0, 10).map(([c, x]) => [c, x.kg, `${x.ped.size} ped.`])))}
    </section>
    <section class="graf"><h2>Quanto tempo leva <small>do pedido até ficar pronto</small></h2>
      ${prazos.length ? sem(`Em metade dos pedidos, a lona ficou pronta em até ${fmt(med)} dias corridos (${prazos.length} ordens prontas no período).`, gBarras(faixas, v => fmt(v) + ' ordens', COR_B)) : '<div class="vazio">Nenhuma ordem pronta neste período.</div>'}
    </section>
    <section class="graf"><h2>Largura da lona <small>kg pedidos</small></h2>
      ${sem('Qual largura mais sai, para planejar bobina e matéria-prima.', gBarras(Object.entries(larg).sort((a, b) => b[1] - a[1]).slice(0, 8)))}
    </section>
    <section class="graf"><h2>Peso da bobina <small>bobinas pedidas</small></h2>
      ${sem('Os pesos que mais se repetem nos pedidos.', gBarras(topBob, v => fmt(v) + ' bob.', COR_B))}
    </section>
    <section class="graf"><h2>Como os pedidos são pagos <small>kg por etiqueta</small></h2>
      ${sem(`Só ${fmt(soma(ped.filter(i => i.etiqueta), i => kgProg(i) || 0) / Math.max(1, kgPed) * 100)}% do volume tem etiqueta financeira no Trello. Quanto mais etiquetado, mais confiável a leitura de caixa.`, gBarras(Object.entries(pag).sort((a, b) => b[1] - a[1]).slice(0, 7)))}
    </section>
    </div>
    <p class="nota">Pedidos contam pela data em que entraram; produção, pela data em que a ordem foi marcada como pronta. Passe o mouse (ou toque) numa barra para ver o valor.</p>`;
  el.querySelectorAll('[data-es]').forEach(b => b.onclick = () => { Es.dias = +b.dataset.es; localStorage.setItem(CHAVE + '-es', Es.dias); render(); });
};
