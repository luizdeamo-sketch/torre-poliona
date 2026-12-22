// Fábrica, Pedidos e Minha máquina. A pergunta que o sistema responde: quando fica pronto e se cabe na máquina.
// Tudo sai das mesmas ordens (DB.itens) e dos dias parados (DB.paradas com diaTodo). Desenho do conselho de 17/12/2026.
const Fila = { maq: localStorage.getItem(CHAVE + '-maq') || '120', filtro: '', dia: '', busca: '', sel: new Set(), arrastando: null, ped: 'abertos', pedBusca: '', aberto: '', dias: new Set() };
const MAQS = ['75', '120'];
const COR_ETQ = { 'À vista - pago': '#7b4bb3', 'A receber': '#2563b0', 'Cresol': '#e0a800', 'Gold': '#c9372c', 'Firenze': '#2f8f4e', 'OUB': '#141414' };
const podeProgramar = () => EU && ['gestor', 'pcp', 'comercial'].includes(EU.perfil);
const podeMarcarDia = () => EU && ['gestor', 'pcp', 'producao'].includes(EU.perfil);
const porPos = (a, b) => (a.pos ?? 1e15) - (b.pos ?? 1e15);
const t1 = v => fmt(v / 1000, 1) + ' t';
const semana = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
const dCurto = d => `${semana(d)}, ${dBR(d).slice(0, 5)}`;
const aberta = i => i.status !== 'produzido';
function escolherMaq(m) { Fila.maq = m; Fila.dia = ''; Fila.sel.clear(); localStorage.setItem(CHAVE + '-maq', m); render(); }

// ---------- capacidade ----------
function capacidade(m) {
  const meta = DB.config.maquinas[m]?.meta;
  if (meta) return { kg: meta, origem: 'meta informada' };
  const corte = somaDias(hoje(), -90);
  const feitas = DB.itens.filter(i => i.maquina === m && i.status === 'produzido' && i.dataFim >= corte && i.dataFim <= hoje());
  const n = new Set(feitas.map(i => i.dataFim)).size;
  if (n < 5) return null;
  // dia útil (seg a sex, fora paradas) entre o primeiro dia com baixa e hoje: dia sem ordem pronta também é dia de máquina
  const ini = feitas.map(i => i.dataFim).sort()[0];
  let uteis = 0; for (let d = ini; d <= hoje(); d = somaDias(d, 1)) if (diaUtil(m, d)) uteis++;
  return { kg: Math.round(soma(feitas, i => i.kgBoa ?? kgProg(i)) / Math.max(n, uteis)), origem: `média por dia útil: o que foi marcado como pronto em ${uteis} dias úteis (${dBR(ini)} a hoje), pela data de vencimento do cartão no Trello` };
}
const diaParado = (m, d) => DB.paradas.find(p => p.diaTodo && p.maquina === m && p.data === d);
// dois turnos, de segunda a sexta
const diaUtil = (m, d) => new Date(d + 'T12:00').getDay() % 6 !== 0 && !diaParado(m, d);
function somaUteis(m, d, n) {
  let x = d;
  for (let k = 0, v = 0; k < n && v < 400; v++) { x = somaDias(x, 1); if (diaUtil(m, x)) k++; }
  return x;
}
function cargaPorDia(m, menos, soFila) {
  const c = {}, h = hoje();
  for (const i of DB.itens) if (i.maquina === m && aberta(i) && i.data && i.id !== menos && !(soFila && agendada(i))) {
    const d = i.data < h ? h : i.data;
    c[d] = (c[d] || 0) + (kgProg(i) || 0);
  }
  return c;
}
// Até quando a máquina está vendida e em que dia um pedido novo cabe, sem furar a fila que já existe.
function previsao(m, kgNovo = 0, extra = {}, menos = null, capKg = 0) {
  const cap = capKg ? { kg: capKg } : capacidade(m), c = cargaPorDia(m, menos, true), h = hoje();
  for (const d in extra) c[d] = (c[d] || 0) + extra[d];
  const total = soma(Object.values(c), x => x);
  if (!cap) return { cap: null, total, fim: null, entra: null };
  let fila = 0, fim = null, entra = null, resta = total, d = h;
  for (let k = 0; k < 500 && (resta > 0 || !entra); k++, d = somaDias(d, 1)) {
    fila += c[d] || 0; resta -= c[d] || 0;
    if (!diaUtil(m, d)) continue;
    if (!entra && d > h && fila + Math.min(kgNovo || 1, cap.kg) <= cap.kg) entra = d;
    fila = Math.max(0, fila - cap.kg);
    if (!fim && resta <= 0 && fila <= 0 && total > 0) fim = d;
  }
  // vendida até: o último dia de trabalho antes do primeiro em que sobra máquina (uma ordem solta lá na frente não conta)
  if (entra) { fim = somaDias(entra, -1); while (fim > h && !diaUtil(m, fim)) fim = somaDias(fim, -1); if (fim <= h && !(c[h] > 0)) fim = null; }
  return { cap, total, fim, entra };
}
function maquinaPara(t) {
  const fixa = maquinaObrigatoria(t);
  if (fixa) return fixa;
  const iguais = DB.itens.filter(i => i.largura === t.largura && i.kgBobina === t.kgBobina);
  const n = m => iguais.filter(i => i.maquina === m).length;
  if (n('75') !== n('120')) return n('75') > n('120') ? '75' : '120';
  return '75';
}

// ---------- ações sobre uma ordem ----------
function proxPos(m, d) { return Math.max(0, ...DB.itens.filter(i => i.maquina === m && i.data === d).map(i => i.pos || 0)) + 1024; }
function moverPara(id, maq, data, antesDe) {
  const i = acharItem(id);
  if (!i || id === antesDe) return;
  const col = DB.itens.filter(x => x.id !== id && x.maquina === maq && (x.data || '') === data && aberta(x)).sort(porPos);
  const k = antesDe ? col.findIndex(x => x.id === antesDe) : -1;
  if (k < 0) i.pos = proxPos(maq, data);
  else i.pos = ((k ? (col[k - 1].pos ?? 0) : 0) + (col[k].pos ?? 2048)) / 2;
  const mudouDia = (i.data || '') !== data;
  i.maquina = maq; i.data = data;
  salvar(); render();
  if (PILOTO && mudouDia && i.status === 'entrar') toast(AVISO_TRELLO);
}
function darBaixa(id) {
  const i = acharItem(id), d = $('#dlg'), k = kgProg(i);
  d.innerHTML = `<div class="folha"><div class="id">${esc(i.cliente || 'sem cliente')} · pedido ${esc(i.pedido || 'sem nº')}</div>
    <h1>${esc(produtoDe(i))} ficou pronta?</h1>
    <div class="grandes">
      ${k ? `<button class="b" data-ok>Sim, saiu ${kg(k)}, sem refugo</button>` : ''}
      <button class="s" data-dif>${k ? 'Sim, mas foi diferente' : 'Sim, informar os kg'}</button>
      <button class="x" data-nao>Ainda não</button></div></div>`;
  d.querySelector('.folha').onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    d.close();
    if ('ok' in b.dataset) {
      Object.assign(i, { status: 'produzido', kgBoa: k, refugo: 0, dataFim: hoje(), horaFim: new Date().toTimeString().slice(0, 5), paradaMotivo: '', feitoPor: EU?.nome || '' });
      salvar(); render(); toast('Baixa dada: ' + (i.cliente || produtoDe(i)));
    } else if ('dif' in b.dataset) { Prod.data = hoje(); concluir(id); }
  };
  d.showModal();
}
function comecar(id) {
  Object.assign(acharItem(id), { status: 'processo', dataInicio: hoje(), horaInicio: new Date().toTimeString().slice(0, 5) });
  salvar(); render();
}
function abrirFicha(id) {
  const i = acharItem(id), d = $('#dlg'), outra = i.maquina === '75' ? '120' : '75', prog = podeProgramar();
  let opcoes = '';
  if (prog && aberta(i) && capacidade(i.maquina)) {
    const c = cargaPorDia(i.maquina, id), cap = capacidade(i.maquina).kg, p = previsao(i.maquina, kgProg(i) || 0, {}, id);
    const ds = []; for (let x = p.entra || somaDias(hoje(), 1); ds.length < 3; x = somaUteis(i.maquina, x, 1)) ds.push(x);
    opcoes = ds.map(x => { const q = Math.round(((c[x] || 0) + (kgProg(i) || 0)) / cap * 100); return `<button data-dia="${x}">${dCurto(x)}<small class="${q > 100 ? 'ruim' : ''}">${q > 100 ? 'estoura, fica ' : 'cabe, fica '}${q}%</small></button>`; }).join('');
  }
  d.innerHTML = `<div class="folha">
    <div class="id">Pedido ${esc(i.pedido || 'sem nº')} · ${i.maquina} mm · ${i.status === 'produzido' ? 'produzida em ' + dBR(i.dataFim) : i.data ? 'programada para ' + dCurto(i.data) : 'sem data'}</div>
    <h1>${esc(produtoDe(i))}</h1>
    <div>${esc(i.cliente || 'sem cliente')}${i.bobinas ? ` · ${fmt(i.bobinas)} bobinas` : ''} · ${kg(kgProg(i))}</div>
    ${tituloDescontado(i) ? '<div class="aviso">Título já descontado com a Gold: este pedido tem de ser entregue.</div>' : ''}
    ${i.obs ? `<p class="nota">${esc(i.obs)}</p>` : ''}
    ${prog && aberta(i) ? `<h2>Passar para</h2><div class="opc">${opcoes}<label class="c">Outro dia<input type="date" value="${esc(i.data || '')}"></label></div>${PILOTO && i.status === 'entrar' ? `<p class="nota">${AVISO_TRELLO}</p>` : ''}` : ''}
    ${prog && aberta(i) ? `<h2>O cliente agendou para receber em</h2><div class="opc"><label class="c"><input type="date" data-agenda value="${esc(dataAgendada(i))}" aria-label="Dia em que o cliente quer receber"></label>${dataAgendada(i) ? '<button data-ac="semagenda">Não é agendado</button>' : ''}</div>` : ''}
    ${prog ? `<h2>Etiqueta</h2><div class="opc">${ETIQUETAS.map(e => `<button data-etq="${esc(e)}" class="${(i.etiqueta || '') === e ? 'on' : ''}">${e ? `<i style="background:${COR_ETQ[e]}"></i>${esc(e)}` : 'Sem etiqueta'}</button>`).join('')}</div>` : ''}
    <h2>Produção</h2><div class="opc">
      ${i.status === 'entrar' ? '<button data-ac="comecar">Começou a rodar</button>' : ''}
      ${i.status === 'processo' ? '<button data-ac="apontar">Apontar kg</button>' : ''}
      ${aberta(i) ? '<button data-ac="baixa">Está pronta</button>' : '<button data-ac="corrigir">Corrigir kg e refugo</button><button data-ac="reabrir">Reabrir</button>'}
      ${esperaCorte(i) ? '<button data-ac="cortado">Saiu do corte</button>' : ''}
      <button data-ac="corte" class="${temCorte(i) ? 'on' : ''}">${temCorte(i) ? 'Passa pelo corte ✓' : 'Marcar que passa pelo corte'}</button>
    </div>
    ${prog ? `<h2>Mais</h2><div class="opc"><button data-ac="maquina">Passar para a ${outra} mm</button><button data-ac="copiar">Duplicar</button><button data-ac="editar">Editar tudo</button><button data-ac="excluir">Excluir</button></div>` : ''}
    <div class="rod"><button class="s" data-ac="fechar">Fechar</button></div></div>`;
  d.querySelector('.folha').onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.etq !== undefined) { i.etiqueta = b.dataset.etq; salvar(); abrirFicha(id); render(); return; }
    d.close();
    if (b.dataset.dia) { moverPara(id, i.maquina, b.dataset.dia); return toast('Programada para ' + dCurto(b.dataset.dia) + (PILOTO && i.status === 'entrar' ? '. ' + AVISO_TRELLO : '')); }
    ({
      comecar: () => comecar(id), apontar: () => apontar(id), baixa: () => darBaixa(id), cortado: () => cortado(id),
      semagenda: () => { i.agendado = ''; salvar(); render(); toast('Voltou para a fila.'); },
      corte: () => { i.corte = !temCorte(i); salvar(); render(); abrirFicha(id); },
      corrigir: () => { Prod.data = i.dataFim || hoje(); concluir(id); },
      reabrir: () => { Object.assign(i, { status: i.dataInicio ? 'processo' : 'entrar', dataFim: '', horaFim: '' }); delete i.kgBoa; delete i.refugo; salvar(); render(); },
      editar: () => editarItem(id), excluir: () => excluirItem(id),
      maquina: () => { moverPara(id, outra, i.data || ''); toast('Passou para a ' + outra + ' mm'); },
      copiar: () => {
        const { id: _, trello, tf, dataInicio, horaInicio, dataFim, horaFim, kgFeito, kgBoa, refugo, feitoPor, turno, paradaMotivo, entregaReal, ...resto } = i;
        DB.itens.push({ ...resto, id: uid(), status: 'entrar', pos: proxPos(i.maquina, i.data || '') }); salvar(); render();
      }
    })[b.dataset.ac]?.();
  };
  const ag = d.querySelector('[data-agenda]');
  if (ag) ag.onchange = () => { if (!ag.value) return; i.agendado = ag.value; d.close(); salvar(); render(); toast('Agendado pelo cliente para ' + dCurto(ag.value)); };
  const dt = d.querySelector('input[type=date]:not([data-agenda])');
  if (dt) dt.onchange = () => { if (!dt.value) return; d.close(); moverPara(id, i.maquina, dt.value); };
  if (!d.open) d.showModal();
}

// ---------- pedido novo ----------
function novoPedido() {
  const d = $('#dlg');
  let itens = [];
  d.innerHTML = `<div class="folha"><h1>Pedido novo</h1>
    <div class="form">
      <label class="c">Cliente<input id="npCli" autocomplete="off"></label>
      <label class="c">Nº do pedido<input id="npNum" inputmode="numeric" autocomplete="off"></label>
      <label class="c">Etiqueta<select id="npEtq">${ETIQUETAS.map(e => `<option value="${esc(e)}">${esc(e || 'Sem etiqueta')}</option>`).join('')}</select></label>
      <label class="c">O cliente agendou para receber em (se agendou)<input type="date" id="npAg" min="${hoje()}"></label>
      <label class="c full">Itens, um por linha: largura x comprimento x kg da bobina, depois a quantidade<textarea id="npItens" rows="4" placeholder="4x100x8 50&#10;6x100x40 10"></textarea></label>
    </div>
    <div id="npPrev"></div>
    <div class="rod"><button class="s" data-fechar>Cancelar</button><button class="b" id="npOk" disabled>Programar</button></div></div>`;
  const avisos = () => {
    const a = [], cores = {};
    for (const t of itens) if (!t.erro) {
      const fixa = maquinaObrigatoria(t);
      if (fixa && fixa !== t.maquina) a.push(`${t.produto.replace(/^Lona /, '')} é bobina da ${fixa} mm. A ${t.maquina} faz ${FABRICA[t.maquina].faixa}.`);
      const c = corDe(t);
      if (c !== 'Preta') { const k = c + '|' + t.maquina; cores[k] = (cores[k] || 0) + t.kgBobina * t.bobinas; }
    }
    for (const k in cores) { const [c, m] = k.split('|'); if (cores[k] < FABRICA[m].minTrocaCor) a.push(`${c}: ${t1(cores[k])}. O mínimo para trocar de cor na ${m} mm é ${t1(FABRICA[m].minTrocaCor)} (a limpeza gasta cerca de 1 hora e 300 a 400 kg de apara).`); }
    return a.map(x => `<div class="aviso">${esc(x)}</div>`).join('');
  };
  const desenhar = () => {
    const prev = $('#npPrev');
    prev.innerHTML = itens.length ? `<table class="prev"><thead><tr><th>Item</th><th>Máquina</th><th>Dia</th></tr></thead><tbody>${itens.map((t, n) => t.erro
      ? `<tr><td colspan="3" class="ruim">Não entendi "${esc(t.erro)}". Escreva assim: 4x100x8 50</td></tr>`
      : `<tr><td><b>${esc(t.produto.replace(/^Lona /, ''))}</b><br>${fmt(t.bobinas)} bob. · ${kg(t.kgBobina * t.bobinas)}</td><td><select data-m="${n}">${MAQS.map(m => `<option ${m === t.maquina ? 'selected' : ''} value="${m}">${m} mm</option>`).join('')}</select></td><td><input type="date" data-d="${n}" value="${t.data}"></td></tr>`).join('')}</tbody></table>
      ${avisos()}<p class="nota">Máquina pela largura e pelo peso da bobina. Dia: o primeiro em que cabe, depois do que já está programado. Pode trocar.</p>` : '';
    prev.querySelectorAll('[data-m]').forEach(s => s.onchange = () => { itens[s.dataset.m].maquina = s.value; itens[s.dataset.m].manualM = true; calcular(); });
    prev.querySelectorAll('[data-d]').forEach(s => s.onchange = () => { itens[s.dataset.d].data = s.value; itens[s.dataset.d].manualD = true; });
    $('#npOk').disabled = !itens.length || itens.some(t => t.erro);
  };
  const calcular = () => {
    const antes = itens, extra = { 75: {}, 120: {} };
    itens = $('#npItens').value.split('\n').map(l => l.trim()).filter(Boolean).map((l, n) => {
      const t = lerTitulo(l);
      if (!t) return { erro: l };
      const a = antes[n] && antes[n].linha === l ? antes[n] : null;
      const m = a?.manualM ? a.maquina : maquinaPara(t), k = t.kgBobina * t.bobinas;
      const quer = $('#npAg').value;
      let antesDoDia = quer;
      for (let v = 0, n = 0; quer && n < 3 && v < 60; v++) { antesDoDia = somaDias(antesDoDia, -1); if (diaUtil(m, antesDoDia)) n++; }
      const data = a?.manualD ? a.data : quer ? (antesDoDia > hoje() ? antesDoDia : somaUteis(m, hoje(), 1)) : (previsao(m, k, extra[m]).entra || somaUteis(m, hoje(), 1));
      extra[m][data] = (extra[m][data] || 0) + k;
      return { ...t, linha: l, maquina: m, data, manualM: a?.manualM, manualD: a?.manualD };
    });
    desenhar();
  };
  $('#npItens').oninput = calcular;
  $('#npAg').onchange = calcular;
  d.querySelector('[data-fechar]').onclick = () => d.close();
  $('#npOk').onclick = () => {
    const cliente = $('#npCli').value.trim();
    if (!cliente) return toast('Informe o cliente.');
    for (const { linha, manualM, manualD, cliente: _c, pedido: _p, ...t } of itens)
      DB.itens.push({ id: uid(), status: 'entrar', ...t, cliente, pedido: $('#npNum').value.trim(), etiqueta: $('#npEtq').value, dataPedido: hoje(), ...($('#npAg').value ? { agendado: $('#npAg').value } : {}), pos: proxPos(t.maquina, t.data) });
    d.close(); salvar(); render();
    toast(itens.length === 1 ? 'Ordem programada.' : itens.length + ' ordens programadas.');
  };
  d.showModal();
  $('#npCli').focus();
}

// ---------- máquina parou ----------
function maquinaParou() {
  const d = $('#dlg'), h = hoje();
  d.innerHTML = `<div class="folha"><h1>A máquina parou</h1>
    <div class="form">
      <label class="c">Máquina<select id="paM">${MAQS.map(m => `<option value="${m}" ${m === Fila.maq ? 'selected' : ''}>${m} mm</option>`).join('')}</select></label>
      <label class="c">Motivo<select id="paMot">${['Manutenção', 'Falta de material', 'Falta de energia', 'Falta de operador', 'Folga', 'Feriado'].map(x => `<option>${x}</option>`).join('')}</select></label>
      <label class="c">A partir de<input type="date" id="paD" value="${h}"></label>
      <label class="c">Dias parada<input type="number" id="paN" min="1" max="30" value="1"></label>
    </div>
    <div id="paPrev"></div>
    ${PILOTO ? `<p class="nota">${AVISO_TRELLO}</p>` : ''}
    <div class="rod"><button class="s" data-fechar>Cancelar</button><button class="b" id="paOk">Parar e empurrar a fila</button></div></div>`;
  const plano = () => {
    const m = $('#paM').value, ini = $('#paD').value || h, n = Math.min(30, Math.max(1, +$('#paN').value || 1));
    const parados = [];
    for (let x = diaUtil(m, ini) ? ini : somaUteis(m, ini, 1); parados.length < n; x = somaUteis(m, x, 1)) parados.push(x);
    return { m, parados, itens: DB.itens.filter(i => i.maquina === m && i.status === 'entrar' && i.data >= ini) };
  };
  const ver = () => {
    const p = plano(), cli = [...new Set(p.itens.map(i => i.cliente).filter(Boolean))];
    $('#paPrev').innerHTML = `<div class="aviso">${p.itens.length ? `${p.itens.length} ordens (${t1(soma(p.itens, kgProg))}) andam ${p.parados.length} ${p.parados.length === 1 ? 'dia' : 'dias'} de trabalho para a frente.` : 'Nenhuma ordem programada a partir desse dia.'}</div>${cli.length ? `<p class="nota"><b>Clientes para avisar:</b> ${cli.map(esc).join(', ')}</p>` : ''}`;
  };
  d.querySelectorAll('select,input').forEach(x => x.onchange = ver);
  d.querySelector('[data-fechar]').onclick = () => d.close();
  $('#paOk').onclick = () => {
    const p = plano(), motivo = $('#paMot').value;
    // as datas novas são contadas antes de marcar os dias parados, senão o empurrão conta em dobro
    const novas = new Map(p.itens.map(i => [i.id, somaUteis(p.m, i.data, p.parados.length)]));
    const dias = p.parados.map(x => ({ id: uid(), diaTodo: true, data: x, maquina: p.m, motivo }));
    d.close(); DB.paradas.push(...dias);
    comDesfazer(p.itens, 'Fila da ' + p.m + ' mm reprogramada.', i => { i.data = novas.get(i.id); }, () => { const ids = new Set(dias.map(x => x.id)); DB.paradas = DB.paradas.filter(x => !ids.has(x.id)); });
  };
  ver(); d.showModal();
}

// ---------- Fábrica ----------
// Dois números: o que a máquina rodou de fato (com a resina que teve) e o que ela aguenta no papel.
function dadosMaq(m) {
  const p = previsao(m), ab = DB.itens.filter(i => i.maquina === m && aberta(i)), r = ab.find(i => i.status === 'processo');
  const ag = ab.filter(agendada), risco = agendadasEmRisco(m), teo = capacidadeTeorica(m);
  const real = p.cap?.kg, folga = !!(real && teo && teo > real * 1.15);
  const sem = folga && p.total ? previsao(m, 0, {}, null, teo).fim : null;
  return { p, ab, r, ag, risco, teo, real, folga, sem };
}
// Uma tabela com as duas máquinas lado a lado (o título de cada coluna escolhe a máquina e recebe ordens arrastadas)
function tabelaMaquinas() {
  const D = Object.fromEntries(MAQS.map(m => [m, dadosMaq(m)]));
  const linha = (rot, f, dica = '') => `<tr><th scope="row" ${dica ? `title="${esc(dica)}"` : ''}>${rot}</th>${MAQS.map(m => `<td>${f(D[m], m)}</td>`).join('')}</tr>`;
  const notas = MAQS.filter(m => D[m].folga).map(m => {
    const d = D[m];
    return `${m} mm: ${d.sem && d.p.fim && d.sem < d.p.fim ? `com resina de sobra a fila acabaria em <b>${dCurto(d.sem)}</b> (hoje: ${dCurto(d.p.fim)}).` : `folga de ${t1(d.teo - d.real)}/dia, pode ser material ou pedido; a confirmar com o Guilherme.`}`;
  });
  return `<div class="tmaq-w"><table class="tmaq"><thead><tr><td></td>${MAQS.map(m => `<th scope="col"><button class="placa ${m === Fila.maq ? 'on' : ''}" data-maq="${m}"><i></i>${m} mm</button></th>`).join('')}</tr></thead><tbody>
    ${linha('Fila até', d => !d.p.total ? 'sem fila' : d.p.fim ? `<b>${dCurto(d.p.fim)}</b>` : `<b>${t1(d.p.total)}</b> na fila`)}
    ${linha('Pedido novo entra', d => d.p.entra ? `<b>${dCurto(d.p.entra)}</b>` : d.p.cap ? 'sem dia livre' : '<span class="mudo">depois de 5 dias de produção</span>')}
    ${linha('Roda por dia', d => d.real ? `<b>${t1(d.real)}</b>` : '—', 'Média por dia útil do que foi marcado como pronto')}
    ${linha('Aguenta por dia', d => d.teo ? `<b>${t1(d.teo)}</b>` : '—', 'Capacidade da extrusora: kg por hora × horas de trabalho, sem contar trocas')}
    ${linha('Em aberto', d => `${d.ab.length} ${d.ab.length === 1 ? 'ordem' : 'ordens'} · ${t1(soma(d.ab, kgProg))}`)}
    ${linha('Cliente agendou', d => d.ag.length ? `${t1(soma(d.ag, kgProg))}${d.risco ? ` <span class="ruimtxt">(${t1(d.risco)} podem atrasar)</span>` : ''}` : '—')}
    ${linha('Rodando agora', d => d.r ? esc(d.r.cliente || produtoDe(d.r)) : '<span class="mudo">nenhuma</span>')}
  </tbody></table></div>${notas.length ? `<p class="nota">${notas.join(' ')}</p>` : ''}`;
}
function reguaDias(m, ab) {
  const h = hoje(), cap = capacidade(m), c = cargaPorDia(m);
  const ultimo = ab.reduce((a, i) => i.data > a ? i.data : a, h);
  const n = Math.min(42, Math.max(21, dias(h, ultimo) + 2));
  let o = '';
  for (let k = 0, d = h; k < n; k++, d = somaDias(d, 1)) {
    const par = diaParado(m, d), util = diaUtil(m, d), v = c[d] || 0, q = cap ? Math.round(v / cap.kg * 100) : null;
    const cls = !util && !v ? 'off' : q == null ? '' : q > 100 ? 'ruim' : q >= 85 ? 'quase' : 'bom';
    o += `<button class="d ${cls} ${d === Fila.dia ? 'on' : ''}" data-dia="${d}" title="${par ? esc(par.motivo) : ''}">
      <span>${semana(d)}</span><b>${dBR(d).slice(0, 5)}</b>
      <span class="niv"><i style="height:${Math.min(100, q ?? (v ? 50 : 0))}%"></i></span>
      <em>${v ? t1(v) : par ? esc(par.motivo) : util ? 'livre' : semana(d)}</em><small>${v && q != null ? q + '%' : '&nbsp;'}</small></button>`;
  }
  return `<div class="regua">${o}</div>`;
}
function linhaOrdem(i) {
  const h = hoje(), atraso = atrasada(i) ? dias(i.data, h) : 0;
  const est = esperaCorte(i) ? '<span class="est roda">No corte</span>' : i.status === 'produzido' ? '<span class="est feita">Pronta</span>' : i.status === 'processo' ? '<span class="est roda">Rodando</span>' : atraso ? `<span class="est ruim">${atraso} ${atraso === 1 ? 'dia' : 'dias'} atrás</span>` : agendada(i) ? `<span class="est agenda">Cliente: ${dBR(dataAgendada(i)).slice(0, 5)}</span>` : tituloDescontado(i) ? '<span class="est ruim">Título descontado</span>' : /prioridade/i.test(i.obs || '') ? '<span class="est ruim">Prioridade</span>' : corDe(i) !== 'Preta' ? `<span class="est cor">${corDe(i)}</span>` : '';
  return `<div class="lin ${i.status}" data-id="${i.id}" ${podeProgramar() && aberta(i) ? 'draggable="true"' : ''}>
    ${podeProgramar() && aberta(i) ? `<label class="sel"><input type="checkbox" data-sel="${i.id}" ${Fila.sel.has(i.id) ? 'checked' : ''} aria-label="Selecionar"></label>` : '<span class="sel"></span>'}
    <button class="abre" data-abrir="${i.id}">
      <b class="med">${esc(produtoDe(i).replace(/^Lona /, ''))}</b>
      <span class="cli">${esc(i.cliente || 'sem cliente')}</span>
      <span class="ped">${esc(i.pedido || '—')}</span>
      <span class="bob">${i.bobinas ? fmt(i.bobinas) + ' bob.' : ''}</span>
      <span class="kgs">${kg(kgProg(i))}</span>
      <span class="etq">${i.etiqueta ? `<i style="background:${COR_ETQ[i.etiqueta]}"></i>${esc(i.etiqueta)}` : ''}</span>
      ${est || '<span></span>'}
    </button>
    ${aberta(i) ? `<button class="pronta" data-baixa="${i.id}">Pronta</button>` : esperaCorte(i) ? `<button class="pronta" data-cortado="${i.id}">Saiu do corte</button>` : '<span></span>'}
  </div>`;
}
function resumoDoDia(m, D, lista) {
  const feitas = lista.filter(i => !aberta(i)), par = DB.paradas.filter(p => p.data === D && p.maquina === m && !p.diaTodo);
  const prog = soma(lista, kgProg), prd = feitas.length ? soma(feitas, i => i.kgBoa ?? kgProg(i)) : null;
  const comRef = feitas.filter(i => i.refugo != null), min = soma(par, p => p.minutos);
  const hs = DB.horas.filter(x => x.data === D && x.maquina === m);
  const rot = [...new Set(hs.map(x => x.hora))].sort();
  return `<div class="kpis">${kpi('Programado', prog ? kg(prog) : null, 'nada')}${kpi('Produzido', prd == null ? null : kg(prd), 'sem baixa')}${kpi('Refugo', comRef.length ? kg(soma(comRef, i => i.refugo)) : null)}${kpi('Cumprimento', prd != null && prog ? pct(prd / prog * 100) : null, 'sem baixa')}${kpi('Tempo parado', par.length ? Math.floor(min / 60) + 'h ' + (min % 60) + 'min' : null, 'sem paradas')}${kpi('Motivos de parada', par.length ? [...new Set(par.map(p => esc(p.motivo)))].join(', ') : null, 'sem paradas')}</div>
    ${podeMarcarDia() ? `<div class="barra" style="margin-top:12px"><button class="s" data-parada>+ Parada de algumas horas</button><button class="s" data-hora>+ Produção por hora</button>${diaParado(m, D) ? '<button class="s" data-liberar>Liberar este dia</button>' : ''}</div>` : ''}
    ${rot.length ? graficoBarras(rot, [{ nome: m + ' mm', cor: '#d9531e', v: rot.map(r => soma(hs.filter(x => x.hora === r), x => x.kg)) }]) : ''}`;
}

TELAS.fabrica = el => {
  const antes = el.querySelector('.regua')?.scrollLeft || 0;
  const m = Fila.maq, h = hoje(), q = Fila.busca.toLowerCase().trim();
  const daMaq = DB.itens.filter(i => i.maquina === m), ab = daMaq.filter(aberta);
  for (const id of Fila.sel) if (!ab.some(i => i.id === id)) Fila.sel.delete(id);
  const atras = ab.filter(atrasada), agend = ab.filter(agendada), semData = ab.filter(i => !i.data && !agendada(i));
  const naFila = ab.filter(i => i.data && !atrasada(i) && !agendada(i));
  const cap = capacidade(m), c = cargaPorDia(m);
  const estour = cap ? Object.keys(c).filter(d => c[d] > cap.kg) : [];
  const sete = daMaq.filter(i => !aberta(i) && i.dataFim > somaDias(h, -7) && i.dataFim <= h);
  let lista = ab;
  if (q) lista = daMaq.filter(i => [i.pedido, i.cliente, produtoDe(i), i.obs, i.etiqueta].join(' ').toLowerCase().includes(q));
  else if (Fila.dia) lista = daMaq.filter(i => aberta(i) ? i.data === Fila.dia || (Fila.dia === h && i.data && i.data < h) : (i.dataFim || i.data) === Fila.dia);
  else if (Fila.filtro === 'atrasadas') lista = atras;
  else if (Fila.filtro === 'semdata') lista = semData;
  else if (Fila.filtro === 'fila') lista = naFila;
  else if (Fila.filtro === 'agendadas') lista = agend;
  else if (Fila.filtro === 'corte') lista = daMaq.filter(esperaCorte);
  else if (Fila.filtro === 'estourados') lista = ab.filter(i => estour.includes(i.data < h ? h : i.data));
  const grupos = {};
  for (const i of lista) { const g = !i.data && aberta(i) ? 'z' : atrasada(i) ? '0' : aberta(i) ? (i.data < h ? h : i.data) : i.dataFim || i.data || 'z'; (grupos[g] ||= []).push(i); }
  const chaves = Object.keys(grupos).sort();
  const chip = (k, rot, n, cls = '') => `<button class="chip ${cls} ${Fila.filtro === k && !Fila.dia ? 'on' : ''}" data-filtro="${k}"><b>${n}</b>${rot}</button>`;
  const corpo = chaves.map(g => {
    const l = grupos[g].sort((a, b) => (aberta(b) - aberta(a)) || porPos(a, b)), k = soma(l, kgProg);
    let tit, info = `${l.length} ${l.length === 1 ? 'ordem' : 'ordens'} · ${t1(k)}`, cls = '';
    if (g === '0') { tit = 'Passou do dia programado'; cls = 'ruim'; }
    else if (g === 'z') tit = 'Sem data';
    else {
      tit = (g === h ? 'Hoje, ' : g === somaDias(h, 1) ? 'Amanhã, ' : '') + dCurto(g);
      if (cap && g >= h && !q) { const p = Math.round((c[g] || 0) / cap.kg * 100); if (p) { info += ` · ${p}% da máquina`; cls = p > 100 ? 'ruim' : p >= 85 ? 'quase' : ''; } }
    }
    const dia = /^\d{4}/.test(g) && g >= h;
    const miolo = `${dia && !q && !Fila.filtro ? avisoTrocas(m, g, DB.itens.filter(i => i.maquina === m && aberta(i) && i.data === g)) : ''}${l.map(linhaOrdem).join('')}`;
    if (!q && !Fila.dia && !Fila.filtro && (g === 'z' || (dia && g > somaUteis(m, h, 2)))) {
      const ab = Fila.dias.has(m + g);
      return `<details class="grupo" data-g="${m + g}" ${ab ? 'open' : ''}><summary><h3 class="${cls}" ${dia ? `data-solta="${g}"` : ''}><span>${tit}</span><small>${info}</small></h3></summary>${ab ? miolo : ''}</details>`;
    }
    return `<section class="grupo"><h3 class="${cls}" ${dia ? `data-solta="${g}"` : ''}><span>${tit}</span><small>${info}</small></h3>${miolo}</section>`;
  }).join('');

  el.innerHTML = `${tabelaMaquinas()}
    <div class="chips">${chip('', 'em aberto', ab.length)}${chip('atrasadas', 'passaram do dia', atras.length, atras.length ? 'ruim' : '')}${chip('fila', 'na fila', naFila.length)}${chip('agendadas', 'o cliente agendou', agend.length)}${chip('semdata', 'sem data', semData.length)}${chip('estourados', estour.length === 1 ? 'dia não cabe' : 'dias não cabem', estour.length, estour.length ? 'ruim' : '')}${daMaq.some(esperaCorte) ? chip('corte', 'no corte', daMaq.filter(esperaCorte).length) : ''}<span class="chip fixo"><b>${t1(soma(sete, i => i.kgBoa ?? kgProg(i)))}</b>prontas em 7 dias</span></div>
    ${faixaMaterial()}
    ${reguaDias(m, ab)}
    ${cap ? `<p class="nota legenda">Cada barra é o que está programado no dia contra o que a ${m} mm faz por dia (${t1(cap.kg)}, ${cap.origem}). O que passa de 100% escorre para os dias seguintes. Toque num dia para ver só ele.</p>` : ''}
    <div class="barra acao">
      <input type="search" id="fBusca" placeholder="Buscar cliente, pedido ou medida" value="${esc(Fila.busca)}" aria-label="Buscar">
      ${Fila.dia ? `<button class="s" data-todos>Ver todos os dias</button>` : ''}
      ${podeMarcarDia() && EU.perfil !== 'producao' ? '<button class="s" data-parou>A máquina parou</button>' : ''}
      ${podeProgramar() ? '<button class="b" data-novo>+ Pedido</button>' : ''}
    </div>
    ${Fila.dia && !q ? resumoDoDia(m, Fila.dia, lista) : ''}
    ${Fila.sel.size ? `<div class="lote"><b>${Fila.sel.size} ${Fila.sel.size === 1 ? 'selecionada' : 'selecionadas'} · ${t1(soma(ab.filter(i => Fila.sel.has(i.id)), kgProg))}</b><button class="b" data-prontas>Marcar ${Fila.sel.size === 1 ? 'pronta' : Fila.sel.size + ' prontas'}</button><label>Passar para <input type="date" id="loteDia"></label><label>Cliente agendou para <input type="date" id="loteAg"></label><button class="x" data-limpar>limpar</button></div>` : ''}
    <div class="ordens">${corpo || `<div class="vazio">${q ? 'Nada encontrado nesta máquina.' : 'Nada por aqui.'}</div>`}</div>`;

  const r = el.querySelector('.regua'); r.scrollLeft = antes;
  const on = (s, f) => el.querySelectorAll(s).forEach(f);
  on('[data-maq]', x => x.onclick = () => escolherMaq(x.dataset.maq));
  on('[data-filtro]', x => x.onclick = () => { Fila.filtro = x.dataset.filtro; Fila.dia = ''; Fila.busca = ''; render(); });
  on('.regua .d', x => x.onclick = () => { Fila.dia = Fila.dia === x.dataset.dia ? '' : x.dataset.dia; Fila.busca = ''; Prod.data = Fila.dia || h; Prod.maq = m; render(); });
  on('[data-todos]', x => x.onclick = () => { Fila.dia = ''; render(); });
  on('[data-abrir]', x => x.onclick = () => abrirFicha(x.dataset.abrir));
  on('[data-baixa]', x => x.onclick = () => darBaixa(x.dataset.baixa));
  on('[data-novo]', x => x.onclick = novoPedido);
  on('[data-material]', x => x.onclick = editarMaterial);
  on('[data-chegou]', x => x.onclick = chegouMenosMaterial);
  on('[data-apara]', x => x.onclick = () => organizarDia(m, x.dataset.apara));
  on('[data-cortado]', x => x.onclick = () => cortado(x.dataset.cortado));
  on('[data-parou]', x => x.onclick = maquinaParou);
  on('[data-parada]', x => x.onclick = novaParada);
  on('[data-hora]', x => x.onclick = novaHora);
  on('[data-liberar]', x => x.onclick = () => { DB.paradas = DB.paradas.filter(p => !(p.diaTodo && p.maquina === m && p.data === Fila.dia)); salvar(); render(); });
  on('details.grupo > summary', x => x.onclick = ev => { ev.preventDefault(); const k = x.parentElement.dataset.g; Fila.dias.has(k) ? Fila.dias.delete(k) : Fila.dias.add(k); render(); });
  on('[data-prontas]', x => x.onclick = () => { const l = ab.filter(i => Fila.sel.has(i.id)); Fila.sel.clear(); marcarProntas(l); });
  on('[data-limpar]', x => x.onclick = () => { Fila.sel.clear(); render(); });
  on('[data-sel]', x => x.onchange = () => { x.checked ? Fila.sel.add(x.dataset.sel) : Fila.sel.delete(x.dataset.sel); x.blur(); render(); });
  const lote = el.querySelector('#loteDia');
  if (lote) lote.onchange = () => {
    const d = lote.value; if (!d) return;
    let p = proxPos(m, d);
    for (const i of ab.filter(i => Fila.sel.has(i.id)).sort(porPos)) { i.data = d; i.pos = p; p += 1024; }
    const n = Fila.sel.size; Fila.sel.clear(); lote.blur(); salvar(); render(); toast(`${n} ${n === 1 ? 'ordem passou' : 'ordens passaram'} para ${dCurto(d)}`);
  };
  const lag = el.querySelector('#loteAg');
  if (lag) lag.onchange = () => {
    const d = lag.value; if (!d) return;
    for (const i of ab.filter(i => Fila.sel.has(i.id))) i.agendado = d;
    const n = Fila.sel.size; Fila.sel.clear(); lag.blur(); salvar(); render(); toast(`${n} ${n === 1 ? 'ordem agendada' : 'ordens agendadas'} pelo cliente para ${dCurto(d)}`);
  };
  const b = el.querySelector('#fBusca');
  b.oninput = () => { Fila.busca = b.value; render(); const n = $('#fBusca'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };

  on('.lin[draggable]', x => {
    x.ondragstart = ev => { Fila.arrastando = x.dataset.id; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', x.dataset.id); };
    x.ondragend = () => { Fila.arrastando = null; on('.alvo', a => a.classList.remove('alvo')); };
  });
  const alvo = (x, soltar) => {
    x.ondragover = ev => { if (Fila.arrastando) { ev.preventDefault(); x.classList.add('alvo'); } };
    x.ondragleave = () => x.classList.remove('alvo');
    x.ondrop = ev => { ev.preventDefault(); const id = Fila.arrastando; Fila.arrastando = null; if (id) soltar(id); };
  };
  if (podeProgramar()) {
    on('.regua .d', x => alvo(x, id => moverPara(id, m, x.dataset.dia)));
    on('[data-solta]', x => alvo(x, id => moverPara(id, m, x.dataset.solta)));
    on('.lin[draggable]', x => alvo(x, id => { const t = acharItem(x.dataset.id); moverPara(id, m, t.data || '', t.id); }));
    on('.placa', x => alvo(x, id => { moverPara(id, x.dataset.maq, acharItem(id).data || ''); toast('Passou para a ' + x.dataset.maq + ' mm'); }));
  }
};

// ---------- Minha máquina (operador, celular) ----------
TELAS.maquina = el => {
  const m = Fila.maq, h = hoje(), cap = capacidade(m);
  const ab = DB.itens.filter(i => i.maquina === m && aberta(i) && i.data).sort((a, b) => (b.status === 'processo') - (a.status === 'processo') || a.data.localeCompare(b.data) || porPos(a, b));
  const agora = ab[0], depois = ab.slice(1, 9);
  const feitoHoje = soma(DB.itens.filter(i => i.maquina === m && !aberta(i) && i.dataFim === h), i => i.kgBoa ?? kgProg(i));
  const roda = agora?.status === 'processo', p = roda ? Math.min(100, (agora.kgFeito || 0) / (kgProg(agora) || 1) * 100) : 0;
  el.innerHTML = `<div class="operador">
    <div class="seg">${MAQS.map(x => `<button class="${x === m ? 'on' : ''}" data-maq="${x}">${x} mm</button>`).join('')}</div>
    <div class="hojeop"><span>Hoje</span><b>${t1(feitoHoje)}${cap ? ` de ${t1(cap.kg)}` : ''}</b><span class="trilho"><i style="width:${cap ? Math.min(100, feitoHoje / cap.kg * 100) : 0}%"></i></span></div>
    ${agora ? `<div class="agora">
      <div class="olho">${roda ? `Rodando desde ${esc(agora.horaInicio || '')}` : atrasada(agora) ? 'A próxima · passou do dia' : agora.data <= h ? 'A próxima · hoje' : 'A próxima · ' + dCurto(agora.data)}</div>
      <div class="medida">${esc(produtoDe(agora).replace(/^Lona /, ''))}</div>
      <div class="quem">${esc(agora.cliente || 'sem cliente')}${agora.pedido ? ' · ' + esc(agora.pedido) : ''}</div>
      <div class="quanto">${agora.bobinas ? `<b>${fmt(agora.bobinas)}</b> bobinas · ` : ''}<b>${kg(kgProg(agora))}</b></div>
      ${roda ? `<span class="trilho"><i style="width:${p}%"></i></span><div class="quanto">${kg(agora.kgFeito || 0)} feitos${agora.kgBobina ? ` · ${fmt(Math.floor((agora.kgFeito || 0) / agora.kgBobina))}${agora.bobinas ? ' de ' + fmt(agora.bobinas) : ''} bobinas` : ''}</div>` : ''}
      ${agora.obs && !agora.trello ? `<div class="quem">${esc(agora.obs)}</div>` : ''}
      <div class="grandes">${roda ? `${agora.kgBobina ? '<button class="b" data-ac="bobina">+1 bobina</button>' : ''}<button class="b" data-ac="baixa">Pronta</button><button class="s" data-ac="apontar">Apontar kg</button>` : `<button class="b" data-ac="comecar">Começar</button><button class="s" data-ac="baixa">Já está pronta</button>`}<button class="s" data-ac="parou">Parou</button></div>
    </div>` : '<div class="vazio">Nada programado nesta máquina.</div>'}
    ${depois.length ? `<div class="fila-op"><h2>Depois</h2><div class="depois">${depois.map((i, n) => `<button data-abrir="${i.id}"><i>${n + 1}</i><span><b>${esc(produtoDe(i).replace(/^Lona /, ''))}</b><small>${esc(i.cliente || 'sem cliente')} · ${dCurto(i.data)}</small></span><em>${kg(kgProg(i))}</em></button>`).join('')}</div></div>` : ''}
  </div>`;
  el.querySelectorAll('[data-maq]').forEach(x => x.onclick = () => escolherMaq(x.dataset.maq));
  el.querySelectorAll('[data-abrir]').forEach(x => x.onclick = () => abrirFicha(x.dataset.abrir));
  el.querySelectorAll('.grandes [data-ac]').forEach(x => x.onclick = () => ({
    comecar: () => comecar(agora.id), bobina: () => maisUmaBobina(agora.id), baixa: () => darBaixa(agora.id), apontar: () => apontar(agora.id),
    parou: () => { Prod.data = h; Prod.maq = m; novaParada(); }
  })[x.dataset.ac]());
};

// Faixa fina sob o menu: o que já passou do dia programado (aparece em todas as telas, some quando não há nada)
function alertaTopo(id) {
  const a = $('#alerta'); if (!a) return;
  const l = id === 'apresentacao' ? [] : DB.itens.filter(atrasada);
  const falha = typeof TRELLO !== 'undefined' && TRELLO && /^Falhou/.test(TRELLO.resultado || '') ? TRELLO : null;
  a.hidden = !l.length && !falha;
  if (a.hidden) return;
  a.innerHTML = (l.length ? `<b>${l.length} ${l.length === 1 ? 'ordem passou' : 'ordens passaram'} do dia programado</b><span class="n">${t1(soma(l, kgProg))}</span><a href="#fabrica" id="verAtraso">Ver as ordens</a>` : '') +
    (falha ? `<span class="trf"><b>A leitura do Trello falhou</b> em ${new Date(falha.ultima).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}. A Torre continua com os dados que tem. ${['gestor', 'pcp'].includes(EU.perfil) ? '<a href="#dados">Ver em Dados e Trello</a>' : 'Se a fila parecer velha, avise o gestor.'}</span>` : '');
  if (l.length) $('#verAtraso').onclick = () => { Fila.filtro = 'atrasadas'; Fila.dia = ''; Fila.busca = ''; if (location.hash === '#fabrica') render(); };
}
