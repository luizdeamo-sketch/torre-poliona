// Organização diária das duas máquinas: A entrar → Em processo → Produzido.
const Prod = { data: hoje(), maq: 'ambas' };
const nomeMaq = m => DB.config.maquinas[m]?.nome || 'Sem máquina';
const produtoDe = i => i.produto || (i.largura ? `Lona ${fmt(i.largura, 2)}x${i.comprimento} · ${fmt(i.kgBobina)} kg` : '—');
const kgProg = i => i.kgProg ?? (i.kgBobina && i.bobinas ? i.kgBobina * i.bobinas : null);
const acharItem = id => DB.itens.find(i => i.id === id);

const CAMPOS_ITEM = () => [
  ['pedido', 'Nº do pedido / ordem'], ['cliente', 'Cliente'],
  ['maquina', 'Máquina', 'select', [['', 'Sugerir pela menor carga'], ['75', nomeMaq('75')], ['120', nomeMaq('120')]]],
  ['produto', 'Produto (deixe vazio para montar pelas medidas)'],
  ['largura', 'Largura (m)', 'number'], ['comprimento', 'Comprimento (m)', 'number'],
  ['kgBobina', 'Kg por bobina', 'number'], ['bobinas', 'Quantidade de bobinas', 'number'],
  ['kgProg', 'Kg programados (vazio = bobinas × kg)', 'number'],
  ['materiaPrima', 'Matéria-prima prevista'], ['lote', 'Lote previsto'],
  ['material', 'Status do material', 'select', ['pendente', 'disponível']],
  ['data', 'Dia programado', 'date'], ['horaPrev', 'Hora prevista de início', 'time'],
  ['dataPedido', 'Data do pedido', 'date'], ['dataPrometida', 'Entrega prometida', 'date'],
  ['inicioPrev', 'Início previsto de produção', 'date'], ['terminoPrev', 'Término previsto de produção', 'date'],
  ['entregaReal', 'Data da entrega real', 'date'], ['completo', 'Entregue completo', 'check'],
  ['valor', 'Valor do item (R$)', 'number'], ['faturado', 'Faturado', 'check'],
  ['etiqueta', 'Etiqueta financeira', 'select', ETIQUETAS], ['obs', 'Observação']
];

function maquinaSugerida(largura) {
  if (largura > 4.5) return '120';
  const horas = m => {
    const carga = soma(DB.itens.filter(i => i.maquina === m && i.status !== 'produzido'), kgProg);
    return carga / (DB.config.maquinas[m].kgh || 1);
  };
  return horas('75') <= horas('120') ? '75' : '120';
}

function editarItem(id) {
  const atual = id ? acharItem(id) : { data: Prod.data, dataPedido: hoje(), material: 'pendente', maquina: '' };
  const s75 = maquinaSugerida(0);
  formulario(id ? 'Editar ordem' : 'Nova ordem', CAMPOS_ITEM(), atual, o => {
    if (!o.maquina) { o.maquina = maquinaSugerida(o.largura); toast('Alocado na ' + nomeMaq(o.maquina)); }
    if (id) Object.assign(atual, o);
    else DB.itens.push(Object.assign({ id: uid(), status: 'entrar' }, o));
  }, id ? '' : `<p class="nota">Menor carga futura agora: <b>${nomeMaq(s75)}</b>. Larguras acima de 4 m vão para a 120 mm.</p>`);
}
function excluirItem(id) {
  const i = acharItem(id);
  if (!confirm(`Excluir a ordem ${i.pedido || ''} ${i.cliente || ''}? Não dá para desfazer.`)) return;
  DB.itens = DB.itens.filter(x => x.id !== id); salvar(); render();
}
function iniciar(id) {
  formulario('Iniciar produção', [['dataInicio', 'Data de início', 'date'], ['horaInicio', 'Hora de início', 'time'], ['turno', 'Turno', 'select', ['1º turno', '2º turno', '3º turno']]],
    { dataInicio: Prod.data, horaInicio: new Date().toTimeString().slice(0, 5) },
    o => Object.assign(acharItem(id), o, { status: 'processo' }));
}
function apontar(id) {
  const i = acharItem(id);
  formulario('Apontar produção', [['kgFeito', 'Quantidade já produzida (kg)', 'number'], ['paradaMotivo', 'Parada atual: motivo (vazio = rodando)']], i, o => Object.assign(i, o));
}
function concluir(id) {
  const i = acharItem(id);
  formulario('Concluir ordem', [['dataFim', 'Data de término', 'date'], ['horaFim', 'Hora de término', 'time'], ['kgBoa', 'Quantidade boa (kg)', 'number'], ['refugo', 'Refugo (kg)', 'number']],
    { dataFim: Prod.data, horaFim: new Date().toTimeString().slice(0, 5), kgBoa: i.kgFeito },
    o => {
      if (o.kgBoa == null || o.refugo == null) { toast('Informe a quantidade boa e o refugo (pode ser zero).'); return false; }
      Object.assign(i, o, { status: 'produzido', paradaMotivo: '' });
    });
}
function voltar(id) {
  const i = acharItem(id);
  i.status = i.status === 'produzido' ? 'processo' : 'entrar';
  salvar(); render();
}
function novaHora() {
  formulario('Produção por hora', [['maquina', 'Máquina', 'select', [['75', nomeMaq('75')], ['120', nomeMaq('120')]]], ['hora', 'Hora', 'time'], ['kg', 'Kg produzidos nessa hora', 'number']],
    { maquina: Prod.maq === 'ambas' ? '75' : Prod.maq },
    o => { if (!o.hora || o.kg == null) { toast('Informe a hora e os kg.'); return false; } DB.horas.push({ id: uid(), data: Prod.data, ...o }); });
}
function novaParada() {
  formulario('Registrar parada', [['maquina', 'Máquina', 'select', [['75', nomeMaq('75')], ['120', nomeMaq('120')]]], ['motivo', 'Motivo', 'select', ['Manutenção', 'Troca de cor', 'Setup', 'Falta de material', 'Falta de energia', 'Falta de operador', 'Folga', 'Feriado', 'Outro']], ['minutos', 'Minutos parada', 'number'], ['obs', 'Observação']],
    { maquina: Prod.maq === 'ambas' ? '75' : Prod.maq },
    o => { if (!o.minutos) { toast('Informe os minutos.'); return false; } DB.paradas.push({ id: uid(), data: Prod.data, ...o }); });
}

function cartao(i) {
  const d = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`;
  const topoCard = dir => `<div class="id"><span>Pedido ${esc(i.pedido || 'sem nº')}${i.etiqueta ? ' · ' + esc(i.etiqueta) : ''}</span><span>${dir}</span></div>
    <div><div class="p">${esc(produtoDe(i))}</div><div class="cli">${esc(i.cliente || 'sem cliente')}${i.bobinas ? ` · ${fmt(i.bobinas)} bobinas` : ''}</div></div>`;
  const maq = i.maquina ? i.maquina + ' mm' : 'sem máquina';
  const obs = i.obs ? `<div class="obs">${esc(i.obs)}</div>` : '';
  const links = `<div class="acoes"><button class="x" onclick="editarItem('${i.id}')">editar</button><button class="x" onclick="excluirItem('${i.id}')">excluir</button>${i.status !== 'entrar' ? `<button class="x" onclick="voltar('${i.id}')">voltar</button>` : ''}</div>`;
  if (i.status === 'processo') {
    const p = div(i.kgFeito || 0, kgProg(i));
    return `<div class="card rodando">${topoCard(maq)}
      <div><span class="pct">${p == null ? '—' : fmt(p * 100) + '%'}</span> &nbsp;${kg(i.kgFeito ?? 0)} de ${kg(kgProg(i))}</div>
      <div class="pg"><i style="width:${p == null ? 0 : Math.min(100, p * 100)}%"></i></div>
      <div class="dados">${d('Início', `${dBR(i.dataInicio)} ${esc(i.horaInicio || '')}`)}${d('Turno', esc(i.turno || '—'))}</div>
      ${i.paradaMotivo ? `<div><span class="tag er">Parada: ${esc(i.paradaMotivo)}</span></div>` : ''}${obs}
      <div class="acoes"><button class="s" onclick="apontar('${i.id}')">Apontar kg</button><button class="b" onclick="concluir('${i.id}')">Concluir</button></div>${links}</div>`;
  }
  if (i.status === 'produzido') {
    const semApont = i.kgBoa == null;
    return `<div class="card">${topoCard(`${maq} · terminou ${dBR(i.dataFim)} ${esc(i.horaFim || '')}`)}
      ${semApont ? `<div class="dados">${d('Programado', kg(kgProg(i)))}${d('Apontamento', '<span class="tag al">a informar</span>')}</div><div class="acoes"><button class="b" onclick="concluir('${i.id}')">Apontar kg</button></div>`
      : `<div class="dados">${d('Boa', kg(i.kgBoa))}${d('Refugo', kg(i.refugo))}${d('% refugo', pct(div(i.refugo, i.kgBoa + i.refugo) * 100))}</div>`}${obs}${links}</div>`;
  }
  return `<div class="card">${topoCard(maq)}
    <div class="dados">${d('Programado', kg(kgProg(i)))}${d('Início previsto', `${dBR(i.data)} ${esc(i.horaPrev || '')}`)}${d('Matéria-prima', esc(i.materiaPrima || '—'))}${d('Lote', esc(i.lote || '—'))}</div>
    <div>${i.data && i.data < Prod.data ? '<span class="tag er">Atrasada</span> ' : ''}<span class="tag ${i.material === 'disponível' ? 'ok' : 'al'}">Material ${esc(i.material || 'pendente')}</span></div>${obs}
    <div class="acoes"><button class="b" onclick="iniciar('${i.id}')">Iniciar</button></div>${links}</div>`;
}

TELAS.producao = el => {
  const D = Prod.data, ms = Prod.maq === 'ambas' ? ['75', '120'] : [Prod.maq];
  const daMaq = DB.itens.filter(i => ms.includes(i.maquina));
  // Em "A entrar": o programado para o dia e o que ficou para trás sem iniciar.
  const entrar = daMaq.filter(i => i.status === 'entrar' && i.data && i.data <= D).sort((a, b) => (a.data + (a.horaPrev || '')).localeCompare(b.data + (b.horaPrev || '')));
  const proc = daMaq.filter(i => i.status === 'processo' && (!i.dataInicio || i.dataInicio <= D));
  const feito = daMaq.filter(i => i.status === 'produzido' && i.dataFim === D);
  const semData = daMaq.filter(i => i.status === 'entrar' && !i.data);
  const col = (cls, t, l, vazio) => `<div class="col ${cls}"><h3><i></i><span>${t}</span><small>${l.length} ${l.length === 1 ? 'ordem' : 'ordens'}</small></h3>${l.length ? l.map(cartao).join('') : `<div class="vazio">${vazio}</div>`}</div>`;

  const resumo = ms.map(m => {
    const doDia = DB.itens.filter(i => i.maquina === m && (i.data === D || (i.status === 'produzido' && i.dataFim === D)));
    const fim = DB.itens.filter(i => i.maquina === m && i.status === 'produzido' && i.dataFim === D && i.kgBoa != null);
    const prog = doDia.length ? soma(doDia, kgProg) : null;
    const rodando = DB.itens.filter(i => i.maquina === m && i.status === 'processo' && i.kgFeito);
    const prd = fim.length || (D === hoje() && rodando.length) ? soma(fim, i => i.kgBoa) + (D === hoje() ? soma(rodando, i => i.kgFeito) : 0) : null;
    const ref = fim.length ? soma(fim, i => i.refugo) : null;
    const par = DB.paradas.filter(p => p.data === D && p.maquina === m && !p.diaTodo);
    const cump = prd != null && prog ? prd / prog * 100 : null;
    const meta = DB.config.maquinas[m].meta;
    let sem = '';
    if (meta && prd != null) { const r = prd / meta; sem = `<span class="tag ${r >= 1 ? 'ok' : r >= .8 ? 'al' : 'er'}">${pct(r * 100)} da meta de ${kg(meta)}</span>`; }
    return `<section class="resumo"><h2>Resumo do dia · ${esc(nomeMaq(m))} ${sem}</h2><div class="kpis">${kpi('Programado total', prog == null ? null : kg(prog))}${kpi('Produzido total', prd == null ? null : kg(prd))}${kpi('Refugo total', ref == null ? null : kg(ref))}${kpi('Cumprimento do programado', cump == null ? null : pct(cump))}${kpi('Tempo parado', par.length ? Math.floor(soma(par, p => p.minutos) / 60) + 'h ' + (soma(par, p => p.minutos) % 60) + 'min' : null)}${kpi('Motivos de parada', par.length ? [...new Set(par.map(p => esc(p.motivo)))].join(', ') : null)}</div></section>`;
  }).join('');

  const hs = DB.horas.filter(h => h.data === D && ms.includes(h.maquina));
  let porHora = '<div class="vazio">Aguardando apontamentos</div>';
  if (hs.length) {
    const rot = [...new Set(hs.map(h => h.hora))].sort();
    porHora = graficoBarras(rot, ms.map(m => ({ nome: m + ' mm', cor: m === '75' ? '#1c1917' : '#d9531e', v: rot.map(r => soma(hs.filter(h => h.maquina === m && h.hora === r), h => h.kg)) })));
  }

  el.innerHTML = topo('Organização diária', 'O que roda nas duas máquinas') + `<div class="barra">
      <label class="c">Dia<input type="date" id="pData" value="${D}"></label>
      <div class="seg">${[['75', 'Máquina 1 · 75 mm'], ['120', 'Máquina 2 · 120 mm'], ['ambas', 'Ambas']].map(([k, t]) => `<button class="${k === Prod.maq ? 'on' : ''}" onclick="Prod.maq='${k}';render()">${t}</button>`).join('')}</div>
      <button class="s" onclick="Prod.data=somaDias(Prod.data,-1);render()">← dia anterior</button>
      <button class="s" onclick="Prod.data=hoje();render()">Hoje</button>
      <button class="s" onclick="Prod.data=somaDias(Prod.data,1);render()">próximo dia →</button>
      <button class="b" onclick="editarItem()">+ Nova ordem</button>
      <button class="s" onclick="novaParada()">+ Parada</button>
      <button class="s" onclick="novaHora()">+ Produção por hora</button>
    </div>
    <div class="quadro">${col('', 'A entrar / programado', entrar, 'Nada programado para este dia.')}${col('processo', 'Em processo', proc, 'Nenhuma ordem em produção.')}${col('produzido', 'Produzido', feito, 'Nenhuma ordem concluída neste dia.')}</div>
    ${semData.length ? `<details style="margin-top:12px"><summary><b>${semData.length} ${semData.length === 1 ? 'ordem sem dia programado' : 'ordens sem dia programado'}</b></summary><div class="tres" style="margin-top:10px">${semData.map(cartao).join('')}</div></details>` : ''}
    ${resumo}
    <h2>Produção por hora</h2>${porHora}
    <p class="nota">Os cálculos são simplificados e dependem da qualidade dos apontamentos informados.</p>`;
  $('#pData').onchange = e => { Prod.data = e.target.value || hoje(); render(); };
};
