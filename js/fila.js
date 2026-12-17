// Programação: o fluxo que era feito no Trello. Uma coluna por dia, por máquina.
// Cada cartão é a mesma ordem (DB.itens) que aparece na Produção do dia e no Comercial.
const Fila = { maq: '75', busca: '', feitos: false, dias: 14, arrastando: null };
const COR_ETQ = { 'À vista - pago': '#7b4bb3', 'A receber': '#2563b0', 'Cresol': '#e0a800', 'Gold': '#c9372c', 'Firenze': '#2f8f4e', 'OUB': '#1c1917' };
const DIAS_PARADOS = ['Feriado', 'Folga', 'Manutenção'];
const podeProgramar = () => EU && ['gestor', 'pcp', 'comercial'].includes(EU.perfil);
const podeMarcarDia = () => EU && ['gestor', 'pcp', 'producao'].includes(EU.perfil);
const colunaDe = i => i.status === 'produzido' ? (i.data || i.dataFim || '') : (i.data || '');
const porPos = (a, b) => (a.pos ?? 1e15) - (b.pos ?? 1e15);
function proxPos(maq, data) {
  return Math.max(0, ...DB.itens.filter(i => i.maquina === maq && colunaDe(i) === data).map(i => i.pos || 0)) + 1024;
}

function criarRapido(ev, data) {
  ev.preventDefault();
  const campo = ev.target.q, texto = campo.value.trim();
  if (!texto) return;
  const t = lerTitulo(texto);
  if (!t) return toast('Escreva assim: 4x100x8 50 Big Cores 178874  (medidas, quantidade, cliente, pedido)');
  const depois = t.pedido ? texto.slice(texto.indexOf(t.pedido) + t.pedido.length).replace(/^[\s\-–]+/, '') : '';
  DB.itens.push({ id: uid(), status: 'entrar', material: 'pendente', ...t, maquina: Fila.maq, data, pos: proxPos(Fila.maq, data), dataPedido: hoje(), etiqueta: '', obs: depois });
  salvar(); render();
  document.querySelector(`.dia[data-dia="${data}"] .novo input`)?.focus();
}
function marcarFeito(id) {
  const i = acharItem(id);
  if (i.status === 'produzido') Object.assign(i, { status: i.dataInicio ? 'processo' : 'entrar', dataFim: '', horaFim: '', feitoPor: '' });
  else Object.assign(i, { status: 'produzido', dataFim: hoje(), horaFim: new Date().toTimeString().slice(0, 5), paradaMotivo: '', feitoPor: EU?.nome || '' });
  salvar(); render();
}
function moverPara(id, maq, data, antesDe) {
  const i = acharItem(id);
  if (!i || id === antesDe) return;
  const col = DB.itens.filter(x => x.id !== id && x.maquina === maq && colunaDe(x) === data && x.status !== 'produzido').sort(porPos);
  // cartões sem posição (vindos de antes) ganham uma, na ordem em que aparecem
  col.forEach((x, n) => x.pos = (n + 1) * 1024);
  const k = antesDe ? col.findIndex(x => x.id === antesDe) : -1;
  i.pos = k < 0 ? (col.length + 1) * 1024 : (k + .5) * 1024;
  i.maquina = maq; i.data = data;
  salvar(); render();
}
function pintar(id, etq) { acharItem(id).etiqueta = etq; salvar(); abrirCartao(id); render(); }
function marcarDia(data, motivo) {
  DB.paradas = DB.paradas.filter(p => !(p.diaTodo && p.data === data && p.maquina === Fila.maq));
  if (motivo) DB.paradas.push({ id: uid(), diaTodo: true, data, maquina: Fila.maq, motivo });
  salvar(); render();
}

function abrirCartao(id) {
  const i = acharItem(id), d = $('#dlg'), h = hoje(), outra = i.maquina === '75' ? '120' : '75';
  const prog = podeProgramar();
  d.innerHTML = `<div class="folha">
    <div class="id">Pedido ${esc(i.pedido || 'sem nº')} · ${esc(nomeMaq(i.maquina))}</div>
    <h1>${esc(produtoDe(i))}</h1>
    <div>${esc(i.cliente || 'sem cliente')}${i.bobinas ? ` · ${fmt(i.bobinas)} bobinas` : ''} · ${kg(kgProg(i))}</div>
    ${i.obs ? `<p class="nota">${esc(i.obs)}</p>` : ''}
    ${prog ? `<h2>Quando</h2><div class="opc">
      <button data-dia="${h}">Hoje</button><button data-dia="${somaDias(h, 1)}">Amanhã</button><button data-dia="">Sem data</button>
      <input type="date" value="${esc(i.data || '')}" aria-label="Escolher o dia"></div>
    <h2>Etiqueta</h2><div class="opc">${ETIQUETAS.map(e => `<button data-etq="${esc(e)}" class="${(i.etiqueta || '') === e ? 'on' : ''}">${e ? `<i style="background:${COR_ETQ[e]}"></i>${esc(e)}` : 'Sem etiqueta'}</button>`).join('')}</div>` : ''}
    <h2>Produção</h2><div class="opc">
      ${i.status === 'entrar' ? '<button data-ac="iniciar">Iniciar</button>' : ''}
      ${i.status === 'processo' ? '<button data-ac="apontar">Apontar kg</button>' : ''}
      ${i.status !== 'produzido' ? '<button data-ac="concluir">Concluir com kg e refugo</button>' : `<button data-ac="concluir">${i.kgBoa == null ? 'Informar kg e refugo' : 'Corrigir kg e refugo'}</button><button data-ac="feito">Desmarcar feito</button>`}
    </div>
    ${prog ? `<h2>Mais</h2><div class="opc"><button data-ac="maquina">Passar para a ${outra} mm</button><button data-ac="copiar">Duplicar</button><button data-ac="editar">Editar tudo</button><button data-ac="excluir">Excluir</button></div>` : ''}
    <div class="rod"><button class="s" data-ac="fechar">Fechar</button></div></div>`;
  d.querySelector('.folha').onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.etq !== undefined) return pintar(id, b.dataset.etq);
    if (b.dataset.dia !== undefined) { d.close(); return moverPara(id, i.maquina, b.dataset.dia); }
    d.close();
    ({
      iniciar: () => iniciar(id), apontar: () => apontar(id), concluir: () => concluir(id), feito: () => marcarFeito(id),
      editar: () => editarItem(id), excluir: () => excluirItem(id),
      maquina: () => { moverPara(id, outra, i.data || ''); toast('Passou para a ' + outra + ' mm'); },
      copiar: () => {
        const { id: _, trello, dataInicio, horaInicio, dataFim, horaFim, kgFeito, kgBoa, refugo, feitoPor, turno, paradaMotivo, entregaReal, ...resto } = i;
        DB.itens.push({ ...resto, id: uid(), status: 'entrar', pos: proxPos(i.maquina, i.data || '') }); salvar(); render();
      }
    })[b.dataset.ac]?.();
  };
  const dt = d.querySelector('input[type=date]');
  if (dt) dt.onchange = () => { d.close(); moverPara(id, i.maquina, dt.value); };
  if (!d.open) d.showModal();
}

function cartaoFila(i) {
  const feito = i.status === 'produzido', prio = /prioridade/i.test(i.obs || ''), nota = /j[aá] tem nota/i.test(i.obs || '');
  return `<div class="fc ${feito ? 'feito' : ''} ${i.status === 'processo' ? 'rodando' : ''}" data-id="${i.id}" ${podeProgramar() && !feito ? 'draggable="true"' : ''}>
    <i class="faixa-etq" style="background:${COR_ETQ[i.etiqueta] || 'transparent'}"></i>
    <button class="ok" data-feito="${i.id}" aria-label="${feito ? 'Desmarcar feito' : 'Marcar como feito'}">${feito ? '✓' : ''}</button>
    <button class="corpo" data-abrir="${i.id}">
      <b>${esc(produtoDe(i).replace(/^Lona /, ''))}</b>
      <span class="q">${i.bobinas ? fmt(i.bobinas) + ' bob. · ' : ''}${kg(kgProg(i))}</span>
      <span class="c">${esc(i.cliente || 'sem cliente')}${i.pedido ? ' · ' + esc(i.pedido) : ''}</span>
      <span class="t">${i.etiqueta ? `<em style="--cor:${COR_ETQ[i.etiqueta]}">${esc(i.etiqueta)}</em>` : ''}${i.status === 'processo' ? '<em style="--cor:#b8420f">Rodando</em>' : ''}${prio ? '<em style="--cor:#9f1f15">Prioridade</em>' : ''}${nota ? '<em style="--cor:#5e554d">Já tem nota</em>' : ''}${feito && i.kgBoa == null ? '<em style="--cor:#6e4700">Falta kg e refugo</em>' : ''}</span>
    </button>
  </div>`;
}
function colunaFila(chave, titulo, itens, classe) {
  const abertos = itens.filter(i => i.status !== 'produzido').sort(porPos);
  const feitos = itens.filter(i => i.status === 'produzido');
  const total = soma(itens, kgProg), ok = soma(feitos, kgProg);
  const parado = chave && chave !== 'atrasadas' && DB.paradas.find(p => p.diaTodo && p.data === chave && p.maquina === Fila.maq);
  const diaReal = chave !== 'atrasadas';
  return `<section class="dia ${classe} ${parado ? 'parado' : ''}" ${diaReal ? `data-dia="${chave}"` : ''}>
    <header><div><b>${titulo}</b><small>${itens.length ? `${fmt(total)} kg${feitos.length ? ` · ${fmt(ok)} kg feitos` : ''}` : ''}</small></div>
    ${diaReal && chave && podeMarcarDia() ? `<select data-marcar="${chave}" aria-label="Marcar o dia"><option value="">${parado ? 'Dia normal' : '⋯'}</option>${DIAS_PARADOS.map(m => `<option ${parado?.motivo === m ? 'selected' : ''}>${m}</option>`).join('')}</select>` : ''}</header>
    ${parado ? `<div class="motivo">${esc(parado.motivo)}</div>` : ''}
    <div class="lista">${abertos.map(cartaoFila).join('')}${Fila.feitos || Fila.busca ? feitos.map(cartaoFila).join('') : feitos.length ? `<div class="ocultos">${feitos.length} ${feitos.length === 1 ? 'feita' : 'feitas'}</div>` : ''}</div>
    ${diaReal && podeProgramar() ? `<form class="novo" data-novo="${chave}"><input name="q" placeholder="+ 4x100x8 50 cliente pedido" aria-label="Nova ordem"></form>` : ''}
  </section>`;
}

TELAS.programacao = el => {
  const antes = el.querySelector('.fila')?.scrollLeft || 0;
  const h = hoje(), q = Fila.busca.toLowerCase();
  const todos = DB.itens.filter(i => i.maquina === Fila.maq && (!q || [i.pedido, i.cliente, produtoDe(i), i.obs, i.etiqueta].join(' ').toLowerCase().includes(q)));
  const datas = new Set(Array.from({ length: Fila.dias }, (_, n) => somaDias(h, n)));
  for (const i of todos) if (i.data && i.data > h && i.status !== 'produzido') datas.add(i.data);
  const nomeDia = d => {
    const s = new Date(d + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    const dm = dBR(d).slice(0, 5);
    return d === h ? `Hoje · ${dm}` : d === somaDias(h, 1) ? `Amanhã · ${dm}` : `${s.charAt(0).toUpperCase() + s.slice(1)} · ${dm}`;
  };
  const atrasadas = todos.filter(i => i.status !== 'produzido' && i.data && i.data < h);
  let cols = colunaFila('', 'Sem data', todos.filter(i => !colunaDe(i)), 'semdata');
  if (atrasadas.length) cols += colunaFila('atrasadas', `Atrasadas (${atrasadas.length})`, atrasadas, 'atrasada');
  cols += [...datas].sort().map(d => colunaFila(d, nomeDia(d), todos.filter(i => colunaDe(i) === d), d === h ? 'hoje' : '')).join('');
  const fila = m => DB.itens.filter(i => i.maquina === m && i.status !== 'produzido');
  el.innerHTML = `<div class="barra barra-fila">
      <div class="seg">${['75', '120'].map(m => `<button data-maq="${m}" class="${m === Fila.maq ? 'on' : ''}">${m} mm <small>${fmt(soma(fila(m), kgProg))} kg na fila</small></button>`).join('')}</div>
      <input type="search" id="fBusca" placeholder="Buscar cliente, pedido, medida" value="${esc(Fila.busca)}" aria-label="Buscar">
      <button class="s" id="fFeitos">${Fila.feitos ? 'Esconder feitas' : 'Mostrar feitas'}</button>
    </div>
    <div class="fila">${cols}<button class="s mais" id="fMais">+ 14 dias</button></div>
    <p class="nota">${podeProgramar() ? 'Para criar, digite no pé do dia e aperte Enter. Arraste o cartão para mudar o dia ou a ordem, e solte em cima de 75 ou 120 para trocar de máquina. No celular, toque no cartão. ' : ''}O círculo marca a ordem como feita.</p>`;
  const f = el.querySelector('.fila');
  f.scrollLeft = antes;
  el.querySelector('#fFeitos').onclick = () => { Fila.feitos = !Fila.feitos; render(); };
  el.querySelector('#fMais').onclick = () => { Fila.dias += 14; render(); };
  const b = el.querySelector('#fBusca');
  b.oninput = () => { Fila.busca = b.value; render(); const n = $('#fBusca'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  el.querySelectorAll('[data-maq]').forEach(x => x.onclick = () => { Fila.maq = x.dataset.maq; render(); });
  el.querySelectorAll('[data-feito]').forEach(x => x.onclick = () => marcarFeito(x.dataset.feito));
  el.querySelectorAll('[data-abrir]').forEach(x => x.onclick = () => abrirCartao(x.dataset.abrir));
  el.querySelectorAll('[data-novo]').forEach(x => x.onsubmit = ev => criarRapido(ev, x.dataset.novo));
  el.querySelectorAll('[data-marcar]').forEach(x => x.onchange = () => marcarDia(x.dataset.marcar, x.value));

  el.querySelectorAll('.fc[draggable]').forEach(c => {
    c.ondragstart = ev => { Fila.arrastando = c.dataset.id; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', c.dataset.id); };
    c.ondragend = () => { Fila.arrastando = null; el.querySelectorAll('.alvo').forEach(a => a.classList.remove('alvo')); };
  });
  const alvoDe = (n, aoSoltar) => {
    n.ondragover = ev => { if (Fila.arrastando) { ev.preventDefault(); n.classList.add('alvo'); } };
    n.ondragleave = () => n.classList.remove('alvo');
    n.ondrop = ev => {
      ev.preventDefault();
      const id = Fila.arrastando; Fila.arrastando = null;
      if (id) aoSoltar(id, ev.target.closest('.fc')?.dataset.id);
    };
  };
  el.querySelectorAll('.dia[data-dia]').forEach(n => alvoDe(n, (id, antesDe) => moverPara(id, Fila.maq, n.dataset.dia, antesDe)));
  el.querySelectorAll('[data-maq]').forEach(n => alvoDe(n, id => { moverPara(id, n.dataset.maq, acharItem(id).data || ''); toast('Passou para a ' + n.dataset.maq + ' mm'); }));
};
