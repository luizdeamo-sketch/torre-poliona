// Apresentação, importação do Trello, backup, Sugestões, balão e aviso de versão nova.
const VERSAO = '20261217-5';
const NOVIDADES = { '20261217-5': ['Os dois quadros do Trello já estão aqui dentro, com o histórico.', 'Até a migração terminar, a Torre pode buscar o que mudou no Trello todo dia às 6h, ou na hora, em Dados e Trello.'] };

TELAS.apresentacao = el => {
  el.innerHTML = `<div class="hero"><h1>A fábrica inteira numa tela. <em>Poliona não te deixa na mão.</em></h1>
    <p>Esta é a Torre de Controle - Poliona: o lugar onde o pedido que o comercial fechou, a bobina que sai da 75 ou da 120 e o dinheiro que entra no caixa são a mesma história. Ela nasce do jeito que a fábrica já trabalha nos dois quadros do Trello, e acrescenta o que o Trello não faz: somar os kg, medir refugo e parada, calcular prazo, margem e caixa.</p>
    <button class="b" onclick="location.hash=PERFIS[EU.perfil][1]">Começar</button></div>
  <h2>Como a torre foi montada na Poliona (método Capacity Case)</h2>
  <div class="tres">
    <div class="caixa"><b>1. Lê</b><p>Os quadros 75 MM e 120 mm: medida da bobina, kg, quantidade, cliente, nº do pedido, dia programado, etiqueta financeira e o que a produção já marcou como feito.</p></div>
    <div class="caixa"><b>2. Junta</b><p>Cada linha de pedido vira uma ordem só, que aparece no quadro do dia, na carteira comercial, na capacidade das máquinas, na margem e nos rankings. Digita uma vez.</p></div>
    <div class="caixa"><b>3. Cria</b><p>O que falta para decidir: cumprimento do programado, refugo, tempo parado, lead time, OTIF, ocupação, curva ABC, DRE, balanço e caixa projetado.</p></div>
  </div>
  <h2>Como se usa no dia a dia</h2>
  <div class="tres">
    <div class="caixa"><b>PCP</b><p>Trabalha na Programação, que substitui o Trello: digita a ordem no pé do dia, arrasta para reprogramar e vê o total de kg de cada dia. A torre avisa quando há sobrecarga em Capacidade x Demanda.</p></div>
    <div class="caixa"><b>Produção</b><p>Vê a fila da máquina na Programação e clica no círculo quando a ordem fica pronta. Na Produção do dia aponta os kg, a quantidade boa e o refugo. Paradas e kg por hora ficam nos botões de cima.</p></div>
    <div class="caixa"><b>Comercial</b><p>Informa valor, data prometida, faturamento e entrega real. Lead time, OTIF, ticket e rankings saem daí.</p></div>
    <div class="caixa"><b>Financeiro e diretoria</b><p>Lança caixa, contas futuras, DRE do mês e saldos do balanço. O alerta aparece se o caixa projetado ficar negativo.</p></div>
  </div>
  <h2>O que está sendo construído</h2>
  <div class="caixa">Versão nova toda segunda-feira. As pessoas mandam sugestões de segunda a quarta, temos a reunião na quinta, trabalhamos na quinta e na sexta, e a melhoria sai na segunda. O que impede usar o sistema é urgente e se resolve em até 48 horas. Cada pessoa entra com o seu login e vê o que é da sua função; o que a fábrica aponta aparece no escritório.</div>
  <p class="nota">Nenhum número desta torre é de exemplo: o que não foi informado aparece como "a informar". Método Torre de Controle · Capacity Case · capacitycase.com.br</p>`;
};

// ---------- Importação do Trello (arquivo JSON exportado pelo próprio Trello) ----------
const COR_ETIQUETA = { yellow: 'Cresol', red: 'Gold', purple: 'À vista - pago', green: 'Firenze', green_dark: 'Firenze', blue: 'A receber', sky: 'A receber', black: 'OUB', black_dark: 'OUB' };
const SEPARADOR = /^\s*(FERIADO|FOLGA|MANUTEN|ETIQUETA|Total de Produ|https?:)|PREVIS/i;
function lerTitulo(nome) {
  const m = nome.match(/(\d+(?:[.,]\d+)?)\s*m?\s*x\s*(\d+)\s*m?\s*x\s*(\d+)\s*(?:kg)?\s*[-–]?\s*(?:\([^)]*\))?\s*[-–]?\s*(\d{1,3}(?:\.\d{3})+|\d+)/i);
  if (!m) return null;
  const resto = nome.slice(m.index + m[0].length);
  const ped = resto.match(/\b\d{5,6}\b(?:\s*[\/+-]\s*\d{5,6}\b)*/);
  let cliente = (ped ? resto.slice(0, ped.index) : resto).replace(/\((?:CANELA|CRISTAL)\)|\b(?:LONA\s+)?CANELA\b/ig, '').replace(/^[\s\-–]*bobinas/i, '').replace(/^[\s\-–]+|[\s\-–]+$/g, '').trim();
  const cor = /canela/i.test(nome) ? 'Canela' : /cristal/i.test(nome) ? 'Cristal' : '';
  const largura = +m[1].replace(',', '.'), comprimento = +m[2], kgBobina = +m[3];
  return {
    largura, comprimento, kgBobina, bobinas: +m[4].replace(/\./g, ''), cliente, pedido: ped ? ped[0] : '',
    produto: `Lona ${cor ? cor + ' ' : ''}${String(largura).replace('.', ',')}x${comprimento} · ${kgBobina} kg`
  };
}
function importarTrello(b, maquina) {
  const listas = Object.fromEntries((b.lists || []).map(l => [l.id, l]));
  const cores = Object.fromEntries((b.labels || []).map(l => [l.id, l.color]));
  const r = { novos: 0, atualizados: 0, fora: [] };
  for (const c of b.cards || []) {
    if (c.closed || listas[c.idList]?.closed || SEPARADOR.test(c.name)) continue;
    const t = lerTitulo(c.name);
    if (!t) { r.fora.push(c.name); continue; }
    const feito = c.dueComplete || /conclu/i.test(listas[c.idList]?.name || '');
    const dia = c.due ? c.due.slice(0, 10) : '';
    const base = {
      ...t, maquina, trello: c.id, obs: c.name, pos: c.pos,
      etiqueta: (c.idLabels || []).map(id => COR_ETIQUETA[cores[id]]).find(Boolean) || '',
      dataPedido: new Date(parseInt(c.id.slice(0, 8), 16) * 1000).toISOString().slice(0, 10)
    };
    const ja = DB.itens.find(i => i.trello === c.id);
    if (ja) {
      // reimportar não desfaz o que já foi apontado na torre
      if (ja.status === 'entrar') Object.assign(ja, base, { data: dia, status: feito ? 'produzido' : 'entrar', dataFim: feito ? dia : ja.dataFim });
      r.atualizados++;
    } else {
      DB.itens.push({ id: uid(), material: 'pendente', ...base, data: dia, status: feito ? 'produzido' : 'entrar', dataFim: feito ? dia : '' });
      r.novos++;
    }
  }
  salvar(); return r;
}
let ultimaImportacao = '';
async function aoEscolherTrello(input) {
  const f = input.files[0]; if (!f) return;
  try {
    const b = JSON.parse(await f.text());
    if (!Array.isArray(b.cards)) throw new Error('o arquivo não parece um quadro do Trello');
    const maquina = /120/.test(b.name) ? '120' : /75/.test(b.name) ? '75' : (prompt('De qual máquina é este quadro? Digite 75 ou 120') || '').trim();
    if (!['75', '120'].includes(maquina)) return toast('Importação cancelada: máquina não informada.');
    const r = importarTrello(b, maquina);
    ultimaImportacao = `<div class="bom">Quadro "${esc(b.name)}" lido: ${r.novos} ordens novas, ${r.atualizados} já existiam.</div>` +
      (r.fora.length ? `<details class="caixa"><summary>${r.fora.length} cartões não entraram porque o título não tem medida e quantidade</summary><ul>${r.fora.map(n => `<li>${esc(n)}</li>`).join('')}</ul></details>` : '');
    render();
  } catch (e) { toast('Não consegui ler o arquivo: ' + e.message); }
}
function baixarBackup() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(DB, null, 1)], { type: 'application/json' }));
  a.download = `torre-poliona-backup-${hoje()}.json`; a.click();
}
async function restaurarBackup(input) {
  const f = input.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!Array.isArray(d.itens) || !d.config) throw new Error('não é um backup desta torre');
    if (!confirm('Isso substitui os dados de TODO O TIME pelo conteúdo do backup. Continuar?')) return;
    DB = Object.assign(VAZIO(), d); salvar(); render(); toast('Backup restaurado.');
  } catch (e) { toast('Não consegui ler o backup: ' + e.message); }
}
async function mostrarTrelloDiario() {
  const { data: e, error } = await sb.rpc('poli_trello_estado');
  const cx = $('#trelloDiario');
  if (!cx) return;
  if (error || !e) { cx.innerHTML = '<h1>Atualização diária do Trello</h1><p>Não consegui ver a situação agora. Recarregue a página.</p>'; return; }
  const gestor = EU.perfil === 'gestor';
  const campos = `<div class="form"><label class="c full">1. Chave de API do Trello<input id="trChave" type="password" autocomplete="off" placeholder="32 letras e números"></label>
      <div class="full"><button class="s" type="button" onclick="gerarTokenTrello()">2. Gerar o token (só leitura)</button></div>
      <label class="c full">3. Token que o Trello mostrou<input id="trToken" type="password" autocomplete="off"></label></div>
    <button class="b" onclick="ligarTrello(this)">Ligar</button>
    <p class="nota">A chave fica em <a href="https://trello.com/power-ups/admin" target="_blank" rel="noopener">trello.com/power-ups/admin</a>: crie um Power-Up (qualquer nome) e abra "API key". O token é só de leitura, a Torre não muda nada no Trello. Os dois ficam guardados no servidor e não aparecem mais na tela.</p>`;
  cx.innerHTML = `<h1>Atualização diária do Trello</h1>` + (e.ligado
    ? `<p><span class="tag ${/^Falhou/.test(e.resultado || '') ? 'er' : 'ok'}">Ligada</span> Todo dia às 6h.</p>
       <p>${e.ultima ? `Última vez: ${new Date(e.ultima).toLocaleString('pt-BR')} · ${esc(e.resultado || '')}` : 'Ainda não rodou.'}</p>
       <button class="b" onclick="puxarTrello(this)">Atualizar agora</button>
       ${gestor ? `<details><summary>Trocar a chave ou o token</summary>${campos}</details>` : ''}
       <p class="nota">Traz cartão novo, mudança de data, etiqueta e baixa. O que alguém já mudou ou apontou aqui continua como está, e nada é apagado.</p>`
    : gestor ? `<p><span class="tag al">Desligada</span> Falta a chave do Trello. É uma vez só, uns 3 minutos.</p>` + campos
    : '<p><span class="tag al">Desligada</span> O gestor precisa ligar.</p>');
}
function gerarTokenTrello() {
  const k = $('#trChave').value.trim();
  if (!/^[0-9a-f]{32}$/.test(k)) return toast('Cole primeiro a chave de API (32 letras e números).');
  window.open('https://trello.com/1/authorize?expiration=never&scope=read&response_type=token&name=Torre%20de%20Controle%20Poliona&key=' + k, '_blank', 'noopener');
}
async function ligarTrello(b) {
  b.disabled = true;
  const { error } = await sb.rpc('poli_trello_salvar', { p_chave: $('#trChave').value.trim(), p_token: $('#trToken').value.trim() });
  if (error) { b.disabled = false; return toast('Não liguei: ' + error.message); }
  puxarTrello(b);
}
async function puxarTrello(b) {
  b.disabled = true; b.textContent = 'Buscando no Trello…';
  const { data, error } = await sb.functions.invoke('poli-trello-sync', { body: {} });
  let msg = data?.texto;
  if (error) msg = (await error.context?.json?.().catch(() => null))?.erro || 'Não consegui falar com o servidor.';
  toast(error ? msg : 'Trello lido: ' + msg);
  if (!error) { fila = fila.then(carregar).catch(() => { }); await fila; }
  mostrarTrelloDiario();
}
TELAS.dados = el => {
  setTimeout(mostrarTrelloDiario);
  el.innerHTML = `<div class="tres">
    <div class="caixa" id="trelloDiario"><h1>Atualização diária do Trello</h1><p>Verificando…</p></div>
    <div class="caixa"><h1>Trazer um quadro por arquivo</h1>
      <p>No Trello, abra o quadro (75 MM ou 120 mm) → menu <b>⋯</b> → <b>Imprimir, exportar e compartilhar</b> → <b>Exportar como JSON</b>. Depois escolha o arquivo aqui. A máquina é reconhecida pelo nome do quadro.</p>
      <p>Cartão marcado como concluído entra em Produzido, com os kg bons e o refugo a informar. Pode importar de novo quando quiser: não duplica e não mexe no que já foi apontado aqui.</p>
      <input type="file" accept=".json" onchange="aoEscolherTrello(this)">
    </div>
    <div class="caixa"><h1>Cópia de segurança</h1>
      <p>Os dados ficam no banco da torre e são os mesmos para todo o time. Baixe um backup quando quiser guardar uma cópia.</p>
      <div class="barra"><button class="b" onclick="baixarBackup()">Baixar backup</button></div>
      <label class="c">Restaurar de um backup<input type="file" accept=".json" onchange="restaurarBackup(this)"></label>
    </div></div>${ultimaImportacao}`;
};

// ---------- Sugestões e balão ----------
function novaSugestao(contexto = '') {
  if (!EU) return;
  formulario('O que podemos melhorar?', [['tipo', 'Tipo', 'select', ['Sugestão', 'Dúvida', 'Urgente: impede o uso']], ['texto', 'Conte com as suas palavras']],
    {}, o => {
      if (!o.texto) { toast('Escreva a sugestão.'); return false; }
      sb.from('poli_sugestoes').insert({ autor: EU.nome, tipo: o.tipo, texto: o.texto, tela: location.hash.slice(1) }).select().single()
        .then(({ data, error }) => {
          if (error) return toast('Não consegui enviar. Tente de novo.');
          DB.sugestoes.push({ ...data, data: data.criado_em.slice(0, 10) }); toast('Recebido, obrigado!'); render();
        });
    }, contexto ? `<p>${esc(contexto)}</p>` : '<p class="nota">Sai versão nova toda segunda-feira. Se algo impede você de usar o sistema, escolha "Urgente": resolvemos em até 48 horas.</p>');
}
function responder(id) {
  const s = DB.sugestoes.find(x => x.id === id);
  formulario('Retorno para quem sugeriu', [['status', 'Situação', 'select', ['recebida', 'em análise', 'vai entrar na segunda', 'feita', 'não vai entrar']], ['retorno', 'Resposta']], s, o => {
    sb.from('poli_sugestoes').update(o).eq('id', id).then(({ error }) => {
      if (error) return toast('Não consegui gravar o retorno.');
      Object.assign(s, o); render();
    });
  });
}
TELAS.sugestoes = el => {
  el.innerHTML = `<div class="barra"><button class="b" onclick="novaSugestao()">+ Nova sugestão</button></div>
    <div class="caixa">Sugestões de segunda a quarta, reunião na quinta, versão nova toda segunda-feira. O que é urgente (impede usar o sistema) é resolvido em até 48 horas. Cada sugestão só aparece para quem escreveu e para o gestor.</div>
    <h2>Sugestões</h2>${tabela(['Data', 'Quem', 'Tipo', 'Sugestão', 'Situação', 'Retorno', ''], [...DB.sugestoes].reverse().map(s => [dBR(s.data), esc(s.autor || '—'), esc(s.tipo), `<span style="white-space:normal;display:block;min-width:220px">${esc(s.texto)}</span>`, esc(s.status), esc(s.retorno || '—'), EU.perfil === 'gestor' ? `<button class="x" onclick="responder('${s.id}')">responder</button>` : '']), 'Nenhuma sugestão ainda.')}`;
};
$('#balao').onclick = () => novaSugestao();
// abre sozinho quando a pessoa parece travada: três cliques seguidos no mesmo botão
let cliques = { alvo: null, n: 0, t: 0, avisou: false };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.id === 'balao' || cliques.avisou || $('#dlg').open) return;
  const chave = b.textContent + location.hash, agora = Date.now();
  cliques = chave === cliques.alvo && agora - cliques.t < 2500 ? { ...cliques, n: cliques.n + 1, t: agora } : { alvo: chave, n: 1, t: agora, avisou: false };
  if (cliques.n >= 4 && !/dia/.test(b.textContent)) { cliques.avisou = true; setTimeout(() => { if (!$('#dlg').open) novaSugestao('Parece que alguma coisa travou. Conta para a gente o que você queria fazer?'); }, 400); }
});

// ---------- Versão nova: confere e avisa, nunca recarrega sozinho ----------
async function verificarVersao() {
  if (location.protocol === 'file:') return;
  try {
    const r = await fetch('versao.json?t=' + Date.now(), { cache: 'no-store' });
    if (r.ok && (await r.json()).versao !== VERSAO) $('#faixa').hidden = false;
  } catch (e) { /* sem rede: tenta de novo depois */ }
}
$('#btnAtualizar').onclick = () => location.reload();
setInterval(verificarVersao, 5 * 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) verificarVersao(); });
verificarVersao();
(() => {
  const vista = localStorage.getItem(CHAVE + '-versao');
  localStorage.setItem(CHAVE + '-versao', VERSAO);
  if (vista && vista !== VERSAO && NOVIDADES[VERSAO]) {
    const d = $('#dlg');
    d.innerHTML = `<form method="dialog"><h1>Novidades</h1><ul>${NOVIDADES[VERSAO].map(x => `<li>${x}</li>`).join('')}</ul><div class="rod"><button class="b">Entendi</button></div></form>`;
    d.showModal();
  }
})();
entrar();
