// Pedidos em linha do tempo (método Timeline do Negócio): uma linha por pedido, todos no mesmo eixo de semanas.
// A data "sai" é calculada: as ordens rodam na sequência em que estão programadas, no ritmo de cada máquina.
function saidas(m) {
  const cap = capacidade(m), out = new Map();
  if (!cap) return out;
  const l = DB.itens.filter(i => i.maquina === m && aberta(i) && i.data).sort((a, b) => a.data.localeCompare(b.data) || porPos(a, b));
  let d = hoje(), resta = diaUtil(m, d) ? cap.kg : 0;
  for (const i of l) {
    let k = kgProg(i) || 0;
    for (let v = 0; v < 800 && (k > 0 || d < i.data); v++) {
      if (d >= i.data && resta > 0) { const f = Math.min(k, resta); k -= f; resta -= f; if (k <= 0) break; }
      d = somaDias(d, 1); resta = diaUtil(m, d) ? cap.kg : 0;
    }
    out.set(i.id, d);
  }
  return out;
}

function comDesfazer(itens, texto, mudar, volta) {
  const antes = itens.map(i => [i.id, JSON.stringify(i)]);
  itens.forEach(mudar);
  salvar(); render();
  document.querySelector('.desfazer')?.remove();
  const b = document.createElement('div');
  b.className = 'desfazer';
  b.innerHTML = `<span>${esc(texto)}</span><button>Desfazer</button>`;
  b.querySelector('button').onclick = () => {
    for (const [id, s] of antes) { const k = DB.itens.findIndex(x => x.id === id); if (k >= 0) DB.itens[k] = JSON.parse(s); }
    volta?.();
    b.remove(); salvar(); render();
  };
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 9000);
}
function marcarProntas(itens) {
  const l = itens.filter(aberta);
  if (!l.length) return;
  comDesfazer(l, l.length === 1 ? '1 ordem marcada como pronta.' : `${l.length} ordens marcadas como prontas.`,
    i => Object.assign(i, { status: 'produzido', kgBoa: kgProg(i), refugo: 0, dataFim: hoje(), horaFim: new Date().toTimeString().slice(0, 5), paradaMotivo: '', feitoPor: EU?.nome || '' }));
}

function montarPedidos() {
  const sai = { 75: saidas('75'), 120: saidas('120') }, g = {}, max = l => l.filter(Boolean).sort().at(-1) || '';
  for (const i of DB.itens) {
    const k = i.pedido || 'sem nº · ' + (i.cliente || '?');
    (g[k] ||= { num: k, itens: [] }).itens.push(i);
  }
  return Object.values(g).map(p => {
    const abertas = p.itens.filter(aberta), corte = p.itens.filter(esperaCorte).length;
    const datas = abertas.map(i => i.data).filter(Boolean).sort();
    const ag = max(p.itens.filter(agendada).map(dataAgendada)), prog = datas.at(-1) || '';
    const previsto = max(abertas.map(i => sai[i.maquina]?.get(i.id)));
    const promessa = ag || prog;
    return {
      ...p, abertas, corte, ag, prog, promessa, previsto,
      ab: abertas.length + corte,
      ini: datas[0] || '',
      sai: previsto || prog,
      semData: abertas.length - datas.length,
      atrasado: p.itens.some(atrasada),
      passa: !!previsto && !!promessa && previsto > promessa,
      fim: max(p.itens.filter(i => !aberta(i)).map(i => i.dataFim)),
      entregue: p.itens.every(i => i.entregaReal),
      kt: soma(p.itens, kgProg),
      kf: soma(p.itens.filter(i => !aberta(i)), kgProg),
      cliente: p.itens[0].cliente || 'sem cliente',
      maqs: [...new Set(p.itens.map(i => i.maquina))].sort()
    };
  });
}

function respostaCliente(p) {
  const n = /^sem nº/.test(p.num) ? 'O seu pedido' : 'O pedido ' + p.num;
  if (!p.ab) return `Olá! ${n} está pronto.`;
  if (!p.abertas.length) return `Olá! ${n} já saiu da extrusora e está no corte.`;
  if (!p.sai || p.semData) return `Olá! ${n} está na nossa programação. Assim que tivermos a data fechada eu aviso.`;
  return `Olá! ${n} está na programação, com previsão de ficar pronto em ${dBR(p.sai)}.`;
}

const TL = { n: 120 };
// ---------- Quem mexeu em cada ordem (histórico gravado pelo banco; ninguém consegue apagá-lo pela tela) ----------
const HIST = {};
const CAMPO = { status: 'situação', data: 'dia programado', maquina: 'máquina', bobinas: 'bobinas', cliente: 'cliente', produto: 'produto', pedido: 'pedido', largura: 'largura', comprimento: 'comprimento', kgBoa: 'kg bons', refugo: 'refugo', agendado: 'dia combinado', etiqueta: 'etiqueta', dataFim: 'dia pronto', feitoPor: 'feito por' };
const VALOR = v => v === null || v === undefined || v === '' ? 'vazio' : /^\d{4}-\d\d-\d\d$/.test(v) ? dBR(v) : String(v);
const rotOrdem = id => { const o = DB.itens.find(x => x.id === id); return o ? `${o.produto || ''}`.replace('Lona ', '') : 'ordem'; };
function histHtml(rows) {
  if (!rows) return '<p class="nota">Carregando quem mexeu neste pedido…</p>';
  if (!rows.length) return '<p class="nota">Ninguém mexeu neste pedido desde que o histórico começou (18/12/2026).</p>';
  const u = rows[0];
  return `<details class="histl"><summary><b>Última alteração:</b> ${esc(u.nome)}, ${quando(u.em)} <span>· ver quem mexeu</span></summary><ul>${rows.map(r => {
    const campos = Object.entries(r.mudou || {});
    const que = r.acao === 'apagou' ? 'apagou a ordem' : r.acao === 'criou' ? 'criou a ordem'
      : campos.slice(0, 3).map(([k, v]) => `${CAMPO[k] || k}: ${esc(VALOR(v[0]))} → ${esc(VALOR(v[1]))}`).join('; ') + (campos.length > 3 ? ` e mais ${campos.length - 3}` : '');
    return `<li><span>${quando(r.em)}</span> <b>${esc(r.nome)}</b> · ${esc(rotOrdem(r.item))} · ${que}</li>`;
  }).join('')}</ul></details>`;
}
async function quemApagou() {
  const d = $('#dlg');
  d.innerHTML = '<form method="dialog"><h1>Ordens apagadas</h1><div class="vazio">Carregando…</div></form>';
  d.showModal();
  const { data, error } = await sb.from('poli_historico').select('em,nome,mudou').eq('acao', 'apagou').order('em', { ascending: false }).limit(50);
  if (error) { d.querySelector('.vazio').textContent = error.message; return; }
  d.innerHTML = `<form method="dialog"><h1>Ordens apagadas</h1><p class="nota">As últimas 50. O histórico começou em 18/12/2026 e ninguém, nem o gestor, consegue editar ou apagar estes registros.</p>${tabela(['Quando', 'Quem apagou', 'Cliente', 'Pedido', 'Produto'], data.map(r => [quando(r.em), esc(r.nome), esc(r.mudou.cliente || '—'), esc(r.mudou.pedido || '—'), esc(String(r.mudou.produto || '').replace('Lona ', ''))]), 'Nenhuma ordem foi apagada desde que o histórico começou.')}<div class="rod"><button class="b">Fechar</button></div></form>`;
}

TELAS.pedidos = el => {
  const h = hoje(), q = Fila.pedBusca.toLowerCase().trim(), todos = montarPedidos();
  const seg = somaDias(h, -((new Date(h + 'T12:00').getDay() + 6) % 7)), dom = somaDias(seg, 6), dom2 = somaDias(seg, 13);
  const comData = p => p.ab && p.sai;
  const F = [
    ['abertos', 'em aberto', p => p.ab],
    ['atrasados', 'passaram do dia', p => p.atrasado, 'ruim'],
    ['semana', 'saem esta semana', p => comData(p) && p.sai <= dom],
    ['proxima', 'semana que vem', p => comData(p) && p.sai > dom && p.sai <= dom2],
    ['depois', 'mais para frente', p => comData(p) && p.sai > dom2],
    ['agendados', 'o cliente agendou', p => p.ag],
    ['semdata', 'sem data', p => p.semData],
    ['prontos', 'prontos para entregar', p => !p.ab && !p.entregue && p.fim >= somaDias(h, -30)],
    ['todos', 'todos', () => true]
  ];
  if (!F.some(f => f[0] === Fila.ped)) Fila.ped = 'abertos';
  const filtro = F.find(f => f[0] === Fila.ped)[2];
  const lista = todos.filter(p => q ? [p.num, ...p.itens.flatMap(i => [i.cliente, produtoDe(i)])].join(' ').toLowerCase().includes(q) : filtro(p))
    .sort((a, b) => !a.ab && !b.ab ? (b.fim || '').localeCompare(a.fim || '') : (b.ab > 0) - (a.ab > 0) || (b.atrasado - a.atrasado) || (a.sai || '9').localeCompare(b.sai || '9'));

  // um eixo só: da semana passada até sete semanas à frente
  const ini = somaDias(seg, -7), N = 56;
  const pc = d => Math.max(0, Math.min(100, (dias(ini, d) + .5) / N * 100));
  const faixa = (a, b, cls) => { const x = pc(a); return `<i class="${cls}" style="left:${x}%;width:${Math.max(1.2, pc(b) - x)}%"></i>`; };
  const trilha = p => {
    let o = '';
    if (p.ab && p.ini) {
      const ate = p.passa ? (p.promessa > p.ini ? p.promessa : p.ini) : p.sai;
      o += faixa(p.ini, ate, 'b');
      if (p.passa) o += faixa(ate, p.previsto, 'b r');
    }
    for (const i of p.itens) {
      const d = aberta(i) ? i.data : i.dataFim;
      if (d && d >= ini) o += `<s class="${aberta(i) ? '' : 'ok'}" style="left:${pc(d)}%"></s>`;
    }
    if (p.ag) o += `<u style="left:${pc(p.ag)}%"></u>`;
    return `<span class="trk"><b class="sem-on" style="left:12.5%"></b>${o}<b class="agora-l" style="left:${pc(h)}%"></b></span>`;
  };
  const fala = p => {
    if (!p.ab) return p.entregue ? ['feita', 'Entregue', ''] : ['feita', p.fim ? 'Pronto ' + dBR(p.fim).slice(0, 5) : 'Pronto', ''];
    if (!p.abertas.length) return ['roda', 'No corte', ''];
    if (!p.sai) return ['', 'Sem data', ''];
    const sub = p.ag ? 'cliente quer ' + dBR(p.ag).slice(0, 5) : p.atrasado ? 'passou do dia' : p.semData ? '+ itens sem data' : p.passa ? 'programado ' + dBR(p.prog).slice(0, 5) : '';
    return [p.atrasado || (p.ag && p.passa) ? 'ruim' : p.ag ? 'agenda' : '', 'sai ' + dCurto(p.sai), sub];
  };
  const prog = podeProgramar();
  const linha = p => {
    const [cls, txt, sub] = fala(p);
    return `<details class="tlp" data-num="${esc(p.num)}" ${p.num === Fila.aberto ? 'open' : ''}><summary>
      <span class="quem"><b>${esc(p.cliente)}</b><small>${esc(p.num)} · ${t1(p.kt)}${p.kt && p.kf && p.ab ? ` · ${fmt(p.kf / p.kt * 100)}% pronto` : ''}</small></span>
      ${trilha(p)}
      <span class="sai ${cls}"><b>${txt}</b>${sub ? `<small>${sub}</small>` : ''}</span>
    </summary>${p.num === Fila.aberto ? `<div class="acoes">
      <button class="s" data-copiar>Copiar resposta para o cliente</button>
      ${p.abertas.length ? '<button class="s" data-tudo>Tudo pronto</button>' : ''}
      ${!p.ab && !p.entregue ? '<button class="b" data-entregue>Entregue hoje</button>' : ''}
      ${prog && p.abertas.length ? `<label>Passar tudo para<input type="date" data-mover></label><label>Cliente agendou para<input type="date" data-agendar value="${esc(p.ag)}"></label>${PILOTO ? `<p class="nota">${AVISO_TRELLO}</p>` : ''}` : ''}
    </div><div class="hist" data-hist="${esc(p.itens.map(i => i.id).join(','))}">${histHtml(HIST[p.num]?.rows)}</div>${[...p.itens].sort((a, b) => (a.data || '9').localeCompare(b.data || '9')).map(linhaOrdem).join('')}` : ''}</details>`;
  };
  let semanas = '';
  for (let k = 0; k < 8; k++) { const d = somaDias(ini, k * 7); semanas += `<span class="${d === seg ? 'on' : ''}">${dBR(d).slice(0, 5)}</span>`; }
  const chip = ([k, rot, f, c]) => `<button class="chip ${c || ''} ${k === Fila.ped && !q ? 'on' : ''}" data-ped="${k}"><b>${todos.filter(f).length}</b>${rot}</button>`;
  el.innerHTML = topo('Pedidos', 'Quando sai o pedido de cada cliente') + `
    <div class="chips">${F.map(chip).join('')}</div>
    <div class="barra acao"><input type="search" id="pBusca" placeholder="Buscar cliente, nº do pedido ou medida" value="${esc(Fila.pedBusca)}" aria-label="Buscar">
      <button class="s" onclick="location.hash='comercial'">Análises</button>
      <button class="s" onclick="quemApagou()">Ordens apagadas</button>
      ${prog ? '<button class="b" data-novo>+ Pedido</button>' : ''}</div>
    ${lista.length ? `<p class="tl-leg"><i class="b"></i>em produção <i class="b r"></i>passa do dia programado ou combinado <i class="u"></i>dia que o cliente quer <i class="sq"></i>ordem programada <i class="sq ok"></i>ordem pronta. A data "sai" é uma previsão pelo ritmo de cada máquina.</p><div class="tl"><div class="tl-eixo"><span class="cab">Cliente · pedido · total</span><span class="sem">${semanas}</span><span class="cab d">Previsão</span></div>
      ${lista.slice(0, TL.n).map(linha).join('')}</div>
      ${lista.length > TL.n ? `<div class="barra" style="margin-top:12px"><button class="s" data-mais>Mostrar mais ${lista.length - TL.n}</button></div>` : ''}` : '<div class="vazio">Nenhum pedido aqui.</div>'}`;

  const on = (s, f) => el.querySelectorAll(s).forEach(f);
  on('[data-ped]', x => x.onclick = () => { Fila.ped = x.dataset.ped; Fila.pedBusca = ''; TL.n = 120; render(); });
  on('[data-mais]', x => x.onclick = () => { TL.n += 120; render(); });
  on('[data-novo]', x => x.onclick = novoPedido);
  on('details.tlp > summary', x => x.onclick = ev => { ev.preventDefault(); const n = x.parentElement.dataset.num; Fila.aberto = Fila.aberto === n ? '' : n; render(); });
  on('.hist', async x => {
    const num = x.closest('details').dataset.num;
    if (HIST[num] && Date.now() - HIST[num].t < 60e3) return;
    const { data, error } = await sb.from('poli_historico').select('em,nome,item,acao,mudou').in('item', x.dataset.hist.split(',')).order('em', { ascending: false }).limit(15);
    if (error) return;
    HIST[num] = { t: Date.now(), rows: data };
    if (x.isConnected) x.innerHTML = histHtml(data);
  });
  on('[data-abrir]', x => x.onclick = () => abrirFicha(x.dataset.abrir));
  on('[data-baixa]', x => x.onclick = () => darBaixa(x.dataset.baixa));
  on('[data-cortado]', x => x.onclick = () => cortado(x.dataset.cortado));
  on('.lin', x => x.removeAttribute('draggable'));
  on('.lin .sel', x => x.replaceWith(document.createElement('span')));
  const p = lista.find(x => x.num === Fila.aberto);
  if (p) {
    on('[data-copiar]', x => x.onclick = () => navigator.clipboard.writeText(respostaCliente(p)).then(() => toast('Copiado. É só colar no WhatsApp.'), () => toast(respostaCliente(p))));
    on('[data-tudo]', x => x.onclick = () => marcarProntas(p.abertas));
    on('[data-entregue]', x => x.onclick = () => comDesfazer(p.itens, 'Pedido marcado como entregue.', i => { i.entregaReal = i.entregaReal || h; }));
    on('[data-mover]', x => x.onchange = () => { if (x.value) { const d = x.value; x.blur(); comDesfazer(p.abertas, 'Pedido passado para ' + dCurto(d) + '.', i => { i.data = d; i.pos = proxPos(i.maquina, d); }); } });
    on('[data-agendar]', x => x.onchange = () => { if (x.value) { const d = x.value; x.blur(); comDesfazer(p.abertas, 'Cliente agendou para ' + dCurto(d) + '.', i => { i.agendado = d; }); } });
  }
  const b = el.querySelector('#pBusca');
  b.oninput = () => { Fila.pedBusca = b.value; render(); const n = $('#pBusca'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
};
