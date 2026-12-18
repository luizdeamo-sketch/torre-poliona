// Analytics: estatística da operação (clientes, períodos, quantidades). Tudo sai das mesmas ordens (DB.itens) das outras telas.
// O painel de uso do sistema ficou em "Uso da Torre" (js/uso.js), no menu da engrenagem.
// Cada pergunta usa o gráfico que a responde melhor: colunas (volume por semana), linha (evolução da fila), cascata (de onde sai a fila),
// rosca (partes de um todo), dispersão (cada cliente ou pedido é um ponto), mapa de calor (dia da semana) e barras (ranking).
const Es = { dias: Number(localStorage.getItem(CHAVE + '-es') ?? 90) };
if (![30, 90, 0].includes(Es.dias)) Es.dias = 90;
const segDe = d => somaDias(d, -((new Date(d + 'T12:00').getDay() + 6) % 7));
const kgReal = i => i.kgBoa ?? kgProg(i) ?? 0;
const mediana = l => { const s = [...l].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const COR_A = 'var(--acao)', COR_B = '#1c1917', COR_N = '#8a7f74', COR_G = '#b8afa5';   // laranja só para o que atrasou ou desviou
const nt = v => v >= 9950 ? fmt(v / 1000) : fmt(v / 1000, 1);   // toneladas sem a unidade, para caber em cima da barra
const estreito = () => innerWidth < 700;
const largura = cheia => {
  const t = document.getElementById('tela'), W = (t && t.clientWidth) || innerWidth - 40, n = Math.max(1, Math.floor((W + 14) / 434)), col = (W - 14 * (n - 1)) / n;
  return Math.round(Math.max(260, (cheia ? W : col) - 34));
};

// barras horizontais: [rótulo, valor, observação]
function gBarras(linhas, f = t1, cor = COR_B) {
  const m = Math.max(1, ...linhas.map(l => l[1]));
  return `<div class="hb">${linhas.map(([r, v, x]) => `<div class="hl" title="${esc(r)}: ${esc(f(v))}"><span class="hr">${esc(r)}</span><span class="hbar"><i style="width:${Math.max(1.5, v / m * 100)}%;background:${cor}"></i></span><span class="hv">${esc(f(v))}${x ? ` <small>${esc(x)}</small>` : ''}</span></div>`).join('')}</div>`;
}

// colunas por semana, com o número em cima. No celular só o maior valor e o da última semana levam número.
function gColunas(rotulos, series, empilhado, f = t1, nf = nt) {
  const tot = i => empilhado ? soma(series, s => s.v[i]) : Math.max(...series.map(s => s.v[i]));
  const m = Math.max(1, ...rotulos.map((_, i) => tot(i)));
  const maxSerie = series.map(s => Math.max(...s.v));
  const leg = `<div class="gleg">${series.map(s => `<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join('')}</div>`;
  const ult = rotulos.length - 1;
  const cols = rotulos.map((r, i) => {
    const dica = `Semana de ${r}: ` + series.map(s => `${s.nome} ${f(s.v[i])}`).join(' · ') + (i === ult ? ' (semana em andamento)' : '');
    const barras = series.map((s, k) => {
      const rotulo = empilhado ? (k === series.length - 1 ? tot(i) : null) : s.v[i];
      const mostra = rotulo != null && rotulo > 0 && (!estreito() || (empilhado ? tot(i) === m : s.v[i] === maxSerie[k]) || i === ult);
      return `<b style="height:${s.v[i] / m * 100}%;background:${s.cor}">${mostra ? `<u>${nf(rotulo)}</u>` : ''}</b>`;
    }).join('');
    return `<div class="cg ${i === ult ? 'parcial' : ''}" title="${esc(dica)}"><div class="cb ${empilhado ? 'emp' : ''}">${barras}</div><span class="cl">${r}</span></div>`;
  }).join('');
  return `${leg}<div class="cols" role="img" aria-label="${esc(series.map(s => s.nome).join(' e '))} por semana">${cols}</div>`;
}

// linha com área: evolução de um número ao longo das semanas
function gLinha(rotulos, valores, f = t1, nf = nt, cor = COR_B) {
  const W = largura(false), H = 200, e = 30, d = 14, b = 26, m = Math.max(1, ...valores) * 1.12;
  const x = i => e + (valores.length > 1 ? i / (valores.length - 1) : .5) * (W - e - d), y = v => H - b - v / m * (H - b - 22);
  const pts = valores.map((v, i) => [x(i), y(v)]);
  const maxI = valores.indexOf(Math.max(...valores)), passo = Math.ceil(valores.length / (estreito() ? 5 : 8));
  const rot = (i, ancora) => `<text x="${pts[i][0]}" y="${pts[i][1] - 8}" text-anchor="${ancora}" class="vt">${nf(valores[i])}</text>`;
  const marcos = [...new Set([maxI, valores.length - 1, 0])];
  return `<svg class="gsvg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Evolução por semana">
    <line x1="${e}" y1="${H - b}" x2="${W - d}" y2="${H - b}" class="eixo"/><line x1="${e}" y1="${y(m / 1.12 / 2)}" x2="${W - d}" y2="${y(m / 1.12 / 2)}" class="grade"/>
    <text x="${e - 4}" y="${y(m / 1.12) + 4}" text-anchor="end" class="vt suave">${nf(m / 1.12)}</text><text x="${e - 4}" y="${y(m / 1.12 / 2) + 4}" text-anchor="end" class="vt suave">${nf(m / 1.12 / 2)}</text>
    <path d="M${pts[0][0]},${H - b} L${pts.map(p => p.join(',')).join(' L')} L${pts.at(-1)[0]},${H - b}Z" fill="${cor}" opacity=".12"/>
    <polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${cor}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${cor}" stroke="#fff" stroke-width="2"><title>${esc(rotulos[i])}: ${esc(f(valores[i]))}</title></circle>`).join('')}
    ${marcos.map(i => rot(i, i === 0 ? 'start' : i === valores.length - 1 ? 'end' : 'middle')).join('')}
    ${rotulos.map((r, i) => i % passo === 0 || i === rotulos.length - 1 ? `<text x="${pts[i][0]}" y="${H - 8}" text-anchor="middle" class="vt suave">${r}</text>` : '').join('')}</svg>`;
}

// cascata: o que somou e o que tirou para chegar ao total. passos: [rótulo, valor, 'total' | 'mais' | 'menos']
function gCascata(passos, f = t1, nf = nt) {
  const W = largura(false), H = 230, e = 8, b = 40, n = passos.length, g = 10, bw = (W - e * 2 - g * (n - 1)) / n;
  let acc = 0; const bars = passos.map(([r, v, t]) => { const de = t === 'total' ? 0 : acc, ate = t === 'total' ? v : acc + (t === 'menos' ? -v : v); acc = t === 'total' ? v : ate; return { r, v, t, lo: Math.min(de, ate), hi: Math.max(de, ate), fim: ate }; });
  const m = Math.max(1, ...bars.map(x => x.hi)) * 1.1, y = v => H - b - v / m * (H - b - 24);
  const cor = t => t === 'total' ? COR_N : t === 'mais' ? COR_B : COR_A;
  return `<svg class="gsvg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Cascata da fila">
    <line x1="${e}" y1="${H - b}" x2="${W - e}" y2="${H - b}" class="eixo"/>
    ${bars.map((x, i) => { const px = e + i * (bw + g), top = y(x.hi), alt = Math.max(2, y(x.lo) - y(x.hi)), sinal = x.t === 'mais' ? '+' : x.t === 'menos' ? '−' : '';
      const lig = i < bars.length - 1 ? `<line x1="${px + bw}" y1="${y(x.fim)}" x2="${px + bw + g}" y2="${y(x.fim)}" class="grade"/>` : '';
      return `<g><title>${esc(x.r)}: ${sinal}${esc(f(x.v))}</title><rect x="${px}" y="${top}" width="${bw}" height="${alt}" rx="4" fill="${cor(x.t)}"/>${lig}
      <text x="${px + bw / 2}" y="${top - 6}" text-anchor="middle" class="vt forte">${sinal}${nf(x.v)}</text>
      <text x="${px + bw / 2}" y="${H - b + 14}" text-anchor="middle" class="vt suave">${esc(x.r.split(' ')[0])}</text><text x="${px + bw / 2}" y="${H - b + 26}" text-anchor="middle" class="vt suave">${esc(x.r.split(' ').slice(1).join(' '))}</text></g>`; }).join('')}</svg>`;
}

// rosca: partes de um todo (poucas fatias). fatias: [rótulo, valor, cor]
function gRosca(fatias, f = t1, centro = '') {
  const tot = soma(fatias, x => x[1]) || 1, R = 62, C = 2 * Math.PI * R; let off = 0;
  const arcos = fatias.filter(x => x[1] > 0).map(([r, v, c]) => { const len = v / tot * C, s = `<circle r="${R}" cx="80" cy="80" fill="none" stroke="${c}" stroke-width="26" stroke-dasharray="${Math.max(0, len - 2)} ${C - Math.max(0, len - 2)}" stroke-dashoffset="${-off}" transform="rotate(-90 80 80)"><title>${esc(r)}: ${esc(f(v))} (${fmt(v / tot * 100)}%)</title></circle>`; off += len; return s; }).join('');
  return `<div class="rosca"><svg viewBox="0 0 160 160" width="160" height="160" role="img" aria-label="Partes do todo">${arcos}<text x="80" y="76" text-anchor="middle" class="vt forte">${esc(centro)}</text><text x="80" y="92" text-anchor="middle" class="vt suave">no total</text></svg>
    <ul class="rleg">${fatias.filter(x => x[1] > 0).map(([r, v, c]) => `<li><i style="background:${c}"></i><span>${esc(r)}</span><b>${fmt(v / tot * 100)}%</b><small>${esc(f(v))}</small></li>`).join('')}</ul></div>`;
}

// dispersão: cada ponto é um cliente ou um pedido. pontos: [x, y, rótulo]; rotular: quantos pontos levam o nome
function gDispersao(pontos, { fx, fy, nx, ny, rotular = 4 }) {
  const W = largura(false), H = 250, e = 44, d = 16, b = 38, mx = Math.max(1, ...pontos.map(p => p[0])) * 1.06, my = Math.max(1, ...pontos.map(p => p[1])) * 1.1;
  const x = v => e + v / mx * (W - e - d), y = v => H - b - v / my * (H - b - 14);
  const nomes = [...pontos].sort((a, b) => b[1] - a[1]).slice(0, rotular);
  const ticks = [0, .5, 1];
  return `<svg class="gsvg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Dispersão">
    ${ticks.map(t => `<line x1="${e}" y1="${y(my * t / 1.1)}" x2="${W - d}" y2="${y(my * t / 1.1)}" class="${t ? 'grade' : 'eixo'}"/><text x="${e - 6}" y="${y(my * t / 1.1) + 4}" text-anchor="end" class="vt suave">${ny(my * t / 1.1)}</text>`).join('')}
    ${ticks.map(t => `<text x="${x(mx * t / 1.06)}" y="${H - b + 16}" text-anchor="middle" class="vt suave">${nx(mx * t / 1.06)}</text>`).join('')}
    <text x="${(W + e) / 2}" y="${H - 4}" text-anchor="middle" class="vt">${esc(fx)}</text>
    <text transform="translate(12 ${(H - b) / 2}) rotate(-90)" text-anchor="middle" class="vt">${esc(fy)}</text>
    ${pontos.map(p => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="4.5" fill="${COR_B}" fill-opacity=".6" stroke="#fff" stroke-width="1.5"><title>${esc(p[2])}: ${nx(p[0])} · ${ny(p[1])}</title></circle>`).join('')}
    ${nomes.map(p => { const dir = x(p[0]) > W - 100; return `<text x="${x(p[0]) + (dir ? -9 : 9)}" y="${y(p[1]) + 4}" text-anchor="${dir ? 'end' : 'start'}" class="vt forte">${esc(p[2].slice(0, 14))}</text>`; }).join('')}</svg>`;
}

// mapa de calor: semanas nas linhas, dias da semana nas colunas
function gCalor(semanas, matriz) {
  const dias = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], m = Math.max(1, ...matriz.flat());
  const usa = dias.map((_, c) => matriz.some(l => l[c] > 0));
  const colunas = dias.map((_, c) => c).filter(c => c < 5 || usa[c]);
  return `<div class="calor" style="grid-template-columns:48px repeat(${colunas.length},1fr)"><span></span>${colunas.map(c => `<span class="ch">${dias[c]}</span>`).join('')}
    ${semanas.map((s, r) => `<span class="cr">${s}</span>${colunas.map(c => { const v = matriz[r][c]; return `<span class="cc" title="${dias[c]}, semana de ${s}: ${t1(v)}" style="background:rgba(184,66,18,${v ? .1 + .8 * v / m : 0})${v / m > .55 ? ';color:#fff' : ''}">${v && !estreito() ? nt(v) : ''}</span>`; }).join('')}`).join('')}</div>`;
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
  const kp = i => kgProg(i) || 0;
  const kgFeito = soma(feitas, kgReal), kgPed = soma(ped, kp), kgAberto = soma(todos.filter(aberta), kp);

  // semanas do período
  const semanas = []; for (let s = segDe(de); s <= h; s = somaDias(s, 7)) semanas.push(s);
  const naSemana = (l, campo, s) => l.filter(i => i[campo] >= s && i[campo] < somaDias(s, 7));
  const entrou = semanas.map(s => soma(naSemana(ped, 'dataPedido', s), kp));
  const saiu = semanas.map(s => soma(naSemana(feitas, 'dataFim', s), kgReal));
  const porMaq = m => semanas.map(s => soma(naSemana(feitas.filter(i => i.maquina === m), 'dataFim', s), kgReal));
  const rotulos = semanas.map(rot);

  // fila aberta ao fim de cada semana (pedido já entrou e ainda não tinha ficado pronto)
  const abertaEm = (i, d) => i.dataPedido && i.dataPedido <= d && (i.status !== 'produzido' || (i.dataFim && i.dataFim > d));
  const filaSem = semanas.map(s => { const fim = somaDias(s, 6) > h ? h : somaDias(s, 6); return soma(todos.filter(i => abertaEm(i, fim)), kp); });

  // cascata: fila no início + o que entrou − o que saiu = fila hoje
  const filaIni = soma(todos.filter(i => abertaEm(i, somaDias(de, -1))), kp), filaHoje = kgAberto;
  const saiuMaq = m => soma(feitas.filter(i => i.maquina === m), kgReal);
  const ajuste = filaHoje - (filaIni + soma(ped, kp) - saiuMaq('120') - saiuMaq('75'));   // ordens sem data de pedido, pedidos antigos e diferença entre kg programado e kg bom
  const cascata = [['Fila no início', filaIni, 'total'], ['Pedidos que entraram', soma(ped, kp), 'mais'], ['Saiu 120 mm', saiuMaq('120'), 'menos'], ['Saiu 75 mm', saiuMaq('75'), 'menos'], ...(Math.abs(ajuste) >= 100 ? [['Outros ajustes', Math.abs(ajuste), ajuste > 0 ? 'mais' : 'menos']] : []), ['Fila hoje', filaHoje, 'total']];

  // produção por dia da semana (semanas nas linhas)
  const calor = semanas.map(s => [0, 1, 2, 3, 4, 5, 6].map(c => soma(feitas.filter(i => i.dataFim === somaDias(s, c)), kgReal)));

  // clientes
  const cli = {}; for (const i of ped) { const c = i.cliente || 'sem cliente'; (cli[c] ||= { kg: 0, ped: new Set() }).kg += kp(i); cli[c].ped.add(chavePed(i)); }
  const ranking = Object.entries(cli).sort((a, b) => b[1].kg - a[1].kg);
  const top5 = soma(ranking.slice(0, 5), x => x[1].kg), nClientes = ranking.length;
  const temHistorico = primeiro <= somaDias(de, -30), comparavel = !!antDe && primeiro <= antDe;
  const antes = new Set(todos.filter(i => i.dataPedido && i.dataPedido < de).map(i => i.cliente));
  const novos = temHistorico ? ranking.filter(([c]) => !antes.has(c)).length : 0;
  const recorrentes = ranking.filter(([, x]) => x.ped.size >= 2).length;

  // pedidos prontos: tamanho do pedido × dias até ficar pronto
  const grupos = {}; for (const i of todos) (grupos[chavePed(i)] ||= []).push(i);
  const prontos = Object.entries(grupos).map(([k, l]) => ({ k, l, cli: l[0].cliente || k, ini: l.map(i => i.dataPedido).filter(Boolean).sort()[0], fim: l.every(i => i.status === 'produzido' && i.dataFim) ? l.map(i => i.dataFim).sort().at(-1) : null }))
    .filter(p => p.fim && p.ini && p.fim >= de && p.fim <= h).map(p => ({ ...p, kg: soma(p.l, kp), d: dias(p.ini, p.fim) })).filter(p => p.d >= 0);
  const pequenos = prontos.filter(p => p.kg <= 1000).map(p => p.d), grandes = prontos.filter(p => p.kg > 1000).map(p => p.d);

  // prazo: do pedido até ficar pronto, ordem a ordem
  const prazos = feitas.filter(i => i.dataPedido).map(i => dias(i.dataPedido, i.dataFim)).filter(d => d != null && d >= 0);
  const faixas = [['Até 3 dias', 0, 3], ['4 a 7 dias', 4, 7], ['8 a 14 dias', 8, 14], ['15 a 30 dias', 15, 30], ['Mais de 30 dias', 31, 1e9]]
    .map(([r, a, b]) => { const n = prazos.filter(d => d >= a && d <= b).length; return [r, n, prazos.length ? fmt(n / prazos.length * 100) + '%' : '']; });
  const med = mediana(prazos);

  // atraso: dia em que ficou pronta contra o dia programado (só ordens com baixa na Torre: nas importadas do Trello a data prometida foi sobrescrita)
  const comData = feitas.filter(i => i.data && i.feitoPor), dif = i => dias(i.data, i.dataFim);
  const tarde = comData.filter(i => dif(i) > 0), noPrazo = comData.filter(i => dif(i) <= 0);
  const pctPrazo = comData.length ? noPrazo.length / comData.length * 100 : null;
  const faixasAtraso = [['No dia ou antes', -1e9, 0], ['1 a 2 dias', 1, 2], ['3 a 7 dias', 3, 7], ['8 a 14 dias', 8, 14], ['Mais de 14 dias', 15, 1e9]]
    .map(([r, a, b]) => { const n = comData.filter(i => dif(i) >= a && dif(i) <= b).length; return [r, n, comData.length ? fmt(n / comData.length * 100) + '%' : '']; });
  const atrasoPorSem = semanas.map(s => naSemana(tarde, 'dataFim', s).length);
  const maqPrazo = MAQS.map(m => { const l = comData.filter(i => i.maquina === m), ok = l.filter(i => dif(i) <= 0).length; return [m + ' mm', l.length ? ok / l.length * 100 : 0, `${ok} de ${l.length}`]; });
  const emAtraso = todos.filter(atrasada), kgAtraso = soma(emAtraso, kp), emAtrasoN = emAtraso.length;
  const atrCli = {}; for (const i of emAtraso) { const c = i.cliente || 'sem cliente'; (atrCli[c] ||= { kg: 0, n: 0, dias: 0 }); atrCli[c].kg += kp(i); atrCli[c].n++; atrCli[c].dias = Math.max(atrCli[c].dias, dias(i.data, h)); }
  const rankAtraso = Object.entries(atrCli).sort((a, b) => b[1].dias - a[1].dias || b[1].kg - a[1].kg).slice(0, 8);
  const idadeAberta = [['1 a 2 dias', 1, 2], ['3 a 7 dias', 3, 7], ['8 a 14 dias', 8, 14], ['Mais de 14 dias', 15, 1e9]].map(([r, a, b]) => { const l = emAtraso.filter(i => dias(i.data, h) >= a && dias(i.data, h) <= b); return [r, l.length, t1(soma(l, kp))]; });
  const mediaAtraso = tarde.length ? soma(tarde, dif) / tarde.length : 0;

  // o que mais sai
  const larg = {}; for (const i of ped) { const k = i.largura ? fmt(i.largura, 1) + ' m' : 'sem largura'; larg[k] = (larg[k] || 0) + kp(i); }
  const pag = {}; for (const i of ped) { const k = i.etiqueta || 'Sem etiqueta'; pag[k] = (pag[k] || 0) + kp(i); }
  const fatiasPag = Object.entries(pag).sort((a, b) => (a[0] === 'Sem etiqueta') - (b[0] === 'Sem etiqueta') || b[1] - a[1]).map(([r, v]) => [r, v, r === 'Sem etiqueta' ? COR_G : (COR_ETQ[r] || COR_N)]);
  const kgBob = {}; for (const i of ped) { const k = i.kgBobina ? fmt(i.kgBobina) + ' kg' : '—'; kgBob[k] = (kgBob[k] || 0) + (i.bobinas || 0); }
  const topBob = Object.entries(kgBob).sort((a, b) => b[1] - a[1]).slice(0, 6);

  const sem = (a, b) => `<p class="nota">${a}</p>${b || ''}`;
  const vazio = '<div class="vazio">Sem dados neste período.</div>';
  el.innerHTML = `${topo('Analytics', 'A operação em números')}
    <div class="barra"><span class="nota">Período:</span>${[[30, '30 dias'], [90, '90 dias'], [0, 'Tudo']].map(([n, t]) => `<button class="${Es.dias === n ? 'b' : 's'}" data-es="${n}">${t}</button>`).join('')}<span class="nota">${dBR(de)} a ${dBR(h)}</span></div>
    <div class="kpis cinco">
      ${kpi('Produzido*', t1(kgFeito), 'nada')}${kpi('Pedidos recebidos', fmt(nPed(ped)), 'nenhum')}${kpi('Clientes com pedido', fmt(nClientes), 'nenhum')}
      ${kpi('Prazo programado*', med == null ? null : fmt(med) + ' dias', 'sem dados')}${kpi('Ordens vencidas hoje', fmt(emAtrasoN), 'nenhuma')}${kpi('Fila aberta hoje', t1(kgAberto), 'vazia')}
    </div>
    <p class="nota">* Enquanto a baixa vem do Trello, "produzido" e "prazo" são o que estava programado no cartão (data de criação e de vencimento), não o que foi medido na fábrica. Fila aberta: ${t1(soma(todos.filter(i => aberta(i) && i.data && !agendada(i)), kp))} com data, ${t1(soma(todos.filter(i => aberta(i) && agendada(i)), kp))} agendadas pelo cliente e ${t1(soma(todos.filter(i => aberta(i) && !i.data), kp))} sem data.</p>
    <p class="nota">${comparavel ? [variacao(kgFeito, soma(feitasAnt, kgReal)) && 'Produção: ' + variacao(kgFeito, soma(feitasAnt, kgReal)), variacao(nPed(ped), nPed(pedAnt)) && 'Pedidos: ' + variacao(nPed(ped), nPed(pedAnt))].filter(Boolean).join(' · ') : `Os dados do Trello começam em ${dBR(primeiro)}; por isso ainda não dá para comparar com o período anterior.`}</p>

    <div class="gcols">
    <section class="graf cheia"><h2>${kgPed > kgFeito ? `Entraram ${t1(kgPed - kgFeito)} a mais do que saíram` : `Saíram ${t1(kgFeito - kgPed)} a mais do que entraram`} <small>por semana, em toneladas</small></h2>
      ${sem(`Pedidos: ${t1(kgPed)} · Produzido*: ${t1(kgFeito)}.`, gColunas(rotulos, [{ nome: 'Entrou (pedidos)', cor: COR_B, v: entrou }, { nome: 'Saiu (produzido*)', cor: COR_N, v: saiu }]))}
    </section>
    <section class="graf"><h2>A fila ${filaSem.at(-1) >= filaSem[0] ? 'cresceu' : 'diminuiu'} no período <small>toneladas abertas no fim de cada semana</small></h2>
      ${sem(`De ${t1(filaSem[0])} para ${t1(filaSem.at(-1))}.`, gLinha(rotulos, filaSem))}
    </section>
    <section class="graf"><h2>De onde vem a fila de hoje <small>toneladas</small></h2>
      ${sem(`${t1(filaIni)} já estavam na fila, entraram ${t1(soma(ped, kp))} e saíram ${t1(saiuMaq('120') + saiuMaq('75'))}${Math.abs(ajuste) >= 100 ? `, com ajuste de ${ajuste > 0 ? '+' : '−'}${t1(Math.abs(ajuste))} (ordens sem data de pedido ou antigas)` : ''}: sobram ${t1(filaHoje)}.`, gCascata(cascata))}
    </section>
    <section class="graf cheia"><h2>Produção por semana e por máquina <small>toneladas</small></h2>
      ${sem(`75 mm: ${t1(soma(porMaq('75'), x => x))} · 120 mm: ${t1(soma(porMaq('120'), x => x))}. Última coluna: semana em andamento.`, gColunas(rotulos, [{ nome: '120 mm', cor: COR_B, v: porMaq('120') }, { nome: '75 mm', cor: COR_N, v: porMaq('75') }], true))}
    </section>
    <section class="graf"><h2>Quem mais pede <small>kg no período</small></h2>
      ${sem(`Os 5 maiores respondem por ${kgPed ? fmt(top5 / kgPed * 100) : 0}% do volume (${nClientes} clientes).`,
        gBarras(ranking.slice(0, 10).map(([c, x]) => [c, x.kg, `${x.ped.size} ped.`])))}
    </section>
    <section class="graf"><h2>Prazo programado <small>da criação do cartão até a data de vencimento, por ordem</small></h2>
      ${prazos.length ? sem(`Em metade das ordens, o vencimento do cartão estava a até ${fmt(med)} dias corridos da criação (${prazos.length} ordens prontas no período).`, gBarras(faixas, v => fmt(v) + ' ordens', COR_B)) : vazio}
    </section>
    <section class="graf cheia"><h2>Atraso de entrega <small>dia em que ficou pronta contra o dia programado no cartão</small></h2>
      ${comData.length ? sem(`${fmt(pctPrazo)}% das ordens com baixa na Torre ficaram prontas no dia programado ou antes. ${tarde.length} ficaram prontas depois, com atraso médio de ${fmt(mediaAtraso, 1)} dias. Hoje há ${emAtraso.length} ordens vencidas e ainda abertas (${t1(kgAtraso)}).`, '') : sem(`Hoje há ${emAtraso.length} ordens vencidas e ainda abertas (${t1(kgAtraso)}).`, '<div class="caixa">O atraso das ordens que já saíram ainda não pode ser medido. Na importação do Trello, a data de término foi gravada igual à data do cartão, então a promessa original se perdeu. A medição começa sozinha com as ordens que a fábrica der como prontas aqui na Torre.</div>')}
      <div class="gcols aninhado">
        ${comData.length ? `<div><h3>Ordens prontas com atraso, por semana</h3>${gColunas(rotulos, [{ nome: 'Ordens prontas com atraso', cor: COR_A, v: atrasoPorSem }], false, v => fmt(v) + ' ordens', v => fmt(v))}</div>
        <div><h3>Quanto atrasaram</h3>${gBarras(faixasAtraso, v => fmt(v) + ' ordens', COR_B)}
          <h3>Prontas no dia ou antes, por máquina</h3>${gBarras(maqPrazo, v => fmt(v) + '%', COR_B)}</div>` : ''}
        <div><h3>Vencidas e abertas, há quanto tempo</h3>${emAtraso.length ? gBarras(idadeAberta, v => fmt(v) + ' ordens', COR_B) : '<div class="vazio">Nenhuma ordem vencida.</div>'}</div>
        <div><h3>Vencidas e ainda abertas, por cliente <small>dias de atraso da mais antiga</small></h3>${rankAtraso.length ? gBarras(rankAtraso.map(([c, x]) => [c, x.dias, `${x.n} ord. · ${t1(x.kg)}`]), v => fmt(v) + ' dias') : '<div class="vazio">Nenhuma ordem vencida.</div>'}</div>
      </div>
      <p class="nota">Vencida é a ordem aberta cujo dia programado já passou. Se alguém muda a data da ordem, a idade do atraso recomeça. Pedidos agendados pelo cliente não entram como atraso.</p>
    </section>
    </div>
    <details class="mais"><summary>Mais detalhes (pagamento, clientes, largura e peso da bobina)</summary><div class="gcols">
    <section class="graf"><h2>Etiqueta financeira no Trello <small>parte do volume</small></h2>
      ${sem(`Só ${fmt(soma(ped.filter(i => i.etiqueta), kp) / Math.max(1, kgPed) * 100)}% do volume tem etiqueta no Trello. Quanto mais etiquetado, mais confiável a leitura de caixa.`, gRosca(fatiasPag, t1, t1(kgPed)))}
    </section>
    <section class="graf"><h2>Cada cliente é um ponto <small>quantos pedidos × quantas toneladas</small></h2>
      ${ranking.length ? sem(`${recorrentes} clientes fizeram 2 pedidos ou mais; ${nClientes - recorrentes} fizeram um só. Pontos no alto são os que mais compram; pontos à direita, os que mais voltam.`,
        gDispersao(ranking.map(([c, x]) => [x.ped.size, x.kg, c]), { fx: 'Pedidos no período', fy: 'Toneladas', nx: v => fmt(v), ny: v => nt(v) })) : vazio}
    </section>
    <section class="graf"><h2>Pedido grande demora mais? <small>cada ponto é um pedido pronto</small></h2>
      ${prontos.length > 2 ? sem(`Pedidos até 1 t levaram ${pequenos.length ? fmt(mediana(pequenos)) : '—'} dias (típico); acima de 1 t, ${grandes.length ? fmt(mediana(grandes)) : '—'} dias.`,
        gDispersao(prontos.map(p => [p.kg, p.d, p.cli]), { fx: 'Tamanho do pedido (t)', fy: 'Dias até ficar pronto', nx: v => nt(v), ny: v => fmt(v), rotular: 3 })) : vazio}
    </section>
    <section class="graf"><h2>Largura da lona <small>kg pedidos</small></h2>
      ${sem('Qual largura mais sai, para planejar bobina e matéria-prima.', gBarras(Object.entries(larg).sort((a, b) => b[1] - a[1]).slice(0, 8)))}
    </section>
    <section class="graf"><h2>Peso da bobina <small>bobinas pedidas</small></h2>
      ${sem('Os pesos que mais se repetem nos pedidos.', gBarras(topBob, v => fmt(v) + ' bob.', COR_B))}
    </section>
    </div></details>
    <p class="nota">Pedidos contam pela data em que entraram; produção, pela data em que a ordem foi marcada como pronta. Passe o mouse (ou toque) num ponto ou numa barra para ver o valor.</p>`;
  el.querySelectorAll('[data-es]').forEach(b => b.onclick = () => { Es.dias = +b.dataset.es; localStorage.setItem(CHAVE + '-es', Es.dias); render(); });
};
// refaz os gráficos quando a janela muda de tamanho (eles são desenhados na largura da tela)
let _anTimer;
window.addEventListener('resize', () => { clearTimeout(_anTimer); _anTimer = setTimeout(() => { if (EU && location.hash === '#analytics') render(); }, 300); });
