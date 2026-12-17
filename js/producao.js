// Ordens: cadastro, edição, apontamento, paradas e produção por hora. As telas estão em fila.js.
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
// Um toque por bobina que sai da máquina; o Desfazer cobre o toque errado.
function maisUmaBobina(id) {
  const i = acharItem(id);
  if (!i?.kgBobina) return;
  comDesfazer([i], `+1 bobina (${fmt(Math.floor(((i.kgFeito || 0) + i.kgBobina) / i.kgBobina))}${i.bobinas ? ' de ' + fmt(i.bobinas) : ''}).`, x => { x.kgFeito = (x.kgFeito || 0) + x.kgBobina; });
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

