// Comercial integrado ao PCP: seis abas sobre os mesmos itens do quadro de produção.
const Com = { aba: 'pedidos', ordemMargem: 'total', ordemProd: 'fat', busca: '' };
const entregue = i => !!i.entregaReal;
const inicioDe = i => i.dataInicio || i.inicioPrev;
const terminoDe = i => i.dataFim || i.terminoPrev;
const ltProd = i => dias(inicioDe(i), terminoDe(i));
const ltEntrega = i => dias(i.dataPedido, i.entregaReal);
function situacao(i) {
  if (entregue(i)) return i.dataPrometida && i.entregaReal > i.dataPrometida ? ['atrasado', 'er'] : ['no prazo', 'ok'];
  if (i.dataPrometida && i.dataPrometida < hoje()) return ['atrasado', 'er'];
  return ['em produção', 'al'];
}
const chavePedido = i => i.pedido || i.id;
const distintos = l => new Set(l.map(chavePedido)).size;
function agrupar(l, f) {
  const m = new Map();
  for (const x of l) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return m;
}
function margemKg(p) {
  const c = DB.produtos[p] || {};
  return c.preco != null && c.mp != null && c.transf != null ? c.preco - c.mp - c.transf : null;
}
function margemDosItens(l) {
  const com = l.filter(i => margemKg(produtoDe(i)) != null && kgProg(i));
  return com.length ? soma(com, i => margemKg(produtoDe(i)) * kgProg(i)) : null;
}
function indicadoresComerciais() {
  const fat = DB.itens.filter(i => i.faturado);
  const comValor = fat.filter(i => i.valor != null);
  const bruto = comValor.length ? soma(comValor, i => i.valor) : null;
  const dev = DB.devolucoes.length ? soma(DB.devolucoes, d => d.valor) : null;
  const liq = bruto == null ? null : bruto - (dev || 0);
  const kgFat = soma(comValor, kgProg);
  const aberto = DB.itens.filter(i => !i.faturado && i.valor != null);
  return {
    recebidos: DB.itens.length ? distintos(DB.itens) : null, faturados: fat.length ? distintos(fat) : null,
    bruto, dev, liq, volume: kgFat || null, precoKg: bruto != null ? div(bruto, kgFat) : null,
    ticket: liq != null ? div(liq, distintos(fat)) : null, carteira: aberto.length ? soma(aberto, i => i.valor) : null
  };
}
function cardsComerciais(comVolume) {
  const k = indicadoresComerciais(), r = v => v == null ? null : rs(v);
  return `<div class="kpis">${kpi('Pedidos recebidos', k.recebidos)}${kpi('Pedidos faturados', k.faturados)}${kpi('Faturamento bruto', r(k.bruto))}${kpi('Devoluções e cancelamentos', r(k.dev))}${kpi('Faturamento líquido', r(k.liq))}${comVolume ? kpi('Volume vendido', k.volume == null ? null : kg(k.volume)) : ''}${kpi('Preço médio por kg', r(k.precoKg))}${kpi('Ticket médio', r(k.ticket))}${kpi('Carteira em aberto', r(k.carteira))}</div>`;
}
function novaDevolucao() {
  formulario('Devolução ou cancelamento', [['data', 'Data', 'date'], ['pedido', 'Nº do pedido'], ['cliente', 'Cliente'], ['valor', 'Valor (R$)', 'number'], ['motivo', 'Motivo']], { data: hoje() },
    o => { if (!o.valor) { toast('Informe o valor.'); return false; } DB.devolucoes.push({ id: uid(), ...o }); });
}
function editarCusto(idx) {
  const p = [...agrupar(DB.itens, produtoDe).keys()].sort()[idx];
  formulario('Preço e custos · ' + esc(p), [['preco', 'Preço médio de venda (R$/kg)', 'number'], ['mp', 'Custo de matéria-prima (R$/kg)', 'number'], ['transf', 'Custo de transformação (R$/kg)', 'number'], ['volume', 'Volume vendido em kg (vazio = soma das ordens)', 'number']], DB.produtos[p] || {},
    o => { DB.produtos[p] = o; });
}
function rankingClientes() {
  const fat = DB.itens.filter(i => i.faturado && i.valor != null), total = soma(fat, i => i.valor);
  return [...agrupar(fat, i => i.cliente || 'sem cliente')].map(([c, l]) => {
    const f = soma(l, i => i.valor), n = distintos(l);
    return { c, f, part: div(f, total) * 100, margem: margemDosItens(l), n, ticket: f / n };
  }).sort((a, b) => b.f - a.f);
}
function rankingProdutos() {
  const fat = DB.itens.filter(i => i.faturado && i.valor != null), total = soma(fat, i => i.valor);
  return [...agrupar(fat, produtoDe)].map(([p, l]) => {
    const f = soma(l, i => i.valor), vol = soma(l, kgProg);
    return { p, f, vol, part: div(f, total) * 100, n: distintos(l), precoKg: div(f, vol), margem: margemDosItens(l) };
  });
}

const ABAS_COM = {
  pedidos() {
    const q = Com.busca.toLowerCase();
    const l = DB.itens.filter(i => !q || [i.pedido, i.cliente, produtoDe(i)].join(' ').toLowerCase().includes(q))
      .sort((a, b) => String(b.pedido || '').localeCompare(String(a.pedido || '')));
    return `<div class="barra"><label class="c">Buscar pedido, cliente ou produto<input id="cBusca" value="${esc(Com.busca)}"></label><button class="s" onclick="render()">Filtrar</button><button class="b" onclick="editarItem()">+ Novo pedido</button></div>` +
      tabela(['Pedido', 'Cliente', 'Produto', 'Kg', 'Data do pedido', 'Prometida', 'Máquina', 'Início', 'Término', 'Entrega real', 'LT produção', 'LT entrega', 'Situação', ''],
        l.slice(0, 500).map(i => { const [t, c] = situacao(i), a = ltProd(i), b = ltEntrega(i);
          return [esc(i.pedido || '—'), esc(i.cliente || '—'), esc(produtoDe(i)), kg(kgProg(i)), dBR(i.dataPedido), dBR(i.dataPrometida), i.maquina ? i.maquina + ' mm' : '—', dBR(inicioDe(i)), dBR(terminoDe(i)), dBR(i.entregaReal), a == null ? '—' : a + ' d', b == null ? '—' : b + ' d', `<span class="tag ${c}">${t}</span>`, `<button class="x" onclick="editarItem('${i.id}')">editar</button>`]; }),
        'Nenhum pedido cadastrado.');
  },
  lead() {
    const p = DB.itens.map(ltProd).filter(x => x != null), e = DB.itens.map(ltEntrega).filter(x => x != null);
    const mp = media(p), me = media(e);
    const ent = DB.itens.filter(i => entregue(i) && i.dataPrometida);
    const otif = ent.length ? ent.filter(i => i.entregaReal <= i.dataPrometida && i.completo).length / ent.length * 100 : null;
    const atr = DB.itens.filter(i => situacao(i)[0] === 'atrasado');
    const da = media(atr.map(i => dias(i.dataPrometida, i.entregaReal || hoje())));
    const d = v => v == null ? null : fmt(v, 1) + ' dias';
    const porMes = [...agrupar(DB.itens.filter(i => ltEntrega(i) != null), i => i.entregaReal.slice(0, 7))].sort();
    return `<div class="kpis">${kpi('Lead time médio de produção', d(mp))}${kpi('Lead time médio de entrega', d(me))}${kpi('Lead time total do pedido', mp != null && me != null ? d(mp + me) : null)}${kpi('OTIF', otif == null ? null : pct(otif))}${kpi('Pedidos atrasados', DB.itens.length ? distintos(atr) : null)}${kpi('Média de dias de atraso', d(da))}</div>
      <h2>Lead time por produto</h2>${tabela(['Produto', 'Ordens', 'Média de produção'], [...agrupar(DB.itens.filter(i => ltProd(i) != null), produtoDe)].map(([k, l]) => [esc(k), l.length, d(media(l.map(ltProd)))]))}
      <h2>Lead time de entrega por cliente</h2>${tabela(['Cliente', 'Entregas', 'Média de entrega'], [...agrupar(DB.itens.filter(i => ltEntrega(i) != null), i => i.cliente || 'sem cliente')].map(([k, l]) => [esc(k), l.length, d(media(l.map(ltEntrega)))]))}
      <h2>Lead time médio de entrega por mês</h2>${porMes.length ? graficoLinha(porMes.map(x => x[0].split('-').reverse().join('/')), porMes.map(x => media(x[1].map(ltEntrega))), 'dias') : '<div class="vazio">Aguardando apontamentos</div>'}`;
  },
  capacidade() {
    const c = DB.config, ini = c.periodoIni || hoje(), fim = c.periodoFim || somaDias(hoje(), 30);
    let alertas = '';
    const linhas = ['75', '120'].map(m => {
      const q = c.maquinas[m];
      const l = DB.itens.filter(i => i.maquina === m && i.status !== 'produzido' && (!i.data || i.data <= fim));
      const carga = soma(l, i => Math.max(0, (kgProg(i) || 0) - (i.kgFeito || 0)));
      const produtos = new Set(l.map(produtoDe)).size;
      const perda = produtos * ((q.setup || 0) + (q.troca || 0));
      const liq = q.horas != null ? Math.max(0, q.horas - perda) : null;
      const disp = liq != null && q.kgh != null ? liq * q.kgh : null;
      const oc = disp ? carga / disp * 100 : (disp === 0 && carga ? Infinity : null);
      if (oc > 100) alertas += `<div class="aviso">Sobrecarga na ${esc(q.nome)}: a carga comprometida passa da capacidade do período.</div>`;
      const campo = (k, v) => `<input type="number" step="any" value="${v ?? ''}" onchange="DB.config.maquinas['${m}'].${k}=num(this.value);salvar();render()">`;
      return [esc(q.nome), campo('kgh', q.kgh), campo('horas', q.horas), campo('setup', q.setup), campo('troca', q.troca), produtos, liq == null ? '—' : fmt(liq, 1) + ' h', kg(disp), kg(carga), kg(disp == null ? null : disp - carga), oc == null ? '—' : isFinite(oc) ? pct(oc) : 'acima de 100%', campo('meta', q.meta)];
    });
    return `<div class="barra"><label class="c">Período de<input type="date" value="${ini}" onchange="DB.config.periodoIni=this.value;salvar();render()"></label><label class="c">até<input type="date" value="${fim}" onchange="DB.config.periodoFim=this.value;salvar();render()"></label></div>${alertas}
      ${tabela(['Máquina', 'Capacidade nominal (kg/h)', 'Horas disponíveis', 'Setup por produto (h)', 'Troca de cor por produto (h)', 'Produtos na fila', 'Horas líquidas', 'Capacidade disponível', 'Carga comprometida', 'Saldo', 'Ocupação', 'Meta diária (kg)'], linhas)}
      <p class="nota">Carga = ordens ainda não produzidas, sem dia ou programadas até o fim do período. Horas líquidas = horas disponíveis − (setup + troca de cor) × produtos diferentes na fila. A meta diária acende o semáforo no quadro do dia.</p>`;
  },
  margem() {
    const prods = [...agrupar(DB.itens, produtoDe)].sort((a, b) => a[0].localeCompare(b[0]));
    const l = prods.map(([p, itens], idx) => {
      const c = DB.produtos[p] || {}, mk = margemKg(p), vol = c.volume ?? (soma(itens, kgProg) || null);
      return { p, idx, c, mk, vol, mp: mk != null ? div(mk, c.preco) * 100 : null, tot: mk != null && vol != null ? mk * vol : null };
    }).sort((a, b) => Com.ordemMargem === 'total' ? (b.tot ?? -Infinity) - (a.tot ?? -Infinity) : (b.mp ?? -Infinity) - (a.mp ?? -Infinity));
    return `<div class="barra"><label class="c">Ordenar por<select onchange="Com.ordemMargem=this.value;render()"><option value="total" ${Com.ordemMargem === 'total' ? 'selected' : ''}>Margem total (R$)</option><option value="pct" ${Com.ordemMargem === 'pct' ? 'selected' : ''}>Margem (%)</option></select></label></div>` +
      tabela(['Produto', 'Preço R$/kg', 'Matéria-prima R$/kg', 'Transformação R$/kg', 'Volume', 'Margem R$/kg', 'Margem %', 'Margem total', ''],
        l.map(x => [esc(x.p), rs(x.c.preco), rs(x.c.mp), rs(x.c.transf), kg(x.vol), rs(x.mk), pct(x.mp), rs(x.tot), `<button class="s" onclick="editarCusto(${x.idx})">informar custos</button>`]),
        'Os produtos aparecem aqui assim que houver ordens cadastradas.') +
      `<p class="nota">A margem é uma estimativa baseada nos custos lançados e não substitui a apuração contábil, que deve ser conferida com o contador responsável.</p>`;
  },
  rankings() {
    const o = Com.ordemProd, p = rankingProdutos().sort((a, b) => (b[o] ?? -Infinity) - (a[o] ?? -Infinity));
    const porFat = [...p].sort((a, b) => b.f - a.f); let acc = 0; const tot = soma(porFat, x => x.f);
    const abc = porFat.map(x => { const antes = acc / tot; acc += x.f; return [esc(x.p), rs(x.f), pct(acc / tot * 100), `<span class="tag ${antes < .8 ? 'ok' : antes < .95 ? 'al' : 'er'}">${antes < .8 ? 'A' : antes < .95 ? 'B' : 'C'}</span>`]; });
    const msg = 'Aguardando dados de vendas (itens marcados como faturados e com valor).';
    return `<div class="barra"><label class="c">Ordenar produtos por<select onchange="Com.ordemProd=this.value;render()">${[['vol', 'Volume'], ['f', 'Faturamento'], ['margem', 'Margem']].map(([k, t]) => `<option value="${k}" ${k === o ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <h2>Produtos mais vendidos</h2>${tabela(['Produto', 'Volume', 'Faturamento', 'Participação', 'Pedidos', 'Margem'], p.map(x => [esc(x.p), kg(x.vol), rs(x.f), pct(x.part), x.n, rs(x.margem)]), msg)}
      <h2>Clientes</h2>${tabela(['Cliente', 'Faturamento', 'Participação', 'Margem bruta', 'Pedidos', 'Ticket médio'], rankingClientes().map(x => [esc(x.c), rs(x.f), pct(x.part), rs(x.margem), x.n, rs(x.ticket)]), msg)}
      <h2>Curva ABC (A até 80% do faturamento, B até 95%, C o restante)</h2>${tabela(['Produto', 'Faturamento', 'Acumulado', 'Faixa'], abc, msg)}
      <h2>Faturamento por produto</h2>${porFat.length ? graficoBarras(porFat.slice(0, 15).map(x => x.p.replace('Lona ', '')), [{ nome: 'Faturamento (R$)', cor: '#d9531e', v: porFat.slice(0, 15).map(x => x.f) }]) : `<div class="vazio">${msg}</div>`}`;
  },
  indicadores() {
    return cardsComerciais(false) + `<p class="nota">Faturamento líquido = bruto − devoluções. Ticket médio = líquido ÷ pedidos faturados. Lead times, ocupação e indicadores só ficam corretos se as datas e as capacidades do PCP forem mantidas atualizadas.</p>`;
  }
};
TELAS.comercial = el => {
  el.innerHTML = topo('<a href="#pedidos">← Pedidos</a> · Análises', 'Do pedido à entrega, numa linha só') + abas([['pedidos', 'Pedidos e Entregas'], ['lead', 'Lead Times'], ['capacidade', 'Capacidade x Demanda'], ['margem', 'Margem por Produto'], ['rankings', 'Produtos e Clientes Mais Vendidos'], ['indicadores', 'Indicadores Comerciais']], Com.aba, k => { Com.aba = k; render(); }) + ABAS_COM[Com.aba]();
  const b = $('#cBusca');
  if (b) b.onchange = () => { Com.busca = b.value; render(); };
};
