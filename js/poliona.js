// Regras da fábrica da Poliona, explicadas pelo Rafael, da Poliona, em áudio em 17/12/2026:
// faixa de cada extrusora, troca de cor e de largura (apara), setor de corte, título descontado e matéria-prima.
const FABRICA = {
  '75': { kgh: 120, minTrocaCor: 1000, faixa: 'de 2 m com 4 kg até 4 m com 20 kg' },
  '120': { kgh: 600, minTrocaCor: 3000, faixa: 'de 4 m com 20 kg até 8 m com 110 kg' },
  horasTrocaCor: 1, minutosTrocaLargura: 30,
  mistura: [['Resina veículo', .6], ['Segunda resina', .3], ['Pigmento e dessecante', .1]]
};
const HORAS_DIA = 15; // dois turnos, descontando pausas
const capacidadeTeorica = m => FABRICA[m] ? FABRICA[m].kgh * HORAS_DIA : null;
const kgPor100m = t => t.kgBobina && t.comprimento ? t.kgBobina * 100 / t.comprimento : null;
// '75', '120' ou '' quando a bobina cabe nas duas (4 m com 20 kg)
function maquinaObrigatoria(t) {
  const p = kgPor100m(t);
  if (t.largura > 4) return '120';
  if (p == null) return '';
  return p > 20 ? '120' : p < 20 ? '75' : '';
}
function corDe(i) {
  const m = ((i.produto || '') + ' ' + (i.obs || '')).match(/\b(canela|cristal|azul|branca|amarela|verde)\b/i);
  if (!m || (!/canela|cristal/i.test(m[1]) && !new RegExp('\\b' + m[1] + '\\b', 'i').test(i.produto || ''))) return 'Preta';
  return m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
}
const tituloDescontado = i => /1\S*\s*OPERA/i.test(i.obs || '');
const temCorte = i => i.corte ?? /\bCORTE\b/i.test((i.obs || '') + ' ' + (i.produto || ''));
// só o que saiu da máquina daqui para a frente: o histórico não vira fila do corte
const esperaCorte = i => i.status === 'produzido' && temCorte(i) && !i.cortado && i.dataFim >= '2026-12-17';
function cortado(id) {
  Object.assign(acharItem(id), { cortado: hoje() });
  salvar(); render(); toast('Corte concluído.');
}

// ---------- sequência do dia: trocas de cor e de largura ----------
function trocasDe(lista) {
  let cor = 0, largura = 0;
  for (let k = 1; k < lista.length; k++) {
    if (corDe(lista[k]) !== corDe(lista[k - 1])) cor++;
    if (lista[k].largura !== lista[k - 1].largura) largura++;
  }
  return { cor, largura };
}
function sequenciaMenosApara(lista) {
  return [...lista].sort((a, b) => (corDe(a) !== 'Preta') - (corDe(b) !== 'Preta') || corDe(a).localeCompare(corDe(b)) || (a.largura || 0) - (b.largura || 0) || (a.kgBobina || 0) - (b.kgBobina || 0));
}
function avisoTrocas(m, d, lista) {
  const ab = lista.filter(aberta).sort(porPos);
  if (ab.length < 2 && !ab.some(i => corDe(i) !== 'Preta')) return '';
  const t = trocasDe(ab), melhor = trocasDe(sequenciaMenosApara(ab)), partes = [];
  if (t.cor) partes.push(`${t.cor} ${t.cor === 1 ? 'troca' : 'trocas'} de cor`);
  if (t.largura) partes.push(`${t.largura} ${t.largura === 1 ? 'troca' : 'trocas'} de largura`);
  const cores = {};
  for (const i of ab) if (corDe(i) !== 'Preta') cores[corDe(i)] = (cores[corDe(i)] || 0) + (kgProg(i) || 0);
  const min = FABRICA[m].minTrocaCor;
  const baixo = Object.entries(cores).filter(([, k]) => k < min).map(([c, k]) => `${c}: ${t1(k)}, abaixo do mínimo de ${t1(min)} para trocar de cor`);
  const ganha = t.cor + t.largura - melhor.cor - melhor.largura;
  if (!partes.length && !baixo.length) return '';
  return `<div class="trocas">${partes.join(' · ')}${baixo.map(x => `<span class="ruim">${esc(x)}</span>`).join('')}${ganha > 0 && podeProgramar() ? `<button class="s" data-apara="${d}">Organizar para menos apara (${ganha} ${ganha === 1 ? 'troca' : 'trocas'} a menos)</button>` : ''}</div>`;
}
function organizarDia(m, d) {
  const l = sequenciaMenosApara(DB.itens.filter(i => i.maquina === m && aberta(i) && i.data === d).sort(porPos));
  l.forEach((i, n) => i.pos = (n + 1) * 1024);
  salvar(); render(); toast('Sequência organizada: preta primeiro, depois por cor e por largura.');
}

// ---------- matéria-prima ----------
// Saldo informado + chegadas previstas, consumidos no ritmo das duas máquinas sobre a fila que existe.
function materiaPrima() {
  const mp = DB.config.material;
  if (!mp || mp.kg == null) return null;
  const maqs = MAQS.map(m => ({ m, cap: capacidade(m), c: cargaPorDia(m), fila: 0 }));
  if (maqs.some(x => !x.cap)) return null;
  const rodou = soma(DB.itens.filter(i => !aberta(i) && i.dataFim > mp.em && i.dataFim <= hoje()), i => (i.kgBoa ?? kgProg(i) ?? 0) + (i.refugo || 0));
  const chegou = soma((mp.chegadas || []).filter(x => x.data > mp.em && x.data < hoje()), x => x.kg);
  const hojeTem = Math.max(0, mp.kg + chegou - rodou);
  let saldo = hojeTem, d = hoje(), total = soma(maqs, x => soma(Object.values(x.c), v => v)), usado = 0, acaba = null;
  const chegadas = (mp.chegadas || []).filter(x => x.data >= d);
  for (let k = 0; k < 400 && usado < total - 1; k++, d = somaDias(d, 1)) {
    saldo += soma(chegadas.filter(x => x.data === d), x => x.kg);
    for (const x of maqs) {
      x.fila += x.c[d] || 0;
      if (!diaUtil(x.m, d)) continue;
      const faz = Math.min(x.fila, x.cap.kg);
      x.fila -= faz; usado += faz; saldo -= faz;
    }
    if (!acaba && saldo < 0) acaba = d;
  }
  return { saldo: hojeTem, informado: mp.kg, em: mp.em, chegadas, total, acaba, falta: Math.max(0, total - hojeTem - soma(chegadas, x => x.kg)) };
}
function faixaMaterial() {
  const pode = ['gestor', 'pcp'].includes(EU.perfil), r = materiaPrima();
  const botao = pode ? `<span class="bots"><button class="s" data-material>${r ? 'Atualizar' : 'Informar o saldo'}</button>${r ? '<button class="b" data-chegou>Chegou menos material</button>' : ''}</span>` : '';
  if (!r) return `<div class="material"><span><b>Matéria-prima</b> Informe quantas toneladas tem hoje e a Torre diz até que dia dá para rodar.</span>${botao}</div>`;
  const frase = r.acaba ? `<b class="ruim">Matéria-prima acaba ${r.acaba === hoje() ? 'hoje' : dCurto(r.acaba)}.</b> Faltam ${t1(r.falta)} para a fila inteira.` : `<b>Matéria-prima dá para a fila inteira.</b> A fila pede ${t1(r.total)}.`;
  const mix = FABRICA.mistura.map(([n, p]) => `${n} ${t1(r.total * p)}`).join(' · ');
  return `<div class="material ${r.acaba ? 'alerta' : ''}"><span>${frase} ${r.em === hoje() ? `Saldo informado hoje: ${t1(r.saldo)}` : `Estimado hoje: ${t1(r.saldo)} (contados ${t1(r.informado)} em ${dBR(r.em)}, menos o que rodou desde então)`}${r.chegadas.length ? `, mais ${t1(soma(r.chegadas, x => x.kg))} para chegar` : ''}.<small>A fila inteira pede, pela mistura de sempre: ${mix}.</small></span>${botao}</div>`;
}
function editarMaterial() {
  const mp = DB.config.material || {}, c = [...(mp.chegadas || []).filter(x => x.data >= hoje()), {}, {}, {}].slice(0, 3);
  const r = materiaPrima(), ini = { t: mp.kg != null ? Math.round((r ? r.saldo : mp.kg) / 100) / 10 : '' };
  c.forEach((x, n) => { ini['d' + n] = x.data || ''; ini['t' + n] = x.kg ? x.kg / 1000 : ''; });
  const campos = [['t', 'Matéria-prima que tem hoje (toneladas)', 'number']];
  for (let n = 0; n < 3; n++) campos.push(['d' + n, `Chegada ${n + 1}: dia`, 'date'], ['t' + n, `Chegada ${n + 1}: toneladas`, 'number']);
  formulario('Matéria-prima', campos, ini, o => {
    if (o.t == null || o.t < 0) { toast('Informe quantas toneladas tem hoje (pode ser zero).'); return false; }
    const chegadas = [0, 1, 2].filter(n => o['d' + n] && o['t' + n] > 0).map(n => ({ data: o['d' + n], kg: o['t' + n] * 1000 }));
    DB.config.material = { kg: o.t * 1000, em: hoje(), chegadas };
  }, '<p class="nota">Some resinas, pigmento e dessecante. As chegadas são o que já está comprado, com o dia em que entra.</p>');
}

// ---------- pedidos que o cliente agendou ----------
// `agendado` = dia em que o cliente quer receber ('' = marcado que não é agendado). Sem marcação, vale o que o cartão diz por escrito.
const MESES_AG = ['JANEIRO', 'FEVEREIRO', 'MAR', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
function dataAgendada(i) {
  if (i.agendado !== undefined) return i.agendado;
  const m = ((i.obs || '') + ' ' + (i.cliente || '')).toUpperCase().match(/\b(?:ENVIAR|ENTREGA|ENTREGAR|AGENDAD[OA])\s+(?:S[OÓ]\s+)?(?:EM\s+|PARA\s+)?(JANEIRO|FEVEREIRO|MAR[CÇ]O|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\b/);
  if (!m) return '';
  const mes = MESES_AG.findIndex(x => m[1].startsWith(x)), base = i.dataPedido || hoje();
  let ano = +base.slice(0, 4);
  if (mes + 1 < +base.slice(5, 7)) ano++;
  let d = `${ano}-${String(mes + 1).padStart(2, '0')}-01`;
  while (!diaUtil(i.maquina, d) || d.endsWith('-01-01')) d = somaDias(d, 1);
  return d;
}
// agendada vale até o dia do cliente; passou dele sem sair, é atraso
const agendada = i => aberta(i) && dataAgendada(i) >= hoje();
const atrasada = i => aberta(i) && !!i.data && i.data < hoje() && !agendada(i);
// Roda tudo na ordem em que está programado, no ritmo da máquina, e devolve os kg agendados que terminariam depois do dia do cliente.
function agendadasEmRisco(m) {
  const cap = capacidade(m), h = hoje();
  const l = DB.itens.filter(i => i.maquina === m && aberta(i) && i.data).sort((a, b) => a.data.localeCompare(b.data) || porPos(a, b));
  if (!cap || !l.some(agendada)) return 0;
  let risco = 0, d = h, resta = diaUtil(m, d) ? cap.kg : 0;
  for (const i of l) {
    let k = kgProg(i) || 0;
    for (let v = 0; v < 800 && (k > 0 || d < i.data); v++) {
      if (d >= i.data && resta > 0) { const f = Math.min(k, resta); k -= f; resta -= f; if (k <= 0) break; }
      d = somaDias(d, 1); resta = diaUtil(m, d) ? cap.kg : 0;
    }
    if (agendada(i) && d > dataAgendada(i)) risco += kgProg(i) || 0;
  }
  return Math.round(risco);
}
