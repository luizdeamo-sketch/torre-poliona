// Relatórios: folhas prontas para ler na tela, imprimir ou copiar e mandar. Tudo sai das mesmas ordens (DB.itens) das outras telas.
const Rel = { qual: localStorage.getItem(CHAVE + '-rel') || 'fila', dias: 7, periodo: 30 };
const REL_LISTA = [
  ['fila', 'Fila das máquinas', 'O que roda nos próximos dias, em cada extrusora, com a data prevista de sair.'],
  ['avisar', 'Clientes para avisar', 'Pedidos atrasados ou sem data, com a mensagem pronta para copiar.'],
  ['producao', 'Produção do período', 'Quanto saiu de cada máquina, refugo e dias parados.'],
  ['materia', 'Matéria-prima', 'Saldo, o que a fila consome por semana, até quando dá e o que falta comprar de cada material.'],
  ['semana', 'Resumo da semana', 'Uma folha só para a reunião: o que saiu, o que sai, o que preocupa.']
];
const relTxt = [];   // linhas de texto da folha aberta, para o botão Copiar
const relLinha = t => { relTxt.push(t); return t; };

function relFila() {
  const h = hoje(), ate = somaDias(h, Rel.dias);
  let o = `<p class="nota">Ordens programadas até ${dBR(ate)}. A data "sai" é calculada: as ordens rodam na sequência, no ritmo de cada máquina.</p>`;
  relLinha(`Fila das máquinas até ${dBR(ate)} (emitido em ${dBR(h)})`);
  for (const m of MAQS) {
    const sai = saidas(m);
    const l = DB.itens.filter(i => i.maquina === m && aberta(i) && i.data && i.data <= ate).sort((a, b) => a.data.localeCompare(b.data) || porPos(a, b));
    const tot = soma(l, kgProg);
    o += `<h2>Extrusora ${m} mm <small>${l.length} ordens · ${t1(tot)}</small></h2>`;
    relLinha(`\nExtrusora ${m} mm: ${l.length} ordens, ${t1(tot)}`);
    o += tabela(['Dia', 'Pedido', 'Cliente', 'Produto', 'Kg', 'Sai'], l.map(i => {
      relLinha(`${dBR(i.data)} | ${i.pedido || 's/ nº'} | ${i.cliente || '—'} | ${produtoDe(i)} | ${kg(kgProg(i))} | sai ${dBR(sai.get(i.id))}`);
      return [dBR(i.data), esc(i.pedido || '—'), esc(i.cliente || '—'), esc(produtoDe(i)), kg(kgProg(i)), dBR(sai.get(i.id))];
    }), 'Nada programado neste período.');
  }
  return o;
}

function relAvisar() {
  const todos = montarPedidos().filter(p => p.ab && (p.atrasado || p.semData || p.passa));
  const motivo = p => p.atrasado ? 'passou do dia' : p.passa ? 'previsão passa da promessa' : 'sem data';
  todos.sort((a, b) => (b.atrasado - a.atrasado) || (a.sai || '9').localeCompare(b.sai || '9'));
  relLinha(`Clientes para avisar (emitido em ${dBR(hoje())}): ${todos.length} pedidos`);
  return `<p class="nota">${todos.length} pedidos em aberto precisam de uma palavra com o cliente. Clique na mensagem para copiar.</p>` +
    tabela(['Pedido', 'Cliente', 'Motivo', 'Sai', 'Mensagem pronta'], todos.map(p => {
      relLinha(`${p.num} | ${p.cliente} | ${motivo(p)} | sai ${dBR(p.sai)}`);
      return [esc(p.num), esc(p.cliente), motivo(p), dBR(p.sai), `<button class="x" data-copia="${esc(respostaCliente(p))}">Copiar mensagem</button>`];
    }), 'Nenhum pedido precisa de aviso. 🎉');
}

function relProducao() {
  const h = hoje(), de = somaDias(h, -Rel.periodo);
  const feitas = DB.itens.filter(i => i.status === 'produzido' && i.dataFim && i.dataFim >= de && i.dataFim <= h);
  relLinha(`Produção dos últimos ${Rel.periodo} dias (de ${dBR(de)} a ${dBR(h)})`);
  const linhas = MAQS.map(m => {
    const l = feitas.filter(i => i.maquina === m), dias = new Set(l.map(i => i.dataFim)).size;
    const boa = soma(l, i => i.kgBoa ?? kgProg(i)), ref = soma(l, i => i.refugo), medido = l.some(i => i.refugo != null);
    const par = DB.paradas.filter(p => p.maquina === m && p.diaTodo && p.data >= de && p.data <= h).length;
    relLinha(`${m} mm: ${l.length} ordens, ${kg(boa)} bons, refugo ${medido ? kg(ref) : 'não medido'}, ${dias} dias rodando, ${par} dias parados`);
    return [`${m} mm`, l.length, kg(boa), medido ? kg(ref) : 'não medido', medido ? pct(boa + ref ? ref / (boa + ref) * 100 : null) : '—', dias, dias ? kg(Math.round(boa / dias)) : '—', par];
  });
  const porDia = {};
  for (const i of feitas) porDia[i.dataFim] = (porDia[i.dataFim] || 0) + (i.kgBoa ?? kgProg(i) ?? 0);
  const dias = Object.entries(porDia).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 15);
  return `<div class="barra"><span class="nota">Período:</span>${[7, 30, 90].map(n => `<button class="${Rel.periodo === n ? 'b' : 's'}" data-rp="${n}">${n} dias</button>`).join('')}</div>` +
    tabela(['Máquina', 'Ordens prontas', 'Kg bons', 'Refugo', '% refugo', 'Dias rodando', 'Média por dia', 'Dias parados'], linhas) +
    `<h2>Últimos dias com produção</h2>` + tabela(['Dia', 'Kg bons'], dias.map(([d, k]) => [dBR(d), kg(Math.round(k))]), 'Nenhuma ordem foi marcada como pronta neste período.');
}

function relMateria() {
  const r = materiaPrima(), h = hoje();
  relLinha(`Matéria-prima (emitido em ${dBR(h)})`);
  if (!r) return '<div class="caixa">Ainda não dá para calcular. Informe o saldo de matéria-prima na Fábrica (botão "Informar o saldo") e confira se as duas máquinas têm capacidade.</div>';
  const cheg = soma(r.chegadas, x => x.kg), falta = r.falta;
  const semanas = [];
  for (let s = 0; s < 8; s++) {
    const ini = somaDias(h, s * 7), fim = somaDias(ini, 6);
    const k = soma(MAQS, m => soma(Object.entries(cargaPorDia(m)).filter(([d]) => d >= ini && d <= fim), ([, v]) => v));
    if (k) semanas.push([`${dBR(ini).slice(0, 5)} a ${dBR(fim).slice(0, 5)}`, k]);
  }
  const linhas = [
    ['Saldo hoje', t1(r.saldo) + (r.em === h ? ' (contado hoje)' : ` (contados ${t1(r.informado)} em ${dBR(r.em)}, menos o que rodou desde então)`)],
    ['Já comprado, a chegar', cheg ? r.chegadas.map(x => `${t1(x.kg)} em ${dBR(x.data)}`).join(' · ') : 'nada'],
    ['A fila inteira pede', t1(r.total)],
    ['Acaba em', r.acaba ? (r.acaba === h ? 'hoje' : dCurto(r.acaba)) : 'dá para a fila inteira'],
    ['Falta comprar', falta ? t1(falta) : 'nada']
  ];
  linhas.forEach(([a, b]) => relLinha(`${a}: ${b}`));
  let o = `<div class="material ${r.acaba ? 'alerta' : ''}"><span>${r.acaba ? `<b class="ruim">A matéria-prima acaba ${r.acaba === h ? 'hoje' : dCurto(r.acaba)}.</b> Faltam ${t1(falta)} para a fila inteira.` : `<b>A matéria-prima dá para a fila inteira.</b>`}</span></div>`;
  o += tabela(['Assunto', 'Situação'], linhas.map(([a, b]) => [a, `<b>${esc(b)}</b>`]));
  o += `<h2>Quanto de cada material a fila pede <small>pela mistura da fábrica</small></h2>` + tabela(['Material', 'A fila pede', 'Falta comprar'], FABRICA.mistura.map(([n, p]) => {
    relLinha(`${n}: pede ${t1(r.total * p)}, falta ${t1(falta * p)}`);
    return [esc(n), t1(r.total * p), falta ? `<b>${t1(falta * p)}</b>` : '—'];
  }));
  o += `<h2>O que a fila consome por semana</h2>` + tabela(['Semana', 'Material que a fila consome'], semanas.map(([s, k]) => { relLinha(`${s}: ${t1(k)}`); return [s, t1(k)]; }), 'Nada programado.');
  o += '<p class="nota">Cálculo: a fila inteira, rodando no ritmo de cada máquina, contra o saldo informado mais as cargas já compradas. O material é igual ao que vira lona (a Torre ainda não separa a apara que volta). A mistura vem das regras da fábrica explicadas pelo Rafael.</p>';
  return o;
}

function relSemana() {
  const h = hoje(), seg = somaDias(h, -((new Date(h + 'T12:00').getDay() + 6) % 7)), dom = somaDias(seg, 6), pass = somaDias(seg, -7);
  const feitas = DB.itens.filter(i => i.status === 'produzido' && i.dataFim >= seg && i.dataFim <= h);
  const ant = DB.itens.filter(i => i.status === 'produzido' && i.dataFim >= pass && i.dataFim < seg);
  const peds = montarPedidos();
  const saem = peds.filter(p => p.ab && p.sai && p.sai <= dom).length, atras = peds.filter(p => p.atrasado).length, sem = peds.filter(p => p.ab && p.semData).length;
  const risco = MAQS.reduce((s, m) => s + agendadasEmRisco(m), 0);
  const filaM = MAQS.map(m => { const f = previsao(m); return f.fim ? `${m} mm: fila até ${dBR(f.fim)}` : `${m} mm: ${f.total ? t1(f.total) + ' na fila' : 'sem fila programada'}`; }); // mesma conta da Fábrica
  const mp = typeof planoMaterial === 'function' && DB.config.material ? DB.config.material : null;
  const linhas = [
    ['Já saiu esta semana', kg(Math.round(soma(feitas, i => i.kgBoa ?? kgProg(i)))) + ` em ${feitas.length} ordens`],
    ['Semana passada', kg(Math.round(soma(ant, i => i.kgBoa ?? kgProg(i)))) + ` em ${ant.length} ordens`],
    ['Pedidos que saem até domingo', saem],
    ['Pedidos que passaram do dia', atras],
    ['Pedidos sem data', sem],
    ['Pedidos agendados em risco', risco ? kg(risco) : 'nenhum'],
    ['Fila', filaM.join(' · ')],
    ['Matéria-prima', mp ? `contada em ${dBR(mp.em)}: ${t1(mp.kg)}` : 'saldo ainda não informado']
  ];
  relLinha(`Resumo da semana de ${dBR(seg)} (emitido em ${dBR(h)})`);
  linhas.forEach(([a, b]) => relLinha(`${a}: ${b}`));
  return tabela(['Assunto', 'Situação'], linhas.map(([a, b]) => [a, `<b>${esc(String(b))}</b>`]));
}

TELAS.relatorios = el => {
  if (!REL_LISTA.some(r => r[0] === Rel.qual)) Rel.qual = 'fila';
  relTxt.length = 0;
  const atual = REL_LISTA.find(r => r[0] === Rel.qual);
  const corpo = { fila: relFila, avisar: relAvisar, producao: relProducao, materia: relMateria, semana: relSemana }[Rel.qual]();
  el.innerHTML = `${topo('Relatórios', atual[1])}
    <div class="relescolha">${REL_LISTA.map(([k, t, d]) => `<button class="${k === Rel.qual ? 'on' : ''}" data-rel="${k}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
    ${Rel.qual === 'fila' ? `<div class="barra"><span class="nota">Mostrar:</span>${[3, 7, 14, 30].map(n => `<button class="${Rel.dias === n ? 'b' : 's'}" data-rd="${n}">${n} dias</button>`).join('')}</div>` : ''}
    <div class="folha-rel" id="folhaRel">${corpo}</div>
    <div class="barra nao-imprime"><button class="b" id="relImprimir">Imprimir ou salvar em PDF</button><button class="s" id="relCopiar">Copiar o texto</button></div>`;
  el.querySelectorAll('[data-rel]').forEach(b => b.onclick = () => { Rel.qual = b.dataset.rel; localStorage.setItem(CHAVE + '-rel', Rel.qual); render(); });
  el.querySelectorAll('[data-rd]').forEach(b => b.onclick = () => { Rel.dias = +b.dataset.rd; render(); });
  el.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => { Rel.periodo = +b.dataset.rp; render(); });
  el.querySelectorAll('[data-copia]').forEach(b => b.onclick = () => navigator.clipboard.writeText(b.dataset.copia).then(() => toast('Mensagem copiada.'), () => toast('Não consegui copiar.')));
  $('#relImprimir').onclick = () => { uso('relatorio', Rel.qual, { acao: 'imprimir' }); window.print(); };
  $('#relCopiar').onclick = () => navigator.clipboard.writeText(relTxt.join('\n')).then(() => { uso('relatorio', Rel.qual, { acao: 'copiar' }); toast('Texto copiado.'); }, () => toast('Não consegui copiar.'));
  uso('relatorio', Rel.qual, { acao: 'abriu' });
};
