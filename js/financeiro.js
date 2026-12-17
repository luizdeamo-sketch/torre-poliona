// Visão financeira e comercial: Comercial, Fluxo de Caixa, DRE, Balanço, Caixa Passado, Caixa Projetado.
const Fin = { aba: 'comercial', visao: 'mensal', dreMes: hoje().slice(0, 7), dreVisao: 'mensal', balMes: hoje().slice(0, 7), ano: hoje().slice(0, 4) };

function novoCliente() {
  formulario('Novo cliente', [['nome', 'Nome'], ['cnpj', 'CNPJ'], ['cidade', 'Cidade / UF'], ['contato', 'Contato'], ['telefone', 'Telefone']], {},
    o => { if (!o.nome) { toast('Informe o nome do cliente.'); return false; } DB.clientes.push({ id: uid(), ...o }); });
}
function lancamento(id) {
  const x = DB.lancamentos.find(l => l.id === id);
  formulario(x ? 'Editar lançamento' : 'Novo lançamento', [['data', 'Data', 'date'], ['tipo', 'Tipo', 'select', ['entrada', 'saída']], ['categoria', 'Categoria'], ['descricao', 'Descrição'], ['valor', 'Valor (R$)', 'number'], ['situacao', 'Situação', 'select', ['realizado', 'previsto']]],
    x || { data: hoje() }, o => {
      if (!o.data || !(o.valor > 0)) { toast('Informe a data e um valor maior que zero.'); return false; }
      if (x) Object.assign(x, o); else DB.lancamentos.push({ id: uid(), ...o });
    });
}
function conta(id) {
  const x = DB.contas.find(c => c.id === id);
  formulario(x ? 'Editar conta' : 'Nova conta futura', [['tipo', 'Tipo', 'select', ['a receber', 'a pagar']], ['vencimento', 'Vencimento', 'date'], ['descricao', 'Descrição'], ['parte', 'Fornecedor ou cliente'], ['valor', 'Valor (R$)', 'number'], ['situacao', 'Situação', 'select', ['em aberto', 'vencida', 'paga']]],
    x || { vencimento: hoje() }, o => {
      if (!o.vencimento || !(o.valor > 0)) { toast('Informe o vencimento e um valor maior que zero.'); return false; }
      if (x) Object.assign(x, o); else DB.contas.push({ id: uid(), ...o });
    });
}
function apagar(lista, id) {
  if (!confirm('Excluir este registro? Não dá para desfazer.')) return;
  DB[lista] = DB[lista].filter(x => x.id !== id); salvar(); render();
}
function chavePeriodo(d, v) {
  if (v === 'diaria') return d;
  if (v === 'mensal') return d.slice(0, 7);
  const x = new Date(d + 'T12:00'); return somaDias(d, -((x.getDay() + 6) % 7));
}
const rotPeriodo = (k, v) => v === 'mensal' ? MESES[+k.slice(5) - 1] + '/' + k.slice(2, 4) : v === 'semanal' ? 'sem. ' + dBR(k).slice(0, 5) : dBR(k);

const DRE_LINHAS = [
  ['receita', 'Receita bruta'], ['impostos', '(−) Impostos sobre vendas'], ['=liquida', 'Receita líquida'],
  ['cpv', '(−) Custo dos produtos vendidos'], ['=bruto', 'Lucro bruto'], ['%bruto', 'Margem bruta'],
  ['despesas', '(−) Despesas operacionais'], ['=ebitda', 'EBITDA'], ['%ebitda', 'Margem EBITDA'],
  ['depreciacao', '(−) Depreciação e amortização'], ['=ebit', 'Resultado operacional (EBIT)'],
  ['financeiro', '(+/−) Resultado financeiro'], ['=lair', 'Resultado antes do IRPJ e CSLL'],
  ['ir', '(−) IRPJ e CSLL'], ['=lucro', 'Lucro líquido'], ['%lucro', 'Margem líquida']
];
function calcDRE(meses) {
  const usados = meses.map(m => DB.dre[m]).filter(Boolean);
  if (!usados.length) return null;
  const g = k => soma(usados, x => x[k]);
  const r = {}; ['receita', 'impostos', 'cpv', 'despesas', 'depreciacao', 'financeiro', 'ir'].forEach(k => r[k] = g(k));
  r['=liquida'] = r.receita - r.impostos; r['=bruto'] = r['=liquida'] - r.cpv;
  r['=ebitda'] = r['=bruto'] - r.despesas; r['=ebit'] = r['=ebitda'] - r.depreciacao;
  r['=lair'] = r['=ebit'] + r.financeiro; r['=lucro'] = r['=lair'] - r.ir;
  r['%bruto'] = div(r['=bruto'], r['=liquida']) * 100; r['%ebitda'] = div(r['=ebitda'], r['=liquida']) * 100; r['%lucro'] = div(r['=lucro'], r['=liquida']) * 100;
  return r;
}
const somaMes = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5) - 1 + n, 15); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
function mesesDRE(m, v) {
  if (v === 'mensal') return [m];
  const ini = m.slice(0, 4) + '-' + String(Math.floor((+m.slice(5) - 1) / 3) * 3 + 1).padStart(2, '0');
  return [0, 1, 2].map(i => somaMes(ini, i));
}

const BAL = [
  ['Ativo circulante', [['caixa', 'Caixa e bancos'], ['receber', 'Contas a receber'], ['estoques', 'Estoques'], ['outrosAC', 'Outros ativos circulantes']]],
  ['Ativo não circulante', [['imobilizado', 'Imobilizado'], ['outrosANC', 'Outros ativos não circulantes']]],
  ['Passivo circulante', [['fornecedores', 'Fornecedores'], ['emprestimosCP', 'Empréstimos de curto prazo'], ['impostosPagar', 'Impostos e salários a pagar'], ['outrosPC', 'Outros passivos circulantes']]],
  ['Passivo não circulante', [['emprestimosLP', 'Empréstimos de longo prazo'], ['outrosPNC', 'Outros passivos não circulantes']]],
  ['Patrimônio líquido', [['capital', 'Capital social'], ['acumulados', 'Lucros ou prejuízos acumulados de anos anteriores']]]
];

const ABAS_FIN = {
  comercial() {
    const cli = rankingClientes(), prod = rankingProdutos().sort((a, b) => b.f - a.f);
    return cardsComerciais(true) +
      `<div class="barra" style="margin-top:14px"><button class="b" onclick="novoCliente()">+ Cadastrar cliente</button><button class="s" onclick="novaDevolucao()">+ Devolução ou cancelamento</button></div>
      <h2>Faturamento por cliente</h2>${tabela(['Cliente', 'Faturamento', 'Participação', 'Margem bruta'], cli.map(x => [esc(x.c), rs(x.f), pct(x.part), rs(x.margem)]))}
      <h2>Faturamento por produto</h2>${tabela(['Produto', 'Volume', 'Faturamento', 'Preço médio/kg'], prod.map(x => [esc(x.p), kg(x.vol), rs(x.f), rs(x.precoKg)]))}
      <h2>Devoluções e cancelamentos</h2>${tabela(['Data', 'Pedido', 'Cliente', 'Valor', 'Motivo', ''], DB.devolucoes.map(d => [dBR(d.data), esc(d.pedido), esc(d.cliente), rs(d.valor), esc(d.motivo), `<button class="x" onclick="apagar('devolucoes','${d.id}')">excluir</button>`]), 'Nenhuma devolução registrada.')}
      <h2>Clientes cadastrados</h2>${tabela(['Nome', 'CNPJ', 'Cidade', 'Contato', 'Telefone', ''], DB.clientes.map(c => [esc(c.nome), esc(c.cnpj), esc(c.cidade), esc(c.contato), esc(c.telefone), `<button class="x" onclick="apagar('clientes','${c.id}')">excluir</button>`]), 'Nenhum cliente cadastrado.')}`;
  },
  fluxo() {
    const v = Fin.visao, grupos = [...agrupar(DB.lancamentos, l => chavePeriodo(l.data, v))].sort();
    let saldo = DB.config.saldoInicial || 0;
    const linhas = grupos.map(([k, l]) => {
      const e = soma(l.filter(x => x.tipo === 'entrada'), x => x.valor), s = soma(l.filter(x => x.tipo === 'saída'), x => x.valor), ini = saldo;
      saldo = ini + e - s; return { k, ini, e, s, fim: saldo };
    });
    return abas([['diaria', 'Diária'], ['semanal', 'Semanal'], ['mensal', 'Mensal']], v, k => { Fin.visao = k; render(); }) +
      `<div class="barra"><label class="c">Saldo inicial do caixa (R$)<input type="number" step="any" value="${DB.config.saldoInicial ?? ''}" onchange="DB.config.saldoInicial=num(this.value);salvar();render()"></label><button class="b" onclick="lancamento()">+ Lançamento</button></div>
      ${tabela(['Período', 'Saldo inicial', 'Entradas', 'Saídas', 'Saldo final'], linhas.map(x => [rotPeriodo(x.k, v), rs(x.ini), rs(x.e), rs(x.s), rs(x.fim)]), 'Nenhuma movimentação cadastrada.')}
      <h2>Saldo por período</h2>${linhas.length ? graficoLinha(linhas.map(x => rotPeriodo(x.k, v)), linhas.map(x => x.fim), 'Saldo final (R$)') : '<div class="vazio">O gráfico aparece quando houver movimentações.</div>'}
      <h2>Lançamentos</h2>${tabela(['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor', 'Situação', ''], [...DB.lancamentos].sort((a, b) => b.data.localeCompare(a.data)).map(l => [dBR(l.data), esc(l.tipo), esc(l.categoria), esc(l.descricao), rs(l.valor), esc(l.situacao), `<button class="x" onclick="lancamento('${l.id}')">editar</button><button class="x" onclick="apagar('lancamentos','${l.id}')">excluir</button>`]), 'Nenhum lançamento.')}`;
  },
  dre() {
    const v = Fin.dreVisao, ms = mesesDRE(Fin.dreMes, v), ant = ms.map(m => somaMes(m, v === 'mensal' ? -1 : -3));
    const a = calcDRE(ms), b = calcDRE(ant), at = DB.dre[Fin.dreMes] || {};
    const linhas = DRE_LINHAS.map(([k, t]) => {
      const p = k[0] === '%', f = x => !x ? '—' : p ? pct(x[k]) : rs(x[k]);
      let vari = '—';
      if (a && b) vari = p ? (isFinite(a[k] - b[k]) ? fmt(a[k] - b[k], 1) + ' p.p.' : '—') : b[k] ? pct((a[k] - b[k]) / Math.abs(b[k]) * 100) : '—';
      const edit = v === 'mensal' && !/^[=%]/.test(k) ? `<input type="number" step="any" value="${at[k] ?? ''}" onchange="gravarDRE('${k}',this.value)">` : f(a);
      return `<tr class="${k[0] === '=' ? 'tot' : ''}"><td>${t}</td><td class="n">${edit}</td><td class="n">${f(b)}</td><td class="n">${vari}</td></tr>`;
    }).join('');
    return `<div class="barra"><label class="c">Mês de referência<input type="month" value="${Fin.dreMes}" onchange="Fin.dreMes=this.value||Fin.dreMes;render()"></label><label class="c">Visão<select onchange="Fin.dreVisao=this.value;render()"><option value="mensal" ${v === 'mensal' ? 'selected' : ''}>Mensal</option><option value="trimestral" ${v === 'trimestral' ? 'selected' : ''}>Trimestral</option></select></label></div>
      <div class="tb"><table><thead><tr><th>Linha</th><th class="n">Período</th><th class="n">Período anterior</th><th class="n">Variação</th></tr></thead><tbody>${linhas}</tbody></table></div>
      <p class="nota">${v === 'mensal' ? 'Digite os valores do mês; subtotais e margens se calculam sozinhos. Resultado financeiro negativo entra com sinal de menos.' : 'Na visão trimestral os valores são a soma dos meses lançados. Para editar, volte à visão mensal.'} Não substitui a escrituração contábil: o fechamento oficial deve ser validado pelo contador responsável.</p>`;
  },
  balanco() {
    const b = DB.balanco[Fin.balMes] || {}, ano = Fin.balMes.slice(0, 4);
    const ate = Array.from({ length: +Fin.balMes.slice(5) }, (_, i) => ano + '-' + String(i + 1).padStart(2, '0'));
    const res = calcDRE(ate)?.['=lucro'] ?? 0;
    const tot = g => soma(g[1], ([k]) => b[k]);
    const bloco = g => {
      const extra = g[0] === 'Patrimônio líquido' ? `<tr><td>Resultado do exercício (vem da DRE, jan a ${MESES[+Fin.balMes.slice(5) - 1].toLowerCase()}/${ano})</td><td class="n">${rs(res)}</td></tr>` : '';
      return `<h2>${g[0]}</h2><div class="tb"><table>${g[1].map(([k, t]) => `<tr><td>${t}</td><td class="n"><input type="number" step="any" value="${b[k] ?? ''}" onchange="gravarBal('${k}',this.value)"></td></tr>`).join('')}${extra}<tr class="tot"><td>Subtotal</td><td class="n">${rs(tot(g) + (extra ? res : 0))}</td></tr></table></div>`;
    };
    const ativo = tot(BAL[0]) + tot(BAL[1]), pass = tot(BAL[2]) + tot(BAL[3]), pl = tot(BAL[4]) + res;
    const dif = Math.round((ativo - pass - pl) * 100) / 100;
    const vazio = !Object.values(b).some(x => x != null);
    return `<div class="barra"><label class="c">Posição no fim do mês<input type="month" value="${Fin.balMes}" onchange="Fin.balMes=this.value||Fin.balMes;render()"></label></div>
      <div class="kpis">${kpi('Ativo total', vazio ? null : rs(ativo))}${kpi('Passivo total', vazio ? null : rs(pass))}${kpi('Patrimônio líquido', vazio ? null : rs(pl))}</div>
      ${vazio ? '<div class="vazio" style="margin-top:10px">Aguardando os saldos para conferir o fechamento.</div>' : dif === 0 ? '<div class="bom">Balanço fechado</div>' : `<div class="aviso">Diferença a conciliar: ${rs(dif)}</div>`}
      <div class="tres"><div>${bloco(BAL[0])}${bloco(BAL[1])}</div><div>${bloco(BAL[2])}${bloco(BAL[3])}</div><div>${bloco(BAL[4])}</div></div>
      <p class="nota">Para o balanço fechar, os saldos de caixa, contas a receber, estoques, imobilizado, fornecedores, empréstimos e capital social precisam estar consistentes com a DRE. Não substitui a escrituração contábil: o fechamento oficial deve ser validado pelo contador responsável.</p>`;
  },
  passado() {
    const ano = Fin.ano; let acc = 0, algum = false;
    const E = [], S = [];
    const linhas = MESES.map((nome, i) => {
      const k = ano + '-' + String(i + 1).padStart(2, '0');
      const man = DB.caixaPassado[k] || {};
      const real = DB.lancamentos.filter(l => l.situacao === 'realizado' && l.data.startsWith(k));
      const eL = soma(real.filter(l => l.tipo === 'entrada'), l => l.valor), sL = soma(real.filter(l => l.tipo === 'saída'), l => l.valor);
      const e = man.e ?? eL, s = man.s ?? sL, tem = man.e != null || man.s != null || real.length;
      algum ||= !!tem; acc += e - s; E.push(e); S.push(s);
      const c = (q, lanc) => `<input type="number" step="any" value="${man[q] ?? ''}" placeholder="${lanc || ''}" onchange="gravarPassado('${k}','${q}',this.value)">`;
      return [nome, c('e', eL), c('s', sL), tem ? rs(e - s) : '—', tem ? rs(acc) : '—'];
    });
    return `<div class="barra"><label class="c">Ano<input type="number" value="${ano}" onchange="Fin.ano=this.value;render()"></label></div>
      ${tabela(['Mês', 'Entradas realizadas', 'Saídas realizadas', 'Saldo do mês', 'Saldo acumulado'], linhas)}
      <p class="nota">Deixe em branco para usar a soma dos lançamentos realizados do Fluxo de Caixa. O que for digitado aqui substitui essa soma naquele mês.</p>
      <h2>Entradas x saídas</h2>${algum ? graficoBarras(MESES, [{ nome: 'Entradas', cor: '#1d7a3e', v: E }, { nome: 'Saídas', cor: '#b42318', v: S }]) : '<div class="vazio">Aguardando dados.</div>'}`;
  },
  projetado() {
    const h = hoje(), atual = DB.config.saldoAtual;
    const abertas = DB.contas.filter(c => c.situacao !== 'paga');
    const sinal = c => c.tipo === 'a receber' ? c.valor : -c.valor;
    const linhas = [7, 30, 90].map(n => {
      const lim = somaDias(h, n), l = abertas.filter(c => c.vencimento <= lim);
      const r = soma(l.filter(c => c.tipo === 'a receber'), c => c.valor), p = soma(l.filter(c => c.tipo === 'a pagar'), c => c.valor);
      return [`Próximos ${n} dias`, rs(r), rs(p), atual == null ? 'informe o saldo atual' : rs(atual + r - p)];
    });
    let grafico = '<div class="vazio">O gráfico aparece com o saldo atual e as contas futuras informados.</div>', alerta = '';
    if (atual != null && abertas.length) {
      let s = atual; const pts = [['hoje', s]];
      for (const [d, l] of [...agrupar(abertas, c => c.vencimento < h ? h : c.vencimento)].sort()) { s += soma(l, sinal); pts.push([dBR(d).slice(0, 5), s, d]); }
      grafico = graficoLinha(pts.map(p => p[0]), pts.map(p => p[1]), 'Saldo projetado (R$)');
      const neg = pts.find(p => p[1] < 0);
      if (neg) alerta = `<div class="aviso">Atenção: o saldo projetado fica negativo em ${neg[2] ? dBR(neg[2]) : 'hoje'} (${rs(neg[1])}).</div>`;
    }
    const sit = c => { const s = c.situacao === 'paga' ? 'paga' : c.vencimento < h ? 'vencida' : c.situacao; return `<span class="tag ${s === 'paga' ? 'ok' : s === 'vencida' ? 'er' : 'al'}">${s}</span>`; };
    return `<div class="barra"><label class="c">Saldo atual de caixa (R$)<input type="number" step="any" value="${atual ?? ''}" onchange="DB.config.saldoAtual=num(this.value);salvar();render()"></label><button class="b" onclick="conta()">+ Conta a pagar ou a receber</button></div>${alerta}
      ${tabela(['Horizonte', 'A receber', 'A pagar', 'Saldo projetado'], linhas)}
      <h2>Saldo projetado por data</h2>${grafico}
      <h2>Contas futuras</h2>${tabela(['Vencimento', 'Tipo', 'Descrição', 'Fornecedor ou cliente', 'Valor', 'Situação', ''], [...DB.contas].sort((a, b) => a.vencimento.localeCompare(b.vencimento)).map(c => [dBR(c.vencimento), esc(c.tipo), esc(c.descricao), esc(c.parte), rs(c.valor), sit(c), `<button class="x" onclick="conta('${c.id}')">editar</button><button class="x" onclick="apagar('contas','${c.id}')">excluir</button>`]), 'Nenhuma conta futura cadastrada.')}`;
  }
};
function gravarDRE(k, v) { (DB.dre[Fin.dreMes] ||= {})[k] = num(v); if (!Object.values(DB.dre[Fin.dreMes]).some(x => x != null)) delete DB.dre[Fin.dreMes]; salvar(); render(); }
function gravarBal(k, v) { (DB.balanco[Fin.balMes] ||= {})[k] = num(v); salvar(); render(); }
function gravarPassado(k, q, v) { (DB.caixaPassado[k] ||= {})[q] = num(v); salvar(); render(); }

TELAS.financeiro = el => {
  const lista = [['comercial', 'Comercial'], ['fluxo', 'Fluxo de Caixa'], ['dre', 'DRE'], ['balanco', 'Balanço'], ['passado', 'Caixa Passado'], ['projetado', 'Caixa Projetado']];
  const cab = topo('Visão financeira e comercial', 'Quanto entrou, quanto sai, quanto sobra') + abas(lista, Fin.aba, () => {});
  const corpo = ABAS_FIN[Fin.aba]();
  el.innerHTML = cab + '<div id="finCorpo"></div>';
  // as abas internas do fluxo registram o próprio clique; as de cima usam um handler próprio
  [...el.querySelector('.abas').children].forEach((b, i) => { b.removeAttribute('onclick'); b.onclick = () => { Fin.aba = lista[i][0]; render(); }; });
  $('#finCorpo').innerHTML = corpo;
};
