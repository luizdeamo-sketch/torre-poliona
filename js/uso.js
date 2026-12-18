// Uso da Torre: como o sistema está sendo usado e onde as pessoas travam. Só o gestor vê (o banco também só deixa o gestor ler).
// Fala das telas, não de produtividade das pessoas. Lê poli_eventos, que nunca guarda o que a pessoa digita.
const An = { dias: 7, teste: false, eventos: null, membros: null, carregando: false, erro: '' };
const NOMES_TELA = { apresentacao: 'Apresentação', fabrica: 'Fábrica', pedidos: 'Pedidos', maquina: 'Minha máquina', financeiro: 'Caixa e Lucro', relatorios: 'Relatórios', analytics: 'Analytics', uso: 'Uso da Torre', sugestoes: 'Sugestões', dados: 'Dados e Trello', pessoas: 'Pessoas', comercial: 'Comercial' };
const nomeTela = r => NOMES_TELA[r] || r || '—';

async function anCarregar() {
  An.carregando = true; An.erro = '';
  const de = new Date(Date.now() - An.dias * 864e5).toISOString();
  try {
    let tudo = [];
    for (let p = 0; p < 10; p++) {   // 1000 por vez; 10 mil eventos é muito mais do que a fábrica gera em 30 dias
      const { data, error } = await sb.from('poli_eventos').select('em,email,sessao,tipo,rota,alvo,detalhe').gte('em', de).order('em').range(p * 1000, p * 1000 + 999);
      if (error) throw error;
      tudo = tudo.concat(data);
      if (data.length < 1000) break;
    }
    An.eventos = tudo;
    const m = await sb.from('poli_membros').select('email,nome,perfil,ativo,user_id');
    An.membros = m.data || [];
  } catch (e) { console.error(e); An.erro = 'Não consegui ler o registro de uso agora. Tente de novo em instantes.'; }
  An.carregando = false;
  if (location.hash === '#uso') render();
}

TELAS.uso = el => {
  if (EU.perfil !== 'gestor') { el.innerHTML = '<div class="vazio">Esta tela é só do gestor.</div>'; return; }
  const topoHtml = topo('Uso da Torre', 'Como a Torre está sendo usada') +
    `<div class="barra"><span class="nota">Período:</span>${[1, 7, 30].map(n => `<button class="${An.dias === n ? 'b' : 's'}" data-ad="${n}">${n === 1 ? 'Hoje e ontem' : n + ' dias'}</button>`).join('')}
     <label class="nota"><input type="checkbox" id="anTeste" ${An.teste ? 'checked' : ''}> incluir testes do Luiz</label></div>`;
  const ligar = () => {
    el.querySelectorAll('[data-ad]').forEach(b => b.onclick = () => { An.dias = +b.dataset.ad; An.eventos = null; render(); });
    const t = $('#anTeste'); if (t) t.onchange = () => { An.teste = t.checked; render(); };
  };
  if (An.erro) { el.innerHTML = topoHtml + `<div class="vazio">${An.erro}</div>`; ligar(); return; }
  if (!An.eventos) { el.innerHTML = topoHtml + '<div class="vazio">Lendo o registro de uso…</div>'; ligar(); if (!An.carregando) anCarregar(); return; }

  const LUIZ = ['luizdeamo@gmail.com', 'luiz.amo@capacitycase.com.br'];
  const ev = An.eventos.filter(e => An.teste || !LUIZ.includes((e.email || '').toLowerCase()));
  const nome = em => (An.membros || []).find(m => (m.email || '').toLowerCase() === (em || '').toLowerCase())?.nome || em || '—';
  const por = (l, f) => { const o = {}; for (const x of l) { const k = f(x); (o[k] ||= []).push(x); } return o; };
  const topN = (o, n = 8) => Object.entries(o).sort((a, b) => b[1].length - a[1].length).slice(0, n);
  const tipo = t => ev.filter(e => e.tipo === t);
  const recusas = ev.filter(e => e.tipo === 'aviso' && e.detalhe?.erro);
  const raiva = tipo('raiva'), erros = tipo('erro');
  const hora = e => new Date(e.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

  const pessoas = Object.entries(por(ev, e => e.email)).map(([em, l]) => ({
    em, telas: l.filter(e => e.tipo === 'tela').length, cliques: l.filter(e => e.tipo === 'clique').length,
    sessoes: new Set(l.map(e => e.sessao)).size, ultimo: l.at(-1).em
  })).sort((a, b) => b.ultimo.localeCompare(a.ultimo));
  const semAcesso = (An.membros || []).filter(m => m.ativo && !LUIZ.includes((m.email || '').toLowerCase()) && !pessoas.some(p => (p.em || '').toLowerCase() === (m.email || '').toLowerCase()));

  // tempo em cada tela: cada evento "tela" diz quanto a pessoa ficou na anterior
  const tempo = {};
  for (const e of tipo('tela')) { const a = e.detalhe?.anterior, ms = e.detalhe?.ms_na_anterior; if (a && ms > 0 && ms < 30 * 60e3) (tempo[a] ||= []).push(ms); }
  const telas = Object.entries(por(tipo('tela'), e => e.rota)).sort((a, b) => b[1].length - a[1].length);
  const abertas = new Set(telas.map(t => t[0])), todas = PERFIS.gestor.filter(k => TELAS[k] && k !== 'apresentacao');
  const nuncaAbertas = todas.filter(k => !abertas.has(k));

  // vai-e-volta: A → B → A em menos de 30 s na mesma sessão
  const vv = {};
  for (const l of Object.values(por(tipo('tela'), e => e.sessao))) for (let i = 2; i < l.length; i++) if (l[i].rota === l[i - 2].rota && l[i].rota !== l[i - 1].rota && new Date(l[i].em) - new Date(l[i - 2].em) < 30e3) { const k = nomeTela(l[i].rota) + ' → ' + nomeTela(l[i - 1].rota) + ' → volta'; (vv[k] ||= []).push(l[i]); }

  const cliques = topN(por(tipo('clique'), e => nomeTela(e.rota) + ' · ' + (e.alvo || '?')), 10);
  const sug = DB.sugestoes.filter(s => (s.status || 'nova') === 'nova' && !s.retorno);
  const balao = por(ev.filter(e => e.tipo === 'balao' && e.detalhe?.evento === 'abriu'), e => e.alvo || '?');

  const rel = por(ev.filter(e => e.tipo === 'relatorio'), e => e.alvo);

  el.innerHTML = topoHtml + `
    <div class="kpis">
      ${kpi('Pessoas que entraram', pessoas.length, 'Nenhuma ainda')}${kpi('Telas abertas', tipo('tela').length, 'Nenhuma')}${kpi('Cliques', tipo('clique').length, 'Nenhum')}
      ${kpi('Recusas do sistema', recusas.length)}${kpi('Cliques repetidos', raiva.length)}${kpi('Erros de programa', erros.length)}
    </div>
    ${!ev.length ? '<div class="caixa">Ainda não há uso registrado neste período. Os números começam a aparecer quando alguém, além de você, abrir a Torre.</div>' : ''}
    ${erros.length ? `<h2>Erros de programa <small>são nossos: precisam de correção</small></h2>${tabela(['Quando', 'Quem', 'Tela', 'Erro'], erros.slice(-10).reverse().map(e => [hora(e), esc(nome(e.email)), nomeTela(e.rota), esc(e.alvo)]))}` : ''}
    <h2>Quem usou</h2>${tabela(['Pessoa', 'Última vez', 'Visitas', 'Telas abertas', 'Cliques'], pessoas.map(p => [esc(nome(p.em)), hora({ em: p.ultimo }), p.sessoes, p.telas, p.cliques]), 'Ninguém além de você usou neste período.')}
    ${semAcesso.length ? `<p class="nota">Têm acesso e não abriram neste período: ${semAcesso.map(m => esc(m.nome) + (m.user_id ? '' : ' (ainda não criou a senha)')).join(', ')}.</p>` : ''}
    <h2>Onde as pessoas travam</h2>
    ${tabela(['Sinal', 'Tela', 'O que aconteceu', 'Vezes'], [
      ...topN(por(recusas, e => nomeTela(e.rota) + '|' + e.alvo), 6).map(([k, l]) => ['Sistema recusou', k.split('|')[0], esc(k.split('|')[1]), l.length]),
      ...topN(por(raiva, e => nomeTela(e.rota) + '|' + e.alvo), 6).map(([k, l]) => ['3 cliques seguidos', k.split('|')[0], 'botão ' + esc(k.split('|')[1]), l.length]),
      ...topN(vv, 5).map(([k, l]) => ['Foi e voltou', '', esc(k), l.length]),
      ...Object.entries(balao).filter(([k]) => k !== 'menu').map(([k, l]) => ['Balão se ofereceu', '', { travou: 'por travamento', recusa: 'por recusa do sistema', desfez: 'depois de desfazer', voltou: 'por vai-e-volta' }[k] || esc(k), l.length])
    ], 'Nenhum sinal de dúvida neste período.')}
    <h2>Telas mais usadas</h2>${tabela(['Tela', 'Aberturas', 'Tempo médio'], telas.map(([r, l]) => { const t = tempo[r]; return [nomeTela(r), l.length, t ? fmt(t.reduce((a, b) => a + b, 0) / t.length / 1000) + ' s' : '—']; }), 'Sem dados.')}
    ${nuncaAbertas.length && ev.length ? `<p class="nota">Ninguém abriu: ${nuncaAbertas.map(nomeTela).join(', ')}.</p>` : ''}
    <h2>Onde mais clicam</h2>${tabela(['Tela · botão', 'Cliques'], cliques.map(([k, l]) => [esc(k), l.length]), 'Sem dados.')}
    <h2>Relatórios</h2>${tabela(['Relatório', 'Aberto', 'Impresso', 'Copiado'], Object.entries(rel).map(([k, l]) => [esc(REL_LISTA.find(r => r[0] === k)?.[1] || k), l.filter(e => e.detalhe?.acao === 'abriu').length, l.filter(e => e.detalhe?.acao === 'imprimir').length, l.filter(e => e.detalhe?.acao === 'copiar').length]), 'Nenhum relatório aberto ainda.')}
    <h2>Sugestões <small>${sug.length} sem resposta</small></h2>${sug.length ? tabela(['Data', 'Quem', 'Tipo', 'Sugestão'], sug.slice(-8).reverse().map(s => [dBR(s.data), esc(s.autor), esc(s.tipo), esc(s.texto.slice(0, 140))])) + '<div class="barra"><button class="s" onclick="location.hash=\'#sugestoes\'">Responder em Sugestões</button></div>' : '<div class="vazio">Nada esperando resposta.</div>'}
    <p class="nota">Este painel mostra telas, botões e avisos do sistema. Nunca mostra o que a pessoa digitou. Ele serve para ajustar a Torre, não para avaliar ninguém.</p>`;
  ligar();
};
