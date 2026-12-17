// "Chegou menos material": com o que tem hoje e o que está para chegar, decide o que roda e o que espera.
// Ordem de prioridade: o que já está rodando, título já descontado com a Gold, depois a data programada.
function planoMaterial(saldoKg, cargas) {
  const ondas = [{ inicio: hoje(), resta: saldoKg, n: 0 }, ...cargas.filter(c => c.data && c.kg > 0).sort((a, b) => a.data.localeCompare(b.data)).map(c => ({ inicio: c.data, resta: c.kg, n: 0 }))];
  const prio = i => i.status === 'processo' ? 0 : tituloDescontado(i) ? 1 : 2;
  const itens = DB.itens.filter(i => aberta(i) && i.data && !agendada(i)).sort((a, b) => prio(a) - prio(b) || a.data.localeCompare(b.data) || porPos(a, b));
  const linhas = [], cum = {};
  for (const i of itens) {
    const k = i.status === 'processo' ? Math.max(0, (kgProg(i) || 0) - (i.kgFeito || 0)) : (kgProg(i) || 0);
    const onda = ondas.findIndex(o => o.resta >= k);
    if (onda < 0) { linhas.push({ i, onda: -1, nova: '', k }); continue; }
    ondas[onda].resta -= k;
    const cap = capacidade(i.maquina)?.kg || 2000, c = cum[i.maquina + onda] || 0;
    cum[i.maquina + onda] = c + k;
    if (i.status === 'processo') { linhas.push({ i, onda, nova: i.data, k }); continue; }
    const ini = diaUtil(i.maquina, ondas[onda].inicio) ? ondas[onda].inicio : somaUteis(i.maquina, ondas[onda].inicio, 1);
    const n = Math.floor(c / cap);
    linhas.push({ i, onda, nova: n ? somaUteis(i.maquina, ini, n) : ini, k });
  }
  return { linhas, ondas };
}

function chegouMenosMaterial() {
  const d = $('#dlg'), r = materiaPrima(), mp = DB.config.material || {};
  const cs = [...(mp.chegadas || []).filter(x => x.data >= hoje()), {}, {}].slice(0, 2);
  d.innerHTML = `<div class="folha"><h1>Chegou menos material</h1>
    <p class="nota">Informe o que tem hoje e o que já está para chegar. A Torre decide o que roda e o que espera, nesta ordem: o que está rodando, título descontado com a Gold, depois a data programada.</p>
    <div class="form">
      <label class="c">Material que tem hoje (toneladas)<input id="cmT" type="number" step="0.1" min="0" value="${r ? Math.round(r.saldo / 100) / 10 : ''}"></label>
      <label class="c">Próxima carga: dia<input id="cmD0" type="date" value="${esc(cs[0].data || '')}"></label>
      <label class="c">Próxima carga: toneladas<input id="cmK0" type="number" step="0.1" min="0" value="${cs[0].kg ? cs[0].kg / 1000 : ''}"></label>
      <label class="c">Carga seguinte: dia<input id="cmD1" type="date" value="${esc(cs[1].data || '')}"></label>
      <label class="c">Carga seguinte: toneladas<input id="cmK1" type="number" step="0.1" min="0" value="${cs[1].kg ? cs[1].kg / 1000 : ''}"></label>
    </div>
    <div id="cmPrev"></div>
    <div class="rod"><button class="s" data-fechar>Cancelar</button><button class="b" id="cmOk" disabled>Aplicar e replanejar</button></div></div>`;
  let plano = null, cargas = [];
  const ler = () => {
    const t = $('#cmT').value;
    cargas = [0, 1].map(n => ({ data: $('#cmD' + n).value, kg: +$('#cmK' + n).value * 1000 })).filter(c => c.data && c.kg > 0);
    return t === '' ? null : +t * 1000;
  };
  const ver = () => {
    const saldo = ler(), prev = $('#cmPrev');
    plano = null; $('#cmOk').disabled = true;
    if (saldo == null) { prev.innerHTML = ''; return; }
    if (!capacidade('75') && !capacidade('120')) { prev.innerHTML = '<div class="aviso">A Torre ainda não conhece o ritmo das máquinas.</div>'; return; }
    plano = planoMaterial(saldo, cargas);
    const agora = plano.linhas.filter(l => l.onda === 0), depois = plano.linhas.filter(l => l.onda > 0), sem = plano.linhas.filter(l => l.onda < 0);
    const muda = plano.linhas.filter(l => l.onda !== 0 && l.i.status !== 'processo' && l.nova !== l.i.data);
    const clientes = new Map();
    for (const l of muda) if (l.i.cliente) { const c = clientes.get(l.i.cliente) || { n: 0, de: l.i.data, ate: l.nova }; c.n++; if (l.i.data < c.de) c.de = l.i.data; if (!l.nova || l.nova > c.ate) c.ate = l.nova; clientes.set(l.i.cliente, c); }
    const ate = agora.reduce((a, l) => l.nova > a ? l.nova : a, '');
    const frase = x => x ? dBR(x).slice(0, 5) : 'sem data';
    prev.innerHTML = `<div class="aviso ${depois.length || sem.length ? '' : 'ok'}">${agora.length ? `Roda ${t1(soma(agora, l => l.k))} em ${agora.length} ${agora.length === 1 ? 'ordem' : 'ordens'}${ate ? ' até ' + dCurto(ate) : ''}. ` : 'Nenhuma ordem roda com esse material. '}${depois.length ? `${depois.length} ${depois.length === 1 ? 'ordem espera' : 'ordens esperam'} a próxima carga (${t1(soma(depois, l => l.k))}). ` : ''}${sem.length ? `<b>${sem.length} ${sem.length === 1 ? 'ordem fica' : 'ordens ficam'} sem material previsto (${t1(soma(sem, l => l.k))})</b> e vão para "sem data". ` : ''}${!depois.length && !sem.length ? 'O material dá para a fila inteira.' : ''} <small>Pedidos que o cliente agendou ficam como estão.</small></div>
      ${clientes.size ? `<p class="nota"><b>Clientes para avisar (${clientes.size}):</b> ${[...clientes].slice(0, 14).map(([c, v]) => `${esc(c)} (${frase(v.de)} → ${frase(v.ate)})`).join(', ')}${clientes.size > 14 ? ` e mais ${clientes.size - 14}` : ''}</p><div class="barra"><button class="s" id="cmCopia" type="button">Copiar a lista para avisar</button></div>` : ''}`;
    $('#cmCopia')?.addEventListener('click', () => navigator.clipboard.writeText([...clientes].map(([c, v]) => `${c}: ${v.n} ${v.n === 1 ? 'ordem' : 'ordens'}, de ${frase(v.de)} para ${frase(v.ate)}`).join('\n')).then(() => toast('Lista copiada.'), () => toast('Não consegui copiar.')));
    $('#cmOk').disabled = false;
  };
  d.querySelectorAll('input').forEach(x => x.oninput = ver);
  d.querySelector('[data-fechar]').onclick = () => d.close();
  $('#cmOk').onclick = () => {
    const saldo = ler(); if (!plano) return;
    const antes = JSON.stringify(DB.config.material ?? null), l = plano.linhas.filter(x => x.i.status !== 'processo' && x.nova !== x.i.data);
    const por = new Map(plano.linhas.map(x => [x.i.id, x]));
    let pos = 1024;
    d.close();
    DB.config.material = { kg: saldo, em: hoje(), chegadas: cargas };
    comDesfazer(l.map(x => x.i), l.length ? `${l.length} ${l.length === 1 ? 'ordem replanejada' : 'ordens replanejadas'}.` : 'Material informado.',
      i => { const x = por.get(i.id); i.data = x.nova; if (x.nova) i.pos = pos++ * 1024; },
      () => { DB.config.material = JSON.parse(antes); });
  };
  ver(); d.showModal();
}
