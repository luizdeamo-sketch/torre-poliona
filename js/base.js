// Torre de Controle - Poliona · base: dados, formatação, formulários, gráficos e rotas.
// Os dados vivem em DB (memória). salvar() está em nuvem.js e manda ao Supabase só o que mudou.
const CHAVE = 'torre-poliona-v1';
const VAZIO = () => ({
  itens: [], clientes: [], horas: [], paradas: [], devolucoes: [], lancamentos: [], contas: [],
  dre: {}, balanco: {}, caixaPassado: {}, produtos: {}, sugestoes: [],
  config: {
    saldoAtual: null, saldoInicial: null, periodoIni: '', periodoFim: '',
    maquinas: {
      '75': { nome: 'Máquina 1 · 75 mm', kgh: null, horas: null, setup: null, troca: null, meta: null },
      '120': { nome: 'Máquina 2 · 120 mm', kgh: null, horas: null, setup: null, troca: null, meta: null }
    }
  }
});
let DB = VAZIO();

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const hoje = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const num = v => (v === '' || v == null || isNaN(v)) ? null : +v;
const soma = (l, f) => l.reduce((a, x) => a + (+f(x) || 0), 0);
const media = l => l.length ? soma(l, x => x) / l.length : null;
const fmt = (v, c = 0) => v == null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: c });
const kg = v => v == null ? '—' : fmt(v) + ' kg';
const rs = v => v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pct = v => v == null || !isFinite(v) ? '—' : fmt(v, 1) + '%';
const div = (a, b) => b ? a / b : null;
const dBR = d => d ? d.split('-').reverse().join('/') : '—';
const dias = (a, b) => (a && b) ? Math.round((new Date(b) - new Date(a)) / 864e5) : null;
const somaDias = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const ETIQUETAS = ['', 'À vista - pago', 'A receber', 'Cresol', 'Gold', 'Firenze', 'OUB'];

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 3500);
}
function kpi(rotulo, valor, falta = 'a informar') {
  const vazio = valor == null || valor === '—';
  return `<div class="kpi"><small>${rotulo}</small><b class="${vazio ? 'nd' : ''}">${vazio ? falta : valor}</b></div>`;
}
function tabela(cab, linhas, vazio = 'Aguardando dados.') {
  if (!linhas.length) return `<div class="vazio">${vazio}</div>`;
  // colunas de valor (R$ ou %): alinhadas à direita, em fonte mono; negativo em vermelho
  const valor = c => /^\s*-?\s*R\$\s?-?[\d.]+(,\d+)?\s*$|^\s*-?[\d.]+(,\d+)?\s?%\s*$/.test(String(c));
  const num = cab.map((_, j) => linhas.length && linhas.every(l => l[j] === '' || l[j] == null || valor(l[j])) && linhas.some(l => valor(l[j])));
  return `<div class="tb"><table><thead><tr>${cab.map((c, j) => `<th${num[j] ? ' class="n"' : ''}>${c}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map((c, j) => `<td${num[j] ? ` class="n${/-/.test(String(c)) ? ' neg' : ''}"` : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// Formulário em diálogo. campos: [chave, rótulo, tipo, opções]
function formulario(titulo, campos, inicial, gravar, extra = '') {
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog"><h1>${titulo}</h1>${extra}<div class="form">${campos.map(([k, r, t = 'text', o]) => {
    const v = inicial[k] ?? '';
    let ctl;
    if (t === 'select') ctl = `<select name="${k}">${o.map(x => { const [val, txt] = Array.isArray(x) ? x : [x, x || '—']; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(txt)}</option>`; }).join('')}</select>`;
    else if (t === 'check') ctl = `<span><input type="checkbox" name="${k}" ${v ? 'checked' : ''}></span>`;
    else ctl = `<input name="${k}" type="${t}" ${t === 'number' ? 'step="any"' : ''} value="${esc(v)}">`;
    return `<label class="c">${r}${ctl}</label>`;
  }).join('')}</div><div class="rod"><button class="s" value="nao" formnovalidate>Cancelar</button><button class="b" value="sim">Salvar</button></div></form>`;
  d.querySelector('form').onsubmit = ev => {
    if (ev.submitter?.value !== 'sim') return;
    const o = {};
    for (const [k, , t = 'text'] of campos) {
      const e = d.querySelector(`[name="${k}"]`);
      o[k] = t === 'check' ? e.checked : t === 'number' ? num(e.value) : e.value.trim();
    }
    // recusou: o diálogo fica aberto com o que já foi digitado
    if (gravar(o) === false) { ev.preventDefault(); return; }
    salvar(); render();
  };
  d.showModal();
}

// largura real do gráfico: o desenho nasce no tamanho da tela e as letras ficam legíveis (sem esticar)
const largGraf = () => Math.max(300, Math.min(1500, ($('#tela')?.clientWidth || innerWidth) - 34));
function graficoBarras(rotulos, series) {
  const max = Math.max(1, ...series.flatMap(s => s.v.map(Math.abs)));
  const W = largGraf(), H = W < 520 ? 200 : 240, P = 28, passo = (W - 2 * P) / rotulos.length, lb = passo * .8 / series.length;
  let o = '';
  rotulos.forEach((r, i) => {
    series.forEach((s, j) => {
      const h = Math.abs(s.v[i]) / max * (H - 70);
      o += `<rect x="${P + i * passo + passo * .1 + j * lb}" y="${H - 30 - h}" width="${lb * .92}" height="${h}" rx="3" fill="${s.cor}"><title>${esc(r)} · ${s.nome}: ${fmt(s.v[i])}</title></rect>`;
    });
    o += `<text x="${P + i * passo + passo / 2}" y="${H - 10}" font-size="11" text-anchor="middle" fill="#6f665d">${esc(String(r).slice(0, Math.max(3, Math.floor(passo / 7))))}</text>`;
  });
  series.forEach((s, j) => o += `<rect x="${P + j * 150}" y="10" width="11" height="11" rx="3" fill="${s.cor}"/><text x="${P + 17 + j * 150}" y="20" font-size="12">${s.nome}</text>`);
  return `<svg class="g" viewBox="0 0 ${W} ${H}">${o}</svg>`;
}
function graficoLinha(rotulos, v, nome) {
  const min = Math.min(0, ...v), max = Math.max(1, ...v), W = largGraf(), H = W < 520 ? 200 : 240, P = W < 520 ? 24 : 40;
  const x = i => v.length === 1 ? W / 2 : P + i * (W - 2 * P) / (v.length - 1);
  const y = n => H - 34 - (n - min) / (max - min) * (H - 72);
  const cada = Math.ceil(v.length / Math.max(3, Math.floor(W / 90)));
  let o = `<line x1="${P}" x2="${W - P}" y1="${y(0)}" y2="${y(0)}" stroke="#e4d9cc"/><text x="${P}" y="18" font-size="12">${nome}</text>`;
  o += `<polyline fill="none" stroke="#141414" stroke-width="2" points="${v.map((n, i) => x(i) + ',' + y(n)).join(' ')}"/>`;
  v.forEach((n, i) => {
    o += `<circle cx="${x(i)}" cy="${y(n)}" r="4" fill="${n < 0 ? '#9f1f15' : '#141414'}"><title>${esc(rotulos[i])}: ${fmt(n, 1)}</title></circle>`;
    if (i % cada === 0) o += `<text x="${x(i)}" y="${H - 10}" font-size="11" text-anchor="middle" fill="#6f665d">${esc(rotulos[i])}</text>`;
  });
  return `<svg class="g" viewBox="0 0 ${W} ${H}">${o}</svg>`;
}

// Fase piloto: o Trello é o oficial. Ao virar oficial, passar PILOTO para false.
const PILOTO = true, AVISO_TRELLO = 'Fase piloto: se o cartão mudar no Trello, vale a data de lá.';
const FORA_DO_PILOTO = ['maquina', 'financeiro', 'analytics', 'relatorios'];

// Rotas
const TELAS = {}, MENU = [
  ['apresentacao', 'Apresentação'], ['fabrica', 'Fábrica'], ['pedidos', 'Pedidos'], ['maquina', 'Minha máquina'],
  ['financeiro', 'Caixa e Lucro'], ['analytics', 'Analytics'], ['sugestoes', 'Sugestões']
], ENGRENAGEM = [['conta', 'Minha conta'], ['relatorios', 'Relatórios'], ['dados', 'Dados e Trello'], ['pessoas', 'Pessoas'], ['uso', 'Uso da Torre']];
function render() {
  if (!EU) return;
  // "telas" ajustadas pelo gestor só podem tirar telas do perfil, nunca acrescentar
  const pode = [...PERFIS[EU.perfil].filter(k => !EU.telas || ['apresentacao', 'sugestoes', 'pessoas', 'uso'].includes(k) || EU.telas.includes(k)), 'conta'];
  // o operador abre direto na máquina dele; os demais veem a Apresentação só na primeira vez
  const rota = location.hash.slice(1) || (localStorage.getItem(CHAVE + '-viu') || EU.perfil === 'producao' ? pode[1] : 'apresentacao');
  const id = TELAS[rota] && pode.includes(rota) ? rota : pode[1];
  localStorage.setItem(CHAVE + '-viu', '1');
  const nv = k => k === 'sugestoes' && typeof respostasNovas === 'function' && respostasNovas() ? ` <i class="cont">${respostasNovas()}</i>` : '';
  const link = ([k, t]) => `<a href="#${k}" class="${k === id ? 'on' : ''}">${t}${nv(k)}</a>`;
  // no piloto, gestor e PCP veem o essencial; o resto fica em "Mostrar todas as telas"
  const enxuto = PILOTO && ['gestor', 'pcp'].includes(EU.perfil) && !EU.telas && !localStorage.getItem(CHAVE + '-menu-todo');
  const some = k => enxuto && FORA_DO_PILOTO.includes(k);
  const ordem = MENU.filter(([k]) => pode.includes(k) && !some(k)).sort((x, y) => pode.indexOf(x[0]) - pode.indexOf(y[0]));
  $('#menu').innerHTML = ordem.map(link).join('') +
    `<details class="conta"><summary aria-label="Conta e ajustes">${esc((EU.nome || '?').trim().charAt(0).toUpperCase())}</summary><div>${ENGRENAGEM.filter(([k]) => pode.includes(k) && !some(k)).map(link).join('')}${enxuto ? '<a href="javascript:localStorage.setItem(CHAVE+\'-menu-todo\',\'1\');render()">Mostrar todas as telas</a>' : ''}<a href="javascript:sair()">Sair</a></div></details>`;
  TELAS[id]($('#tela'));
  if (id === 'maquina' && !localStorage.getItem(CHAVE + '-dica')) {
    $('#tela').insertAdjacentHTML('afterbegin', '<div class="dica"><span>Toque em <b>Começar</b> quando a ordem entrar na máquina e em <b>Pronta</b> quando terminar.</span><button class="x" onclick="localStorage.setItem(CHAVE+\'-dica\',\'1\');this.parentNode.remove()">Entendi</button></div>');
  }
  if (typeof alertaTopo === 'function') alertaTopo(id);
  if (typeof retornoNaTela === 'function') retornoNaTela(id);
  if (typeof usoTela === 'function') usoTela(id);
}
const topo = (olho, titulo) => `<div class="topo"><div class="olho">${olho}</div><h1>${titulo}</h1></div>`;
function abas(lista, atual, aoTrocar) {
  window._aba = aoTrocar;
  return `<div class="abas">${lista.map(([k, t]) => `<button class="${k === atual ? 'on' : ''}" onclick="_aba('${k}')">${t}</button>`).join('')}</div>`;
}
window.addEventListener('hashchange', render);

// gráficos nascem na largura da tela: ao girar o celular ou redimensionar, redesenha
let _largTela = innerWidth, _largT;
addEventListener('resize', () => {
  clearTimeout(_largT);
  _largT = setTimeout(() => {
    if (Math.abs(innerWidth - _largTela) < 40 || !EU || !/^#(financeiro|comercial|maquina|fabrica)/.test(location.hash)) return;
    _largTela = innerWidth;
    if ($('#dlg').open || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    render();
  }, 250);
});
