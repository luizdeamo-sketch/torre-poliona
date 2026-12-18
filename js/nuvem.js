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
async function atualizarDaNuvem() {
  if (!EU || document.hidden || Fila.arrastando || $('#dlg').open || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  fila = fila.then(async () => {
    await carregar();
    if (!$('#dlg').open && !Fila.arrastando && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) render();
  }).catch(() => { });
}
setInterval(atualizarDaNuvem, 12e3);
document.addEventListener('visibilitychange', atualizarDaNuvem);

function telaLogin(primeiro = false, aviso = '') {
  document.body.classList.add('fora');
  $('#tela').innerHTML = `<form class="login" id="fLogin">
    <div class="marca"><b>p<i class="ilhos"></i>liona</b><span>Torre de Controle - Poliona</span></div>
    <h1>${primeiro ? 'Primeiro acesso ou senha nova' : 'Entrar'}</h1>
    ${aviso ? `<div class="aviso">${esc(aviso)}</div>` : ''}
    <label class="c">E-mail<input name="email" type="email" required autocomplete="username"></label>
    ${primeiro ? '<label class="c">Código de acesso que o gestor te passou<input name="codigo" required autocomplete="off"></label>' : ''}
    <label class="c">${primeiro ? 'Crie a sua senha (8 caracteres ou mais)' : 'Senha'}<input name="senha" type="password" required ${primeiro ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}></label>
    <button class="b">${primeiro ? 'Criar senha e entrar' : 'Entrar'}</button>
    <button type="button" class="x" id="troca">${primeiro ? 'Já tenho senha' : 'É o meu primeiro acesso ou esqueci a senha'}</button>
  </form>`;
  $('#troca').onclick = () => telaLogin(!primeiro);
  $('#fLogin').onsubmit = async ev => {
    ev.preventDefault();
    const f = ev.target, email = f.email.value.trim().toLowerCase(), senha = f.senha.value;
    f.querySelector('.b').disabled = true;
    try {
      if (primeiro) {
        const r = await fetch(SB_URL + '/functions/v1/poli-primeiro-acesso', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify({ email, senha, codigo: f.codigo.value }) });
        const j = await r.json();
        if (!r.ok) return telaLogin(true, j.erro || 'Não consegui criar o acesso.');
      }
      const { error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error) return telaLogin(false, 'E-mail ou senha não conferem.');
      entrar();
    } catch (e) { telaLogin(primeiro, 'Sem conexão. Tente de novo.'); }
  };
}
async function entrar() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return telaLogin();
  const { data, error } = await sb.from('poli_membros').select('nome,perfil,user_id').eq('user_id', session.user.id).eq('ativo', true).maybeSingle();
  if (error) return telaLogin(false, 'Não consegui conectar. Tente de novo.');
  if (!data) { await sb.auth.signOut({ scope: 'local' }); return telaLogin(false, 'Este login não tem acesso à Torre da Poliona. Peça o acesso ao gestor.'); }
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
  const msg = `Oi ${nome}! Seu acesso à Torre de Controle - Poliona:\n${location.origin + location.pathname}\nClique em "É o meu primeiro acesso", use o e-mail ${email}, o código ${data} e crie a sua senha. O código vale 7 dias.`;
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog"><h1>Mande esta mensagem para ${esc(nome)}</h1><textarea rows="7" style="width:100%" readonly>${esc(msg)}</textarea><p class="nota">O código aparece só agora. Se perder, gere outro na lista de pessoas.</p><div class="rod"><button class="b">Fechar</button></div></form>`;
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
TELAS.pessoas = async el => {
  el.innerHTML = '<div class="vazio">Carregando…</div>';
  const { data, error } = await sb.from('poli_membros').select('id,email,nome,perfil,ativo,user_id').order('criado_em');
  if (location.hash !== '#pessoas') return;
  if (error) { el.innerHTML = `<div class="aviso">${esc(error.message)}</div>`; return; }
  PESSOAS = data;
  el.innerHTML = `<div class="barra"><button class="b" onclick="convidar()">+ Dar acesso a uma pessoa</button></div>` +
    tabela(['Nome', 'E-mail', 'O que faz', 'Situação', ''], data.map((p, i) => {
      const eu = p.user_id === EU.user_id;
      return [esc(p.nome), esc(p.email),
        eu ? NOME_PERFIL[p.perfil] : `<select onchange="mudarAcesso(${i},${p.ativo},this.value)">${Object.entries(NOME_PERFIL).map(([k, t]) => `<option value="${k}" ${k === p.perfil ? 'selected' : ''}>${t}</option>`).join('')}</select>`,
        !p.ativo ? '<span class="tag er">sem acesso</span>' : p.user_id ? '<span class="tag ok">ativo</span>' : '<span class="tag al">falta criar a senha</span>',
        eu ? 'você' : `<button class="x" onclick="gerarCodigo(PESSOAS[${i}].email,PESSOAS[${i}].nome,PESSOAS[${i}].perfil)">gerar código novo</button><button class="x" onclick="mudarAcesso(${i},${!p.ativo})">${p.ativo ? 'tirar acesso' : 'devolver acesso'}</button>`];
    }));
};
