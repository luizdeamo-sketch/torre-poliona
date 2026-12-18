// Login e banco compartilhado (Supabase, tabelas poli_*). Quem vê e grava o quê é decidido pelo RLS no banco;
// o que está aqui só esconde da tela o que o perfil não usa.
const SB_URL = 'https://humotachvkvspdfdksii.supabase.co';
const SB_KEY = 'sb_publishable_IDTPrU_0rBVYey3yhvvR8w_05WaC2Q8'; // chave pública, feita para ir no navegador
const sb = supabase.createClient(SB_URL, SB_KEY, { auth: { storageKey: 'poli-auth' } });
let EU = null;          // { nome, perfil, user_id }
let carregado = false; // já houve uma carga: a partir daí, edição local não enviada é preservada
let espelho = {};       // id da linha -> JSON que está no banco
let fila = Promise.resolve();

const LISTAS = ['itens', 'clientes', 'horas', 'paradas', 'devolucoes', 'lancamentos', 'contas'];
const MAPAS = ['dre', 'balanco', 'caixaPassado', 'produtos'];
// a segunda tela de cada lista é a de entrada do perfil
const PERFIS = {
  gestor: ['apresentacao', 'fabrica', 'pedidos', 'maquina', 'financeiro', 'relatorios', 'analytics', 'sugestoes', 'dados', 'pessoas', 'uso', 'comercial'],
  pcp: ['apresentacao', 'fabrica', 'pedidos', 'maquina', 'relatorios', 'sugestoes', 'dados', 'comercial'],
  producao: ['apresentacao', 'maquina', 'fabrica', 'sugestoes'],
  comercial: ['apresentacao', 'pedidos', 'fabrica', 'relatorios', 'sugestoes', 'comercial'],
  financeiro: ['apresentacao', 'financeiro', 'sugestoes']
};
const NOME_PERFIL = { gestor: 'Gestor (vê tudo)', pcp: 'PCP', producao: 'Produção', comercial: 'Comercial', financeiro: 'Financeiro' };

function paraLinhas() {
  const o = {};
  for (const c of LISTAS) for (const x of DB[c]) o[c + ':' + x.id] = { colecao: c, dados: x };
  for (const c of MAPAS) for (const k in DB[c]) o[c + ':' + k] = { colecao: c, dados: DB[c][k] };
  for (const m in DB.config.maquinas) o['maquina:' + m] = { colecao: 'maquina', dados: DB.config.maquinas[m] };
  o['periodo:geral'] = { colecao: 'periodo', dados: { periodoIni: DB.config.periodoIni, periodoFim: DB.config.periodoFim, material: DB.config.material ?? null } };
  o['caixa:geral'] = { colecao: 'caixa', dados: { saldoAtual: DB.config.saldoAtual, saldoInicial: DB.config.saldoInicial } };
  return o;
}
// o jsonb do banco reordena as chaves: compara sempre com as chaves ordenadas
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map(q => [q, x[q]])) : x);

async function carregar() {
  const linhas = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await sb.from('poli_dados').select('id,colecao,dados').order('id').range(de, de + 999);
    if (error) throw error;
    linhas.push(...data);
    if (data.length < 1000) break;
  }
  const sug = await sb.from('poli_sugestoes').select('*').order('criado_em');
  if (sug.error) throw sug.error;
  // edição local ainda não enviada (feita enquanto a carga viajava): guarda para reaplicar
  const pend = { subir: [], apagar: [] };
  if (carregado) {
    const agora = paraLinhas();
    for (const [id, l] of Object.entries(agora)) if (espelho[id] !== canon(l.dados)) pend.subir.push([id, l]);
    for (const id in espelho) if (!(id in agora)) pend.apagar.push(id);
  }
  const d = VAZIO();
  for (const l of linhas) {
    const k = l.id.slice(l.colecao.length + 1);
    if (LISTAS.includes(l.colecao)) d[l.colecao].push(l.dados);
    else if (MAPAS.includes(l.colecao)) d[l.colecao][k] = l.dados;
    else if (l.colecao === 'maquina') d.config.maquinas[k] = l.dados;
    else Object.assign(d.config, l.dados);
  }
  d.sugestoes = sug.data.map(s => ({ ...s, data: s.criado_em.slice(0, 10) }));
  DB = d;
  // o espelho nasce do que as telas enxergam, assim valores padrão não viram gravação
  espelho = Object.fromEntries(Object.entries(paraLinhas()).map(([id, l]) => [id, canon(l.dados)]));
  carregado = true;
  // reaplica o que era só local: a próxima gravação envia, nada se perde
  for (const [id, l] of pend.subir) {
    const k = id.slice(l.colecao.length + 1);
    if (LISTAS.includes(l.colecao)) { const i = DB[l.colecao].findIndex(x => x.id === k); if (i >= 0) DB[l.colecao][i] = l.dados; else DB[l.colecao].push(l.dados); }
    else if (MAPAS.includes(l.colecao)) DB[l.colecao][k] = l.dados;
    else if (l.colecao === 'maquina') DB.config.maquinas[k] = l.dados;
    else Object.assign(DB.config, l.dados);
  }
  for (const id of pend.apagar) {
    const c = id.split(':')[0], k = id.slice(c.length + 1);
    if (LISTAS.includes(c)) DB[c] = DB[c].filter(x => x.id !== k);
    else if (MAPAS.includes(c)) delete DB[c][k];
    else if (c === 'maquina') delete DB.config.maquinas[k];
  }
  if (pend.subir.length || pend.apagar.length) salvar();
}

function salvar() {
  fila = fila.then(enviar).catch(async e => {
    console.error(e);
    if (e.code === '42501') {
      toast('O seu perfil não pode alterar essa informação.');
      espelho = Object.fromEntries(Object.entries(paraLinhas()).map(([id, l]) => [id, canon(l.dados)]));
      carregado = false; // recusa de permissão: volta ao que o banco tem
      try { await carregar(); render(); } catch (_) { /* sem rede */ }
    } else toast('Não consegui gravar. A sua alteração continua na tela e será enviada de novo; confira a internet.');
  });
}
async function enviar() {
  const agora = paraLinhas(), subir = [], apagar = [];
  for (const [id, l] of Object.entries(agora)) if (espelho[id] !== canon(l.dados)) subir.push({ id, colecao: l.colecao, dados: l.dados, atualizado_em: new Date().toISOString() });
  for (const id in espelho) if (!(id in agora)) apagar.push(id);
  for (let i = 0; i < subir.length; i += 400) {
    const lote = subir.slice(i, i + 400);
    const { error } = await sb.from('poli_dados').upsert(lote);
    if (error) throw error;
    for (const x of lote) espelho[x.id] = canon(x.dados);
  }
  for (let i = 0; i < apagar.length; i += 100) {
    const lote = apagar.slice(i, i + 100);
    const { error } = await sb.from('poli_dados').delete().in('id', lote);
    if (error) throw error;
    for (const id of lote) delete espelho[id];
  }
}
// situação da leitura diária do Trello (todos os perfis veem só "falhou ou não" e a hora); confere a cada 5 minutos
let TRELLO = null, _trT = 0;
async function lerEstadoTrello() {
  if (Date.now() - _trT < 3e5) return;
  _trT = Date.now();
  const { data } = await sb.rpc('poli_trello_falha');
  TRELLO = data && data.falhou ? { resultado: 'Falhou', ultima: data.ultima } : null;
}
const quando = t => new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
// confere a cada rodada se o acesso continua valendo e se o gestor mudou as telas da pessoa
async function verificarAcesso() {
  const { data, error } = await sb.from('poli_membros').select('nome,perfil,ativo,telas,bloqueado_ate').eq('user_id', EU.user_id).maybeSingle();
  if (error || !data) return true;
  const susp = data.bloqueado_ate && new Date(data.bloqueado_ate) > new Date();
  if (!data.ativo || susp) {
    await sb.auth.signOut({ scope: 'local' }); EU = null;
    telaLogin(false, susp ? 'O seu acesso foi suspenso até ' + quando(data.bloqueado_ate) + '. Fale com o gestor.' : 'O seu acesso foi encerrado. Fale com o gestor.');
    return false;
  }
  EU.nome = data.nome; EU.perfil = data.perfil; EU.telas = data.telas;
  lerEstadoTrello().catch(() => { });
  return true;
}
async function atualizarDaNuvem() {
  if (!EU || document.hidden || Fila.arrastando || $('#dlg').open || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  fila = fila.then(async () => {
    if (!(await verificarAcesso())) return;
    await carregar();
    if (!$('#dlg').open && !Fila.arrastando && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) render();
  }).catch(() => { });
}
setInterval(atualizarDaNuvem, 12e3);
document.addEventListener('visibilitychange', atualizarDaNuvem);

function telaLogin(primeiro = false, aviso = '', v = {}) {
  document.body.classList.add('fora');
  $('#tela').innerHTML = `<form class="login" id="fLogin">
    <div class="marca"><b>p<i class="ilhos"></i>liona</b><span>Torre de Controle - Poliona</span></div>
    <div class="modos"><button type="button" class="${primeiro ? '' : 'on'}" data-modo="0">Já tenho senha</button><button type="button" class="${primeiro ? 'on' : ''}" data-modo="1">Primeiro acesso</button></div>
    ${aviso ? `<div class="aviso">${esc(aviso)}</div>` : ''}
    <label class="c">E-mail<input name="email" type="email" required autocomplete="username" value="${esc(v.email || '')}"></label>
    ${primeiro ? `<label class="c">Código de acesso que o gestor te passou<input name="codigo" required autocomplete="off" autocapitalize="characters" value="${esc(v.codigo || '')}"></label>` : ''}
    <label class="c">${primeiro ? 'Crie a sua senha (8 caracteres ou mais)' : 'Senha'}<input name="senha" type="password" required ${primeiro ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}></label>
    <button class="b">${primeiro ? 'Criar senha e entrar' : 'Entrar'}</button>
    <p class="nota">${primeiro ? 'O código vem na mensagem do gestor e vale 7 dias.' : 'Esqueceu a senha? Peça ao gestor um código novo e use Primeiro acesso.'}</p>
  </form>`;
  $('#fLogin').querySelectorAll('.modos button').forEach(b => b.onclick = () => telaLogin(b.dataset.modo === '1', '', { email: $('#fLogin').email.value }));
  $('#fLogin').onsubmit = async ev => {
    ev.preventDefault();
    const f = ev.target, email = f.email.value.trim().toLowerCase(), senha = f.senha.value, codigo = f.codigo ? f.codigo.value : '';
    f.querySelector('.b').disabled = true;
    try {
      if (primeiro) {
        const r = await fetch(SB_URL + '/functions/v1/poli-primeiro-acesso', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify({ email, senha, codigo }) });
        const j = await r.json();
        if (!r.ok) return telaLogin(true, j.erro || 'Não consegui criar o acesso.', { email, codigo });
      }
      const { error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error) return telaLogin(false, 'E-mail ou senha não conferem.', { email });
      entrar();
    } catch (e) { telaLogin(primeiro, 'Sem conexão. Tente de novo.', { email, codigo }); }
  };
}
// link de convite: #convite=e-mail~código (o trecho depois do # nunca vai para o servidor; é apagado do endereço ao abrir)
function conviteDoLink() {
  const m = location.hash.match(/^#convite=([^~]+)~([A-Za-z0-9]+)$/);
  if (!m) return null;
  history.replaceState(null, '', location.pathname + location.search);
  try { return { email: decodeURIComponent(m[1]), codigo: m[2].toUpperCase() }; } catch (_) { return null; }
}
async function entrar() {
  const { data: { session } } = await sb.auth.getSession();
  const cv = conviteDoLink();
  if (!session) return cv ? telaLogin(true, '', cv) : telaLogin();
  const { data, error } = await sb.from('poli_membros').select('nome,perfil,user_id,telas,bloqueado_ate').eq('user_id', session.user.id).eq('ativo', true).maybeSingle();
  if (error) return telaLogin(false, 'Não consegui conectar. Tente de novo.');
  if (!data) { await sb.auth.signOut({ scope: 'local' }); return telaLogin(false, 'Este login não tem acesso à Torre da Poliona. Peça o acesso ao gestor.'); }
  if (data.bloqueado_ate && new Date(data.bloqueado_ate) > new Date()) { await sb.auth.signOut({ scope: 'local' }); return telaLogin(false, 'O seu acesso está suspenso até ' + quando(data.bloqueado_ate) + '. Fale com o gestor.'); }
  try { await carregar(); } catch (e) { return telaLogin(false, 'Não consegui carregar os dados. Tente de novo.'); }
  EU = { ...data, email: session.user.email };
  if (EU.perfil === 'financeiro' && Fin.aba === 'comercial') Fin.aba = 'fluxo';
  document.body.classList.remove('fora');
  render();
}
async function sair() {
  await fila;
  await sb.auth.signOut({ scope: 'local' });
  location.hash = ''; location.reload();
}

// ---------- Pessoas (só o gestor) ----------
async function convidar() {
  formulario('Dar acesso a uma pessoa', [['nome', 'Nome'], ['email', 'E-mail', 'email'], ['perfil', 'O que ela faz', 'select', Object.entries(NOME_PERFIL)]], { perfil: 'producao' }, o => {
    if (!o.nome || !o.email) { toast('Informe o nome e o e-mail.'); return false; }
    gerarCodigo(o.email, o.nome, o.perfil);
  });
}
async function gerarCodigo(email, nome, perfil) {
  const { data, error } = await sb.rpc('poli_convidar', { p_email: email, p_nome: nome, p_perfil: perfil });
  if (error) return toast(error.message);
  const link = location.origin + location.pathname + '#convite=' + encodeURIComponent(email) + '~' + data;
  const msg = `Oi ${nome}! Seu acesso à Torre de Controle - Poliona:\n${link}\nÉ só abrir o link, criar a sua senha (8 caracteres ou mais) e entrar. Se pedir o código, é ${data}. O código vale 7 dias. Se um dia esquecer a senha, peça um código novo para mim e use \"Primeiro acesso\".`;
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog"><h1>Mande esta mensagem para ${esc(nome)}</h1><textarea rows="7" style="width:100%" readonly>${esc(msg)}</textarea><p class="nota">O link já leva o e-mail e o código. Ele aparece só agora: se perder, gere outro na lista de pessoas.</p><div class="rod"><button class="b">Fechar</button></div></form>`;
  d.showModal();
  render();
}
let PESSOAS = [];
async function mudarAcesso(i, ativo, perfil) {
  const p = PESSOAS[i];
  const { error } = await sb.rpc('poli_alterar_membro', { p_id: p.id, p_perfil: perfil || p.perfil, p_ativo: ativo });
  if (error) toast(error.message);
  render();
}
const indice = dias => Math.min(100, Math.round((dias || 0) / 22 * 100));
const tempoDe = min => !min ? '0 min' : min < 60 ? min + ' min' : Math.floor(min / 60) + ' h ' + (min % 60 ? (min % 60) + ' min' : '');
const NOME_TELA = Object.fromEntries([...MENU, ...ENGRENAGEM]);
const suspenso = p => p.bloqueado_ate && new Date(p.bloqueado_ate) > new Date();
function situacao(p) {
  return suspenso(p) ? `<span class="tag er">suspenso até ${quando(p.bloqueado_ate)}</span>` : !p.ativo ? '<span class="tag er">sem acesso</span>'
    : p.user_id ? '<span class="tag ok">ativo</span>' : '<span class="tag al">falta criar a senha</span>';
}
// números de uso: o mesmo bloco serve ao gestor (ficha de cada pessoa) e à própria pessoa (Minha conta)
function blocoNumeros(n) {
  const ind = indice(n.dias30), max = Math.max(1, ...(n.telas || []).map(t => t.n));
  const dias = new Set((n.dias || []).map(d => String(d)));
  const faixa = Array.from({ length: 30 }, (_, k) => { const d = new Date(Date.now() - (29 - k) * 864e5), iso = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); return `<i class="${dias.has(iso) ? 'on' : ''}" title="${dBR(iso)}"></i>`; }).join('');
  return `<div class="kpis nums">
      <div><b>${n.acessos || 0}</b><span>acessos</span></div>
      <div><b>${n.dias30 || 0}</b><span>dias de uso em 30 dias</span></div>
      <div><b>${ind}%</b><span>índice de uso</span></div>
      <div><b>${tempoDe(n.minutos)}</b><span>tempo na Torre</span></div>
      <div><b>${n.ultimo ? quando(n.ultimo) : '—'}</b><span>última entrada</span></div></div>
    <p class="nota">Índice de uso = dias com uso nos últimos 30 dias ÷ 22 dias úteis. Cada risco abaixo é um dia.</p>
    <div class="faixa30">${faixa}</div>
    ${(n.telas || []).length ? `<h2>Telas mais usadas</h2><div class="barras">${n.telas.map(t => `<div><span>${esc(NOME_TELA[t.tela] || t.tela)}</span><i style="width:${Math.round(t.n / max * 100)}%"></i><b>${t.n}</b></div>`).join('')}</div>` : '<p class="nota">Ainda não há uso registrado.</p>'}`;
}
let FICHA = null;
async function abrirPessoa(i) {
  const p = PESSOAS[i];
  if (p.user_id && p.user_id === EU.user_id) { location.hash = '#conta'; return; }
  FICHA = i;
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog" class="ficha"><h1>${esc(p.nome)}</h1><div class="vazio">Carregando…</div></form>`;
  d.showModal();
  const { data: n, error } = p.user_id ? await sb.rpc('poli_numeros', { p_user: p.user_id }) : { data: { acessos: 0, dias30: 0, minutos: 0, telas: [], dias: [] } };
  if (error) { d.querySelector('.vazio').textContent = error.message; return; }
  const base = (PERFIS[p.perfil] || []).filter(k => !['apresentacao', 'sugestoes', 'pessoas', 'uso'].includes(k));
  const marcadas = p.telas || base;
  d.innerHTML = `<form method="dialog" class="ficha">
    <h1>${esc(p.nome)}</h1>
    <p class="nota">${esc(p.email)} · ${NOME_PERFIL[p.perfil]} · ${situacao(p)}</p>
    ${blocoNumeros(n)}
    <h2>O que ${esc(p.nome.split(' ')[0])} pode ver</h2>
    <p class="nota">Apresentação e Sugestões ficam sempre liberadas. ${p.telas ? 'Telas ajustadas para esta pessoa.' : 'Hoje vale o padrão do perfil.'}</p>
    <div class="telas">${base.map(k => `<label><input type="checkbox" value="${k}" ${marcadas.includes(k) ? 'checked' : ''}> ${NOME_TELA[k] || k}</label>`).join('')}</div>
    <div class="acoes"><button type="button" class="s" onclick="salvarTelas(${i})">Salvar telas</button>${p.telas ? `<button type="button" class="x" onclick="salvarTelas(${i},true)">Voltar ao padrão do perfil</button>` : ''}</div>
    <h2>Acesso</h2>
    <div class="acoes">
      <label class="c">Perfil<select id="fPerfil" onchange="mudarAcesso(${i},${p.ativo},this.value);$('#dlg').close()">${Object.entries(NOME_PERFIL).map(([k, t]) => `<option value="${k}" ${k === p.perfil ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <button type="button" class="s" onclick="$('#dlg').close();gerarCodigo(PESSOAS[${i}].email,PESSOAS[${i}].nome,PESSOAS[${i}].perfil)">Resetar a senha (gerar código novo)</button>
    </div>
    <div class="acoes">
      ${suspenso(p) ? `<button type="button" class="s" onclick="suspender(${i},0)">Liberar agora</button>` : `<label class="c">Suspender por<select id="fSusp"><option value="1">1 dia</option><option value="7">7 dias</option><option value="30">30 dias</option></select></label><button type="button" class="s" onclick="suspender(${i},+$('#fSusp').value)">Suspender</button>`}
      ${p.ativo ? `<button type="button" class="x" onclick="if(confirm('Encerrar o acesso de ${esc(p.nome).replace(/'/g, '')}?'))mudarAcesso(${i},false);$('#dlg').close()">Encerrar o acesso</button>` : `<button type="button" class="s" onclick="mudarAcesso(${i},true);$('#dlg').close()">Reativar o acesso</button>`}
    </div>
    <div class="rod"><button class="b">Fechar</button></div></form>`;
}
async function salvarTelas(i, padrao) {
  const p = PESSOAS[i];
  const marc = padrao ? null : [...$('#dlg').querySelectorAll('.telas input:checked')].map(x => x.value);
  const { error } = await sb.rpc('poli_definir_telas', { p_id: p.id, p_telas: marc });
  if (error) return toast(error.message);
  toast(padrao ? 'Voltou ao padrão do perfil.' : 'Telas salvas. A pessoa vê a mudança em até 15 segundos.');
  $('#dlg').close(); render();
}
async function suspender(i, dias) {
  const p = PESSOAS[i];
  const ate = dias ? new Date(Date.now() + dias * 864e5).toISOString() : null;
  const { error } = await sb.rpc('poli_bloquear', { p_id: p.id, p_ate: ate });
  if (error) return toast(error.message);
  toast(dias ? `Acesso suspenso por ${dias} dia(s).` : 'Acesso liberado.');
  $('#dlg').close(); render();
}
TELAS.pessoas = async el => {
  el.innerHTML = '<div class="vazio">Carregando…</div>';
  const { data, error } = await sb.rpc('poli_gestao');
  if (location.hash !== '#pessoas') return;
  if (error) { el.innerHTML = `<div class="aviso">${esc(error.message)}</div>`; return; }
  PESSOAS = data;
  el.innerHTML = topo('Gestão de acessos', 'Quem entra, o que vê e como usa') +
    `<div class="barra"><button class="b" onclick="convidar()">+ Dar acesso a uma pessoa</button></div>` +
    tabela(['Nome', 'E-mail', 'O que faz', 'Situação', 'Última entrada', 'Uso em 30 dias', 'Acessos'], data.map((p, i) => [
      `<button class="x nome" onclick="abrirPessoa(${i})">${esc(p.nome)}</button>`, esc(p.email), NOME_PERFIL[p.perfil], situacao(p),
      p.ultimo ? quando(p.ultimo) : '—',
      `<span class="uso30"><i style="width:${indice(p.dias30)}%"></i></span> ${p.dias30} d · ${indice(p.dias30)}%`, String(p.acessos)]));
};

// ---------- Minha conta (todo perfil): ver os próprios números, mudar o nome e a senha ----------
TELAS.conta = async el => {
  el.innerHTML = '<div class="vazio">Carregando…</div>';
  const { data: n, error } = await sb.rpc('poli_numeros', { p_user: EU.user_id });
  if (location.hash !== '#conta') return;
  if (error) { el.innerHTML = `<div class="aviso">${esc(error.message)}</div>`; return; }
  el.innerHTML = topo('Minha conta', esc(EU.nome)) + `
    <div class="duas">
      <form class="cartao" id="fNome"><h2>Como quer ser chamado</h2>
        <label class="c">Nome no sistema<input name="nome" value="${esc(EU.nome)}" maxlength="40" required></label>
        <p class="nota">E-mail: ${esc(EU.email)} · ${NOME_PERFIL[EU.perfil]}. O e-mail e o perfil só o gestor muda.</p>
        <button class="b">Salvar nome</button></form>
      <form class="cartao" id="fSenha"><h2>Trocar a senha</h2>
        <label class="c">Nova senha (8 caracteres ou mais)<input name="s1" type="password" minlength="8" required autocomplete="new-password"></label>
        <label class="c">Repita a nova senha<input name="s2" type="password" minlength="8" required autocomplete="new-password"></label>
        <button class="b">Trocar a senha</button></form>
    </div>
    <h2>Os meus números</h2>${blocoNumeros(n)}`;
  $('#fNome').onsubmit = async ev => {
    ev.preventDefault();
    const { error } = await sb.rpc('poli_meu_nome', { p_nome: ev.target.nome.value });
    if (error) return toast(error.message);
    EU.nome = ev.target.nome.value.trim().replace(/\s+/g, ' '); toast('Nome salvo.'); render();
  };
  $('#fSenha').onsubmit = async ev => {
    ev.preventDefault();
    const f = ev.target;
    if (f.s1.value !== f.s2.value) return toast('As duas senhas não são iguais.');
    const { error } = await sb.auth.updateUser({ password: f.s1.value });
    if (error) return toast(/same|different/i.test(error.message) ? 'Escolha uma senha diferente da atual.' : 'Não consegui trocar a senha: ' + error.message);
    f.reset(); toast('Senha trocada.');
  };
};
