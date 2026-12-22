// Apresentação, importação do Trello, backup, Sugestões, balão e aviso de versão nova.
const VERSAO = '20261217-40';
// cada versão guarda as suas novidades; quem pulou versões vê todas as que perdeu
const NOVIDADES = {
  '20261217-9': ['Pedidos virou uma linha do tempo: cada cliente numa linha, com a data em que o pedido sai.', 'Abra o pedido para copiar a resposta do cliente, passar tudo para outro dia, marcar tudo pronto ou entregue.', 'Na Fábrica dá para marcar várias ordens como prontas de uma vez, com Desfazer. A tela abre em hoje e nos próximos dois dias.', 'Minha máquina cabe na tela do computador.', 'A matéria-prima desconta sozinha o que já rodou desde a última contagem.'],
  '20261217-10': ['Novo botão Chegou menos material (na Fábrica): informe o que tem e o que vai chegar, e a Torre decide o que roda e o que espera, com a lista de clientes para avisar.', 'A máquina parou agora tem Desfazer.'],
  '20261217-11': ['A Fábrica mostra dois números por máquina: o que ela roda hoje, com a resina que tem, e o que aguenta no papel. Se a folga for grande, diz quando a fila acabaria com resina de sobra.'],
  '20261217-12': ['Minha máquina: botão +1 bobina. Um toque a cada bobina que sai, a tela conta quantas já foram, com Desfazer para o toque errado.'],
  '20261217-13': ['Sugestões e o balão 💬 ficaram mais completos: dá para falar em vez de escrever, colar um print e escolher o tipo. A resposta aparece na tela de onde você mandou, com Ficou bom / Ainda não ficou.', 'O balão se oferece sozinho quando algo trava, mas no máximo uma vez a cada 15 minutos.']
  ,'20261217-14': ['Ajustes por dentro para a gente entender onde o sistema confunde: ele anota por onde você passa e os avisos que aparecem, nunca o que você digita.']
  ,'20261217-15': ['Novo botão Relatórios: fila das máquinas, clientes para avisar (com a mensagem pronta), produção do período e resumo da semana. Dá para imprimir ou copiar.', 'Novo botão Analytics (só do gestor).']
  ,'20261217-16': ['Novo relatório de Matéria-prima: saldo, até quando dá, quanto falta comprar de cada material e o que a fila consome por semana.']
  ,'20261217-17': ['O Analytics agora mostra a operação em gráficos: o que entrou e o que saiu por semana, produção por máquina, quem mais pede, quanto tempo leva do pedido até ficar pronto, largura da lona e forma de pagamento. Dá para ver 30 dias, 90 dias ou tudo.', 'O painel de uso da Torre foi para o menu da conta, em Uso da Torre (só do gestor).']
  ,'20261217-18': ['Analytics: nova seção Atraso de entrega, com as ordens vencidas que ainda estão abertas, há quanto tempo e de quais clientes. O atraso das ordens que já saíram passa a ser medido a partir das baixas dadas na Torre.']
  ,'20261217-19': ['Analytics com gráficos variados e o número em cima de cada barra: linha da fila ao longo do tempo, cascata de onde vem a fila de hoje, rosca da forma de pagamento, mapa de calor por dia da semana e dispersões (cada cliente e cada pedido é um ponto).']
  ,'20261217-20': ['Os números de produção e prazo agora dizem de onde vêm: enquanto as baixas vêm do Trello, são o que estava programado no cartão, e não o que foi medido.','A cascata do Analytics sempre fecha a conta e mostra o ajuste quando há ordens sem data de pedido.','O registro de uso deixou de guardar nomes de clientes e textos de avisos.']
  ,'20261217-21': ['Visual mais sóbrio: cantos mais retos, bordas finas e o laranja só no que pede atenção.','Analytics enxuto: os gráficos principais em cima e o resto em "Mais detalhes". Os títulos agora dizem a conclusão.','Relatórios foi para o menu da conta (a letra no canto), deixando o menu em uma linha.']
  ,'20261217-22': ['A previsão da Fábrica agora divide o que a máquina roda pelos dias úteis (antes, só pelos dias em que alguma ordem foi dada como pronta). O ritmo "Roda" cai e as datas de "Fila até" andam para a frente: é a conta mais realista.'],'20261217-23': ['O que você mexe não se perde mais quando a Torre atualiza sozinha ou quando a internet falha: a alteração fica na tela e é enviada de novo. A "Fila até" do Resumo da semana agora usa a mesma conta da Fábrica.'],'20261217-24': ['A Fábrica mostra as duas máquinas lado a lado numa tabela só (fila até, pedido novo entra, quanto roda e aguenta por dia, em aberto, agendado). Toque no título da coluna para escolher a máquina; arrastar uma ordem até ele passa a ordem para aquela máquina.'],'20261217-25': ['Visual novo, mais profissional: menu fino em cima, tabelas compactas, botões menores, números em fonte de painel e uma faixa de alerta com as ordens que passaram do dia. A tela do operador continua com botões grandes.'],'20261217-26': ['Pedidos mais limpo: cabeçalho com as colunas, a semana atual destacada na linha do tempo, linhas mais baixas, números em fonte de painel e a legenda no topo.'],'20261217-27': ['Caixa e Lucro mais limpo: valores alinhados à direita em fonte de painel, negativos em vermelho, avisos no mesmo tom da faixa de alerta, gráfico em preto e telas vazias mais discretas.'],'20261217-28': ['Os gráficos de linha e de barras do Caixa, do Comercial e da Minha máquina deixaram de esticar: o desenho acompanha a largura da tela e as letras ficam legíveis no celular.'],'20261217-29': ['Relatórios: os cinco botões grandes viraram abas finas, como no resto do sistema.'],'20261217-30': ['Mais segurança: a biblioteca de conexão com o banco agora é conferida por assinatura antes de carregar. Nada muda na tela.'],'20261217-31': ['Gestão de acessos: em Pessoas o gestor vê o estágio e o uso de cada um, escolhe as telas que cada pessoa enxerga, reseta a senha e suspende o acesso por um período. Em Minha conta, cada pessoa vê os próprios números, muda o nome que aparece e troca a senha.'],'20261217-32': ['Apresentação refeita para quem vinha do Trello: tabela do que mudou de lugar, respostas para "e os meus cartões?" e "e se a internet cair?", e o dia a dia em tabela. O login ganhou dois botões (Já tenho senha / Primeiro acesso) e não apaga mais o que você digitou quando erra. O operador abre direto em Minha máquina.'],'20261217-33': ['Quem mexeu: em Pedidos, ao abrir um pedido aparece a última alteração (quem, dia e hora) e o histórico do que mudou. O botão Ordens apagadas mostra quem apagou o quê. O histórico começou em 18/12/2026.'],'20261217-34': ['Convite por link: o gestor manda um link que já leva o e-mail e o código, e a pessoa só cria a senha. A Apresentação mostra os números de hoje da fábrica (vendida até, primeiro dia livre) e no celular os botões e abas ficaram maiores.'],'20261217-35': ['Planilha: em Dados e Trello dá para baixar as ordens e o histórico de quem mexeu, para abrir no Excel. Se a leitura diária do Trello falhar, o gestor e o PCP veem um aviso no topo; a Torre continua com os dados que tem.'],'20261217-36': ['Ajustes de leitura no celular: a tabela do dia a dia ficou mais larga, a faixa de aviso e os textos pequenos ficaram maiores e mais fáceis de tocar.'],'20261217-37': ['Novidades corrigidas: agora cada versão mostra o que mudou nela. As telas do dia a dia no celular têm a primeira coluna mais larga.']
,'20261217-38': ['O aviso de que a leitura do Trello falhou agora aparece para todo mundo, não só para o gestor e o PCP. O gestor que está começando vê o menu enxuto: Caixa e Lucro e Analytics aparecem depois de 7 dias, ou em "Mostrar todas as telas", no menu da sua conta.']
,'20261217-39': ['Fase piloto: o Trello é o oficial. Se o cartão mudar no Trello, a Torre passa a mostrar o que está lá, inclusive o dia programado.']
,'20261217-40': ['Onde se muda a data de uma ordem, a Torre avisa: na fase piloto, se o cartão mudar no Trello, vale a data de lá.','Menu mais curto no piloto para gestor e PCP: Fábrica e Pedidos na frente. Minha máquina, Caixa e Lucro, Analytics e Relatórios continuam em "Mostrar todas as telas", no menu da sua conta.']
};

TELAS.apresentacao = el => {
  const n = DB.itens.length;
  const pv = { 75: previsao('75'), 120: previsao('120') }, dm = d => d ? dBR(d).slice(0, 5) : '—';
  const hoje1 = `<p class="hoje1"><b>Hoje na Poliona:</b> a 75 mm está vendida até <b>${dm(pv[75].fim)}</b> e a 120 mm até <b>${dm(pv[120].fim)}</b>. Primeiro dia livre para um pedido novo: <b>${dm(pv[75].entra)}</b> na 75 e <b>${dm(pv[120].entra)}</b> na 120 · ${n} ordens na Torre.</p>`;
  el.innerHTML = `<div class="hero"><h1>No Trello você via o cartão. <em>Aqui você vê se o pedido cabe na máquina.</em></h1>
    <p>Esta é a Torre de Controle - Poliona. Ela mostra até que dia a fábrica está vendida e quando cada pedido fica pronto, comparando o que está programado com o que a 75 e a 120 de fato produzem por dia.</p>
    ${hoje1}<button class="b" onclick="location.hash=PERFIS[EU.perfil][1]">Começar</button></div>
  <h2>Quem usava o Trello: o que mudou de lugar</h2>
  <div class="quebra curta">${tabela(['No Trello', 'Na Torre', 'Onde'], [
    ['Cartão', 'Ordem (medida, kg, quantidade, cliente, pedido)', 'Pedidos'],
    ['Quadro 75 MM e quadro 120 mm', 'As duas máquinas na mesma tabela; toque no título da coluna para ver a 75 ou a 120', 'Fábrica'],
    ['Arrastar o cartão para Concluído', 'Botão <b>Pronta</b> na linha da ordem', 'Minha máquina ou Fábrica'],
    ['Data do cartão', 'Dia programado. A previsão de saída aparece em Pedidos', 'Fábrica e Pedidos'],
    ['Etiqueta colorida', 'Etiqueta de pagamento (Cresol, Gold, Firenze…)', 'Em todas as telas'],
    ['Comentário, checklist e anexo do cartão', 'Ainda não existe na Torre. Peça pelo balão 💬', '—']])}</div>
  <ul class="tranq">
    <li><b>Os seus cartões já estão aqui:</b> ${n} ordens dos quadros 75 e 120. Nada foi apagado do Trello.</li>
    <li><b>O Trello continua sendo lido todo dia às 6h</b> até vocês largarem. Fase piloto: o Trello é o oficial. Se o cartão mudar lá, vale o do Trello.</li>
    <li><b>Se a internet cair,</b> o que você tocou fica guardado na tela e sobe sozinho quando voltar.</li>
    <li><b>Se algo travar,</b> toque no balão 💬 no canto da tela. Se não dá para usar o sistema, resolvemos em até 48 horas.</li>
  </ul>
  <h2>Como se usa no dia a dia</h2>
  <div class="quebra">${tabela(['Quem', 'Abre', 'O que faz'], [
    ['PCP', 'Fábrica', 'Lança o pedido e a Torre sugere máquina e dia. Para reprogramar, arrasta a ordem até o dia ou toca nela. Se a máquina parar, um botão empurra a fila e lista os clientes para avisar.'],
    ['Produção', 'Minha máquina', 'No celular: o que rodar agora e o que vem depois. Toca em Começar e, quando terminar, em Pronta.'],
    ['Comercial', 'Pedidos', 'Vê quanto do pedido já saiu e quando termina. Antes de prometer prazo, vê na Fábrica o primeiro dia em que cabe.'],
    ['Financeiro e diretoria', 'Caixa e Lucro', 'Caixa realizado e projetado, DRE e balanço. O alerta aparece se o caixa projetado ficar negativo.']])}</div>
  <details class="como"><summary>Como a Torre foi montada na Poliona (método Capacity Case)</summary>
    <ol><li><b>Lê</b> os quadros 75 MM e 120 mm: medida, kg da bobina, quantidade, cliente, nº do pedido, dia programado, etiqueta e o que já foi produzido.</li>
    <li><b>Junta:</b> cada linha vira uma ordem só, que aparece na fila da máquina, no pedido do cliente e na tela do operador. Digita uma vez.</li>
    <li><b>Cria</b> o que o Trello não tem: o ritmo real de cada máquina, os dias que não cabem, até quando a fábrica está vendida e o primeiro dia livre para um pedido novo.</li></ol></details>
  <details class="como"><summary>Como a previsão é calculada</summary>
    <ol><li>A Torre usa o ritmo real dos dias já produzidos em cada máquina e conta de segunda a sexta, em dois turnos, fora folgas e feriados marcados.</li>
    <li>"Produzido" e "prazo" vêm do que estava programado no cartão do Trello, não de uma medição na máquina. Nenhum número desta torre é de exemplo.</li>
    <li>"Vendida até" é o último dia de trabalho antes do primeiro dia em que sobra máquina.</li></ol></details>
  <p class="nota">Versão nova toda segunda-feira. Método Torre de Controle · Capacity Case · capacitycase.com.br</p>`;
};

// ---------- Importação do Trello (arquivo JSON exportado pelo próprio Trello) ----------
const COR_ETIQUETA = { yellow: 'Cresol', red: 'Gold', purple: 'À vista - pago', green: 'Firenze', green_dark: 'Firenze', blue: 'A receber', sky: 'A receber', black: 'OUB', black_dark: 'OUB' };
const SEPARADOR = /^\s*(FERIADO|FOLGA|MANUTEN|ETIQUETA|Total de Produ|https?:)|PREVIS/i;
function lerTitulo(nome) {
  const m = nome.match(/(\d+(?:[.,]\d+)?)\s*m?\s*x\s*(\d+)\s*m?\s*x\s*(\d+)\s*(?:kg)?\s*[-–=]?\s*(?:\([^)]*\))?\s*[-–=]?\s*(\d{1,3}(?:\.\d{3})+|\d+)/i);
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
// ---------- Exportar em planilha (CSV com ; e acentos certos para o Excel em português) ----------
function baixarCSV(nome, cab, linhas) {
  const cel = v => { let t = v === null || v === undefined ? '' : String(v); if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
  const txt = '\ufeff' + [cab, ...linhas].map(l => l.map(cel).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  a.download = `${nome}-${hoje()}.csv`; a.click();
}
const NOME_ST = { produzido: 'Pronta', entrar: 'Na fila', processo: 'Rodando' };
function exportarOrdens() {
  baixarCSV('torre-poliona-ordens', ['Pedido', 'Cliente', 'Produto', 'Máquina (mm)', 'Largura', 'Comprimento', 'Kg da bobina', 'Bobinas', 'Kg programados', 'Situação', 'Dia do pedido', 'Dia programado', 'Dia pronto', 'Etiqueta', 'Kg bons', 'Refugo (kg)', 'Feito por'],
    DB.itens.map(i => [i.pedido, i.cliente, i.produto, i.maquina, i.largura, i.comprimento, i.kgBobina, i.bobinas, kgProg(i), NOME_ST[i.status] || i.status, i.dataPedido, i.data, i.dataFim, i.etiqueta, i.kgBoa, i.refugo, i.feitoPor]));
}
async function exportarHistorico(b) {
  b.disabled = true;
  const todos = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await sb.from('poli_historico').select('em,nome,item,acao,mudou').order('em').range(de, de + 999);
    if (error) { b.disabled = false; return toast('Não consegui ler o histórico: ' + error.message); }
    todos.push(...data);
    if (data.length < 1000) break;
  }
  b.disabled = false;
  const resumo = r => Object.entries(r.mudou || {}).map(([k, v]) => r.acao === 'alterou' ? `${CAMPO[k] || k}: ${VALOR(v[0])} → ${VALOR(v[1])}` : `${CAMPO[k] || k}: ${VALOR(v)}`).join(' | ');
  baixarCSV('torre-poliona-historico', ['Quando', 'Quem', 'O que fez', 'Pedido', 'Cliente', 'O que mudou'],
    todos.map(r => { const o = DB.itens.find(x => x.id === r.item); const m = r.mudou || {}; return [new Date(r.em).toLocaleString('pt-BR'), r.nome, r.acao === 'criou' ? 'Criou a ordem' : r.acao === 'apagou' ? 'Apagou a ordem' : 'Alterou', o?.pedido || m.pedido || '', o?.cliente || m.cliente || '', resumo(r)]; }));
  toast(todos.length ? `Histórico exportado: ${todos.length} registros.` : 'O histórico ainda está vazio.');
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
       <p class="nota">Traz cartão novo, mudança de data, etiqueta e baixa. Fase piloto: o Trello é o oficial. Se o cartão mudar lá, vale o do Trello, menos na ordem já iniciada ou com produção apontada aqui. Nada é apagado.</p>`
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
      <p>Para abrir no Excel ou em outra planilha: as ordens com tudo que a Torre sabe delas, e o histórico de quem mexeu em cada uma. Os seus dados são seus.</p>
      <div class="barra"><button class="s" onclick="exportarOrdens()">Baixar ordens (planilha)</button><button class="s" onclick="exportarHistorico(this)">Baixar histórico (planilha)</button></div>
      <label class="c">Restaurar de um backup<input type="file" accept=".json" onchange="restaurarBackup(this)"></label>
    </div></div>${ultimaImportacao}`;
};

// ---------- Registro de uso: onde a pessoa clica e trava. Só telas, rótulos de botão e avisos; nunca o que ela digita ----------
const SESSAO = Math.random().toString(36).slice(2, 10), filaUso = [];
let usoRota = null, usoDesde = Date.now();
const mascara = t => String(t || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '…').replace(/\d[\d.,/-]{2,}\d/g, '…').replace(/\s+/g, ' ').trim().slice(0, 60);
function uso(tipo, alvo = '', detalhe = {}) {
  if (!EU) return;
  filaUso.push({ em: new Date().toISOString(), user_id: EU.user_id, email: EU.email || '', sessao: SESSAO, tipo, rota: location.hash.slice(1), alvo: mascara(alvo), detalhe });
  if (filaUso.length >= 40) enviarUso();
}
async function enviarUso() {
  if (!filaUso.length) return;
  const lote = filaUso.splice(0, 100);
  try { await sb.from('poli_eventos').insert(lote); } catch (_) { /* o registro nunca atrapalha quem usa */ }
}
function usoTela(id) {
  if (id === usoRota) return;
  uso('tela', id, { anterior: usoRota, ms_na_anterior: usoRota ? Date.now() - usoDesde : null });
  usoRota = id; usoDesde = Date.now();
}
setInterval(enviarUso, 15e3);
document.addEventListener('visibilitychange', () => { if (document.hidden) { uso('saida', usoRota || '', { ms_na_tela: Date.now() - usoDesde }); enviarUso(); } });
window.addEventListener('pagehide', enviarUso);
window.addEventListener('error', e => uso('erro', e.message || 'erro', { arquivo: String(e.filename || '').split('/').pop(), linha: e.lineno }));
window.addEventListener('unhandledrejection', e => uso('erro', (e.reason && e.reason.message) || 'promessa recusada'));
document.addEventListener('click', e => {
  const x = e.target.closest('button, a, summary, tr, .lin, .tlp, .placa'); if (!x || x.id === 'balao') return;
  const linha = x.matches('tr, .lin, .tlp, .placa');
  uso('clique', linha || x.matches('summary, .abre') ? 'linha' : (x.getAttribute('data-uso') || x.getAttribute('aria-label') || x.textContent), { elemento: x.tagName.toLowerCase() });
}, true);

// ---------- Sugestões e balão (padrão dos sistemas do Luiz) ----------
const TIPOS_SUG = ['Ideia de melhoria', 'Algo não funciona', 'Dúvida', 'Urgente: impede o uso'];
const STATUS_SUG = { nova: 'Nova', em_analise: 'Em análise', aprovada: 'Aprovada', em_execucao: 'Em execução', concluida: 'Concluída', rejeitada: 'Rejeitada', depois: 'Fica para depois' };
const EMAILS_LUIZ = ['luizdeamo@gmail.com', 'luiz.amo@capacitycase.com.br'];
// o que a pessoa fez nos últimos instantes: só rota e nome do botão, nunca o que foi digitado
const ultimosEventos = [];
const anotar = (tipo, valor) => { ultimosEventos.push({ t: new Date().toISOString().slice(11, 19), tipo, valor: String(valor || '').replace(/\s+/g, ' ').slice(0, 40) }); if (ultimosEventos.length > 20) ultimosEventos.shift(); };
window.addEventListener('hashchange', () => anotar('tela', location.hash.slice(1)));
const minhasRespostasNovas = () => EU ? DB.sugestoes.filter(s => s.user_id === EU.user_id && s.retorno && !s.visto_em) : [];
const respostasNovas = () => minhasRespostasNovas().length;

function novaSugestao(pergunta = '', motivo = 'menu') {
  if (!EU) return;
  const d = $('#dlg'), est = { audio: null, prints: [], mr: null, rec: null, gravando: false };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  d.innerHTML = `<div class="folha"><h1>Conta pra gente</h1>
    ${pergunta ? `<p>${esc(pergunta)}</p>` : '<p class="nota">Sai versão nova toda segunda-feira. Se algo impede você de usar o sistema, escolha "Urgente: impede o uso": resolvemos em até 48 horas.</p>'}
    <div class="form">
      <label class="c full">Tipo<select id="sgTipo">${TIPOS_SUG.map(x => `<option>${x}</option>`).join('')}</select></label>
      <label class="c full">O que você quer contar?<textarea id="sgTexto" rows="4" placeholder="Escreva, ou aperte Falar e conte com as suas palavras"></textarea></label>
    </div>
    <div class="barra"><button type="button" class="s" id="sgVoz">🎤 Falar</button><label class="s anexo">📸 Anexar print<input type="file" id="sgPrint" accept="image/*" hidden></label><span class="nota" id="sgInfo">Também dá para colar um print com Ctrl+V.</span></div>
    <div class="rod"><button class="s" data-fechar>Cancelar</button><button class="b" id="sgEnviar">Enviar</button></div></div>`;
  const ta = d.querySelector('#sgTexto'), info = d.querySelector('#sgInfo'), voz = d.querySelector('#sgVoz');
  const atualiza = () => info.textContent = [est.gravando ? 'Gravando... aperte de novo para parar.' : '', est.audio ? 'Áudio gravado.' : '', est.prints.length ? `${est.prints.length} print anexado.` : ''].filter(Boolean).join(' ') || 'Também dá para colar um print com Ctrl+V.';
  const parar = () => { est.gravando = false; voz.textContent = '🎤 Falar'; try { est.rec?.stop(); } catch (_) { } try { if (est.mr?.state === 'recording') est.mr.stop(); } catch (_) { } atualiza(); };
  voz.onclick = async () => {
    if (est.gravando) return parar();
    if (!navigator.mediaDevices?.getUserMedia) return toast('Este navegador não deixa gravar voz. Escreva o texto.');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), partes = [];
      est.mr = new MediaRecorder(stream);
      est.mr.ondataavailable = e => e.data.size && partes.push(e.data);
      est.mr.onstop = () => { est.audio = partes.length ? new Blob(partes, { type: est.mr.mimeType || 'audio/webm' }) : null; stream.getTracks().forEach(t => t.stop()); atualiza(); };
      est.mr.start();
      if (SR) {
        est.rec = new SR(); est.rec.lang = 'pt-BR'; est.rec.continuous = true; est.rec.interimResults = false;
        est.rec.onresult = ev => { for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) ta.value += (ta.value && !/\s$/.test(ta.value) ? ' ' : '') + ev.results[i][0].transcript.trim(); };
        est.rec.onerror = () => { };
        est.rec.start();
      }
      est.gravando = true; voz.textContent = '⏹ Parar'; atualiza();
    } catch (_) { toast('Não consegui usar o microfone. Escreva o texto.'); }
  };
  const addPrint = f => { if (f && /^image\//.test(f.type) && est.prints.length < 3) { est.prints.push(f); atualiza(); } };
  d.querySelector('#sgPrint').onchange = e => { addPrint(e.target.files[0]); e.target.value = ''; };
  d.onpaste = e => { for (const it of e.clipboardData?.items || []) if (it.type.startsWith('image/')) addPrint(it.getAsFile()); };
  d.querySelector('[data-fechar]').onclick = () => { parar(); d.close(); };
  d.addEventListener('close', () => { parar(); d.onpaste = null; uso('balao', motivo, { evento: 'fechou', resposta: est.enviado ? (est.audio ? 'falou' : 'enviou') : 'desistiu' }); }, { once: true });
  d.querySelector('#sgEnviar').onclick = async ev => {
    const texto = ta.value.trim();
    if (!texto && !est.audio && !est.prints.length) return toast('Escreva ou grave o que você quer contar.');
    parar(); ev.target.disabled = true;
    try {
      const base = `${EU.user_id}/${Date.now()}`, anexos = [];
      let audio_path = null;
      if (est.audio) { audio_path = `${base}-voz.${/mp4/.test(est.audio.type) ? 'm4a' : 'webm'}`; const r = await sb.storage.from('poli-sugestoes').upload(audio_path, est.audio, { contentType: est.audio.type }); if (r.error) throw r.error; }
      for (const [n, f] of est.prints.entries()) { const p = `${base}-print${n + 1}.${f.type.split('/')[1] || 'png'}`; const r = await sb.storage.from('poli-sugestoes').upload(p, f, { contentType: f.type }); if (r.error) throw r.error; anexos.push(p); }
      const contexto = { via: motivo === 'menu' ? 'balao' : 'automatico', motivo, pergunta, rota: location.hash.slice(1), largura: innerWidth, ultimos: ultimosEventos.slice() };
      const { data, error } = await sb.from('poli_sugestoes').insert({ autor: EU.nome, tipo: d.querySelector('#sgTipo').value, texto: texto || '(só áudio ou print)', tela: location.hash.slice(1), origem: est.audio ? 'voz' : 'texto', contexto, anexos, audio_path }).select().single();
      if (error) throw error;
      DB.sugestoes.push({ ...data, data: data.criado_em.slice(0, 10) });
      est.enviado = true; d.close(); toast('Anotado! 🙌'); render();
    } catch (e) { console.error(e); ev.target.disabled = false; toast('Não consegui enviar. Tente de novo.'); }
  };
  d.showModal();
  anotar('balao', motivo); uso('balao', motivo, { evento: 'abriu' });
}
function responder(id) {
  const s = DB.sugestoes.find(x => x.id === id);
  formulario('Retorno para quem sugeriu', [['status', 'Situação', 'select', Object.entries(STATUS_SUG)], ['retorno', 'Resposta (a pessoa vê na tela de onde mandou)']], s, o => {
    sb.from('poli_sugestoes').update({ status: o.status, retorno: o.retorno }).eq('id', id).then(({ error }) => {
      if (error) return toast('Não consegui gravar o retorno.');
      Object.assign(s, o, o.retorno !== s.retorno ? { visto_em: null, avaliacao: null } : {}); render();
    });
  });
}
async function avaliarSugestao(id, aval) {
  const { error } = await sb.rpc('poli_sugestao_avaliar', { p_id: id, p_avaliacao: aval });
  if (error) return toast('Não consegui registrar. Tente de novo.');
  const s = DB.sugestoes.find(x => x.id === id);
  if (s) { s.visto_em = new Date().toISOString(); if (aval) s.avaliacao = aval; }
  toast(aval === 'ficou_bom' ? 'Que bom! Obrigado.' : aval ? 'Anotado, vamos olhar de novo.' : 'Ok.'); render();
}
async function abrirAnexo(caminho) {
  const { data, error } = await sb.storage.from('poli-sugestoes').createSignedUrl(caminho, 120);
  if (error) return toast('Não consegui abrir o anexo.');
  window.open(data.signedUrl, '_blank', 'noopener');
}
// a resposta aparece na tela de onde a sugestão saiu
function retornoNaTela(rota) {
  if (!EU || rota === 'sugestoes') return;
  const l = minhasRespostasNovas().filter(s => s.tela === rota);
  if (!l.length) return;
  const el = document.createElement('div');
  el.className = 'retorno';
  el.innerHTML = l.map(s => `<div><b>Resposta à sua sugestão:</b> “${esc(s.texto.slice(0, 90))}${s.texto.length > 90 ? '…' : ''}” <span class="est feita">${esc(STATUS_SUG[s.status] || s.status)}</span><br>${esc(s.retorno)}<div class="barra"><button class="b" data-av="${s.id}|ficou_bom">Ficou bom</button><button class="s" data-av="${s.id}|ainda_nao">Ainda não ficou</button><button class="x" data-av="${s.id}|">Ok, vi</button></div></div>`).join('');
  el.querySelectorAll('[data-av]').forEach(b => b.onclick = () => { const [id, a] = b.dataset.av.split('|'); avaliarSugestao(id, a || null); });
  $('#tela').prepend(el);
}
TELAS.sugestoes = el => {
  const gestor = EU.perfil === 'gestor';
  el.innerHTML = `<div class="barra"><button class="b" onclick="novaSugestao()">+ Nova sugestão</button></div>
    <div class="caixa">Sugestões de segunda a quarta, reunião na quinta, versão nova toda segunda-feira. O que é urgente (impede usar o sistema) é resolvido em até 48 horas. Cada sugestão só aparece para quem escreveu e para o gestor.</div>
    <h2>Sugestões</h2>${tabela(['Data', 'Quem', 'Tipo', 'Sugestão', 'Situação', 'Retorno', ''], [...DB.sugestoes].reverse().map(s => {
      const anexos = [...(s.audio_path ? [['🎤 ouvir', s.audio_path]] : []), ...(s.anexos || []).map((p, n) => [`📸 print ${n + 1}`, p])].map(([t, p]) => `<button class="x" onclick="abrirAnexo('${esc(p)}')">${t}</button>`).join(' ');
      const meu = s.user_id === EU.user_id && s.retorno && !s.avaliacao;
      return [dBR(s.data), esc(s.autor || '—'), esc(s.tipo), `<span style="white-space:normal;display:block;min-width:220px">${esc(s.texto)}${anexos ? '<br>' + anexos : ''}</span>`, esc(STATUS_SUG[s.status] || s.status),
        `<span style="white-space:normal;display:block;min-width:180px">${esc(s.retorno || '—')}${s.avaliacao ? `<br><small>${s.avaliacao === 'ficou_bom' ? 'Ficou bom' : 'Ainda não ficou'}</small>` : ''}</span>`,
        (gestor ? `<button class="x" onclick="responder('${s.id}')">responder</button>` : '') + (meu ? `<button class="x" onclick="avaliarSugestao('${s.id}','ficou_bom')">Ficou bom</button><button class="x" onclick="avaliarSugestao('${s.id}','ainda_nao')">Ainda não</button>` : '')];
    }), 'Nenhuma sugestão ainda.')}`;
};
$('#balao').onclick = () => novaSugestao();
// o balão se oferece sozinho, no máximo uma vez a cada 15 min, nunca para o Luiz nem com diálogo aberto
function balaoAuto(motivo, pergunta) {
  if (!EU || $('#dlg').open || EMAILS_LUIZ.includes((EU.email || '').toLowerCase())) return;
  const ult = +localStorage.getItem(CHAVE + '-balao') || 0;
  if (Date.now() - ult < 15 * 60e3) return;
  localStorage.setItem(CHAVE + '-balao', Date.now());
  setTimeout(() => { if (!$('#dlg').open) novaSugestao(pergunta, motivo); }, 400);
}
let cliques = { alvo: null, n: 0, t: 0 };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.id === 'balao') return;
  if (b.closest('.desfazer')) { balaoAuto('desfez', 'Você desfez o que tinha feito. Faltou alguma coisa, ou o botão confundiu?'); return; }
  anotar('clique', b.matches('.abre') ? 'linha' : b.textContent);
  if ($('#dlg').open) return;
  const chave = b.textContent + location.hash, agora = Date.now();
  cliques = chave === cliques.alvo && agora - cliques.t < 1000 ? { ...cliques, n: cliques.n + 1, t: agora } : { alvo: chave, n: 1, t: agora };
  if (cliques.n === 3) uso('raiva', b.matches('.abre') ? 'linha' : b.textContent);
  if (cliques.n >= 3 && !/\+1 bobina|dia/.test(b.textContent)) balaoAuto('travou', 'Parece que alguma coisa travou. Conta pra gente o que você queria fazer?');
});
// o sistema recusou algo (aviso de erro ou de "preencha")
const toastBase = toast;
window.toast = msg => { toastBase(msg); uso('aviso', /^(Não consegui|Informe|Escreva|Preencha|O seu perfil|Este navegador)/.test(String(msg)) ? msg : 'aviso', { erro: /^(Não consegui|Informe|Escreva|Preencha|O seu perfil|Este navegador)/.test(String(msg)) }); if (/^(Não consegui|Informe|Escreva|Preencha|O seu perfil)/.test(String(msg))) { anotar('aviso', msg); balaoAuto('recusa', 'O sistema recusou ou não deixou fazer algo. Isso atrapalhou? Conta pra gente.'); } };
// foi de A para B e voltou para A em menos de 30 s
let rotas = [];
window.addEventListener('hashchange', () => {
  const r = location.hash.slice(1), agora = Date.now();
  rotas = [...rotas, { r, t: agora }].filter(x => agora - x.t < 30e3).slice(-3);
  if (rotas.length === 3 && rotas[0].r === rotas[2].r && rotas[0].r !== rotas[1].r) balaoAuto('voltou', 'Você foi e voltou de tela. Não achou o que procurava?');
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
  const chaves = Object.keys(NOVIDADES), ate = chaves.indexOf(VERSAO), de = chaves.indexOf(vista);
  const novas = vista && vista !== VERSAO && ate >= 0 ? chaves.slice(de >= 0 ? de + 1 : ate, ate + 1) : [];
  if (novas.length) {
    const d = $('#dlg');
    d.innerHTML = `<form method="dialog"><h1>Novidades</h1><ul>${novas.flatMap(k => NOVIDADES[k]).map(x => `<li>${x}</li>`).join('')}</ul><div class="rod"><button class="b">Entendi</button></div></form>`;
    d.showModal();
  }
})();
entrar();
