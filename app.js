'use strict';
/* Cofre 2027 — controle financeiro pessoal, 100% no aparelho.
   Dados: localStorage (chave "cofre2027:dados"). Nada é enviado para servidor.
   Configuração pessoal entra por link (#config=...) ou por backup, nunca pelo código. */
(() => {
/* ================= utilitários ================= */
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const TODAY = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseD = s => { const [y, m, d] = String(s || '').split('-').map(Number); return new Date(y || 1970, (m || 1) - 1, d || 1); };
const ym = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const first = d => new Date(d.getFullYear(), d.getMonth(), 1);
const addM = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const ANO = 2027, JAN = new Date(ANO, 0, 1);
const f0 = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL', maximumFractionDigits: 0});
const f2 = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL'});
const R = v => f0.format(Math.round(v || 0));
const R2 = v => f2.format(v || 0);
const Rk = v => Math.abs(v) >= 10000 ? `R$ ${(v / 1000).toLocaleString('pt-BR', {maximumFractionDigits: 1})} mil` : R(v);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = s => {
  let t = String(s || '').trim().replace(/[^\d,.\-]/g, '');
  if (!t) return NaN;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return Number(t);
};
const lista = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : a.join('');
const mesAno = s => { const d = parseD(s); return `${MES3[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`; };
const shortDate = s => parseD(s).toLocaleDateString('pt-BR', {day: '2-digit', month: 'short'}).replace('.', '');
const dias = (a, b) => Math.round((a - b) / 864e5);

/* ================= modelo (genérico: os dados pessoais entram pela configuração) ================= */
const DEF = {
  versao: 1, nome: '',
  metaMensal: 0, metaAno: 0, mesesReserva: 6,
  nomes: {r1: 'Salário', r2: 'Renda PJ', contrato: '', ajuda: '', parceira: '', banco: 'banco', empresa: 'impostos e contador', empresaFixo: 'Fixo da empresa, todo mês', caixinhaReserva: '', caixinhaMeta: ''},
  grupos: {casa: 'Casa', saude: 'Saúde', pessoal: 'Pessoal', carro: 'Carro'},
  itens: [
    {id: 'aluguel', nome: 'Aluguel', curto: 'Aluguel', grupo: 'casa', valor: 0, fixa: true},
    {id: 'internet', nome: 'Internet', curto: 'Internet', grupo: 'casa', valor: 0, fixa: true},
    {id: 'mercado', nome: 'Mercado', curto: 'Mercado', grupo: 'casa', valor: 0},
    {id: 'farmacia', nome: 'Farmácia', curto: 'Farmácia', grupo: 'saude', valor: 0},
    {id: 'celular', nome: 'Celular', curto: 'Celular', grupo: 'pessoal', valor: 0, fixa: true},
    {id: 'livre', nome: 'Livre', curto: 'Livre', grupo: 'pessoal', valor: 0},
    {id: 'carro', nome: 'Manutenção do carro', curto: 'Carro', grupo: 'carro', valor: 0},
    {id: 'gasolina', nome: 'Gasolina', curto: 'Gasolina', grupo: 'carro', valor: 0}
  ],
  potes: [
    {id: 'reserva', nome: 'Reserva', onde: 'Aberta, saque na hora'},
    {id: 'trancado', nome: 'Trancado', onde: 'Aplicação com vencimento'},
    {id: 'saude', nome: 'Saúde', onde: 'Aberta'},
    {id: 'carro', nome: 'Carro', onde: 'Aberta'},
    {id: 'dividas', nome: 'Dívidas', onde: 'Aberta'}
  ],
  fontes: [{id: 'r1', nome: 'Salário'}, {id: 'r2', nome: 'Renda PJ'}, {id: 'corridas', nome: 'Corridas'}, {id: 'reembolso', nome: 'Reembolso'}, {id: 'ajuda', nome: 'Ajuda'}, {id: 'extra', nome: 'Extra'}],
  motivos: ['Saúde', 'Perdi renda', 'Conserto inadiável'],
  entradas: [],
  ajuda: {valor: 0},
  empresa: {fixo: 0, inss: 0, das: 0},
  renda: {r1: 0, r1Mes1: 0, r2Hora: 0, r2HorasDia: 0, r2Mes1: 0, r2Fixo: 0, dias: [20, 18, 22, 21, 20, 21, 22, 22, 21, 20, 20, 23], ultimoMes: 12, fim: ''},
  ini: {reserva: 0, trancado: 0, saude: 0, carro: 0, dividas: 0},
  trancados: [],
  metas: {saude: 0, dividas: 0, caixinha: 0, casa: 0, carro: 0},
  mes1: {aportePote: 'saude', aporteValor: 0, itemZerado: ''},
  notas: {caixinhas: ''},
  pendencias: [], feitos: {}, checks: {}
};
const SAVE = ['reserva', 'trancado'];
const VERSAO = '1.2.0';
const NOVIDADES = [
  'Movimento: o anel se desenha, os valores contam até o número certo, a curva do ano se traça e o ponto de hoje pulsa.',
  'Brilho no painel, meta do mês que acende quando é batida e vibração ao salvar.',
  'Configuração guiada: qualquer pessoa monta o Cofre em 2 minutos, sem link.',
  'Contas do mês editáveis: adicione, renomeie ou remova sem perder os lançamentos.',
  '"Pode gastar hoje": quanto do dia a dia ainda cabe por dia até o fim do mês.',
  'Modo discreto: o olho no topo esconde todos os valores.',
  'Backup com senha (AES-256): o arquivo no Drive ou no WhatsApp fica ilegível sem ela.',
  'Renda extra por mês (PJ, freela) para quem não ganha por hora.'
];
const KEY = 'cofre2027:dados';

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const merge = (a, b) => { const o = {...a}; for (const k in (b || {})) { const v = b[k]; o[k] = isObj(v) && isObj(a && a[k]) ? merge(a[k], v) : v; } return o; };
let cfg = merge(DEF, {});
let entries = [];
let meta = {};

const N = () => cfg.nomes;
const potes = () => cfg.potes;
const potNome = id => (cfg.potes.find(p => p.id === id) || {nome: id}).nome;
const fonteNome = id => (cfg.fontes.find(f => f.id === id) || {nome: 'Outra'}).nome;
const contrato = () => N().contrato || N().r2;
const P = s => cfg.nome ? `${cfg.nome}, ${s}` : cap(s);
const GRUPOS = () => ['casa', 'saude', 'pessoal', 'carro'].map(id => ({id, nome: cfg.grupos[id] || id})).concat([{id: 'empresa', nome: 'Empresa'}, {id: 'fora', nome: 'Fora do plano'}]);
const cats = () => cfg.itens.map(i => ({id: i.id, nome: i.nome, curto: i.curto || i.nome, grupo: i.grupo})).concat([{id: 'empresa', nome: `Empresa: ${N().empresa}`, curto: 'Empresa', grupo: 'empresa'}, {id: 'fora', nome: 'Fora do plano', curto: 'Fora do plano', grupo: 'fora'}]);
const grupoDe = id => (cats().find(c => c.id === id) || {grupo: 'fora'}).grupo;
const somaGrupo = g => cfg.itens.filter(i => i.grupo === g).reduce((s, i) => s + (+i.valor || 0), 0);
const custoEssencial = () => cfg.itens.reduce((s, i) => s + (+i.valor || 0), 0);
const metaReserva = () => custoEssencial() * cfg.mesesReserva;
const temR2 = () => cfg.renda.r2Hora > 0 || cfg.renda.r2Mes1 > 0 || cfg.renda.r2Fixo > 0;
const temRenda = () => cfg.renda.r1 > 0 || temR2();
const configurado = () => cfg.metaMensal > 0 || custoEssencial() > 0 || temRenda();
const mi27 = d => d.getFullYear() === ANO ? d.getMonth() : (d.getFullYear() > ANO ? 11 : 0);
const orcItem = (it, mi) => mi < 0 ? 0 : (mi === 0 && it.id === cfg.mes1.itemZerado ? 0 : (+it.valor || 0));

function plano(m) {
  const r = cfg.renda, e = cfg.empresa;
  const seg = m === 0 && r.r1Mes1 ? r.r1Mes1 : r.r1;
  const r2mes = i => r.r2Hora > 0 ? (r.dias[i] || 0) * r.r2HorasDia * r.r2Hora : (+r.r2Fixo || 0);
  const maz = m === 0 ? (r.r2Mes1 || (r.ultimoMes >= 1 ? +r.r2Fixo || 0 : 0)) : (m <= r.ultimoMes ? r2mes(m - 1) : 0);
  const emp = e.fixo + (maz > 0 ? maz * e.das + e.inss : 0);
  const aporte = m === 0 ? (+cfg.mes1.aporteValor || 0) : 0;
  const custo = cfg.itens.reduce((s, it) => s + orcItem(it, m), 0) + aporte + emp;
  return {seg, maz, emp, aporte, entra: seg + maz, custo, pode: seg + maz - custo};
}
const metaDoMes = d => (d < JAN || !temRenda()) ? cfg.metaMensal : Math.min(cfg.metaMensal, Math.round(plano(mi27(d)).pode));

function saldo(pot, ate) {
  let s = cfg.ini[pot] || 0;
  for (const x of entries) {
    if (x.pote !== pot || (ate && x.data > ate)) continue;
    if (x.tipo === 'guardei' || x.tipo === 'ajuste') s += x.valor;
    else if (x.tipo === 'tirei') s -= x.valor;
  }
  return s;
}
const totalGuardado = ate => saldo('reserva', ate) + saldo('trancado', ate);

function mes(d) {
  const r = {recebido: 0, fonte: {}, pago: {}, grupo: {}, pagoTotal: 0, guardado: 0, aportes: 0, tirado: 0, tiradoSave: 0, list: []};
  const k = ym(d);
  for (const x of entries) {
    if (String(x.data).slice(0, 7) !== k) continue;
    r.list.push(x);
    if (x.tipo === 'recebi') { r.recebido += x.valor; r.fonte[x.fonte] = (r.fonte[x.fonte] || 0) + x.valor; }
    else if (x.tipo === 'paguei') { r.pago[x.cat] = (r.pago[x.cat] || 0) + x.valor; const g = grupoDe(x.cat); r.grupo[g] = (r.grupo[g] || 0) + x.valor; r.pagoTotal += x.valor; }
    else if (x.tipo === 'guardei') { r.aportes += x.valor; if (SAVE.includes(x.pote)) r.guardado += x.valor; }
    else if (x.tipo === 'tirei') { r.tirado += x.valor; if (SAVE.includes(x.pote)) { r.guardado -= x.valor; r.tiradoSave += x.valor; } }
  }
  r.sobra = r.recebido - r.pagoTotal - r.aportes + r.tirado;
  return r;
}
function mesesDoAno() { const t = first(TODAY()), out = []; for (let d = JAN; d <= t && d.getFullYear() === ANO; d = addM(d, 1)) out.push(d); return out; }
function streak() {
  const t = first(TODAY()); if (t < JAN) return 0;
  let n = 0, d = t;
  if (mes(d).guardado >= metaDoMes(d) && mes(d).guardado > 0) n++;
  d = addM(d, -1);
  while (d >= JAN) { if (mes(d).guardado >= metaDoMes(d)) { n++; d = addM(d, -1); } else break; }
  return n;
}
function ritmo() {
  const t = first(TODAY()), v = [];
  for (let i = 1; i <= 3; i++) { const d = addM(t, -i); if (d >= JAN) v.push(mes(d).guardado); }
  return Math.max(cfg.metaMensal, v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
}
function baseMes() {
  const cur = first(TODAY());
  if (cur < JAN) return JAN;
  return mes(cur).guardado >= metaDoMes(cur) ? addM(cur, 1) : cur;
}
function projecao(v) {
  const r = 0.008; let bal = Math.max(0, totalGuardado());
  const base = baseMes(), out = []; let at = cfg.metaAno > 0 && bal >= cfg.metaAno ? 'ja' : null;
  for (let k = 0; k < 48; k++) {
    const d = addM(base, k), dep = temRenda() ? Math.min(v, plano(mi27(d)).pode) : v;
    bal = bal * (1 + r) + dep; out.push({d, bal});
    if (!at && cfg.metaAno > 0 && bal >= cfg.metaAno) at = d;
  }
  const em = (y, mo) => { const f = out.find(o => o.d.getFullYear() === y && o.d.getMonth() === mo); return f ? f.bal : Math.max(0, totalGuardado()); };
  return {at, ago: em(ANO, 7), dez: em(ANO, 11), em};
}
const quandoTxt = at => at === 'ja' ? 'já chegou' : at ? `${MESES[at.getMonth()]} de ${at.getFullYear()}` : 'não chega neste cenário';
function quando(falta, porMes) {
  if (falta <= 0) return 'já chegou';
  if (porMes <= 0) return 'sem previsão';
  const d = addM(baseMes(), Math.ceil(falta / porMes) - 1);
  return `${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}
const dataPara = (ref, dia) => { const t = TODAY(); return ym(ref) === ym(t) ? iso(t) : iso(new Date(ref.getFullYear(), ref.getMonth(), dia)); };
const cenarioTxt = () => !temR2() ? 'plano atual' : cfg.renda.ultimoMes >= 12 ? `${contrato()} o ano todo` : cfg.renda.ultimoMes === 0 ? `sem ${contrato()}` : `${contrato()} até ${MESES[cfg.renda.ultimoMes - 1]}`;

/* ================= movimento ================= */
const REDUZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ant = {};
const ease = k => 1 - Math.pow(1 - k, 3);
function contar(el, de, ate, fmt, ms) {
  if (!el) return;
  fmt = fmt || R; ms = ms || 1100;
  if (REDUZ || de === ate) { el.textContent = fmt(ate); return; }
  const t0 = performance.now(), id = (el._anim = (el._anim || 0) + 1);
  const f = now => { if (el._anim !== id) return; const k = Math.min(1, (now - t0) / ms); el.textContent = fmt(de + (ate - de) * ease(k)); if (k < 1) requestAnimationFrame(f); };
  el.textContent = fmt(de); requestAnimationFrame(f);
}
const vibrar = p => { try { if (!REDUZ && navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
function reanimar(el, cls, ms) { if (!el || REDUZ) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); clearTimeout(el['_t' + cls]); el['_t' + cls] = setTimeout(() => el.classList.remove(cls), ms || 1600); }

/* ================= início ================= */
function drawRing() {
  const tot = Math.max(0, totalGuardado()), tr = Math.max(0, saldo('trancado')), ab = Math.max(0, saldo('reserva'));
  const metaA = cfg.metaAno > 0 ? cfg.metaAno : 1, n = Math.max(1, Math.min(12, cfg.mesesReserva)), cx = 120, cy = 120, rad = 98, sw = 20, gap = 0.05;
  const segA = (Math.PI * 2 - gap * n) / n, st = -Math.PI / 2;
  const arc = (a0, a1) => { const x0 = cx + rad * Math.cos(a0), y0 = cy + rad * Math.sin(a0), x1 = cx + rad * Math.cos(a1), y1 = cy + rad * Math.sin(a1); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${rad} ${rad} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
  const tf = cfg.metaAno > 0 ? Math.min(n, tr / metaA * n) : 0, af = cfg.metaAno > 0 ? Math.min(n, (tr + ab) / metaA * n) : 0;
  let s = '';
  for (let i = 0; i < n; i++) {
    const a0 = st + i * (segA + gap);
    s += `<path d="${arc(a0, a0 + segA)}" fill="none" stroke="#2c2c2a" stroke-width="${sw}"/>`;
    const p = (u0, u1, col) => { const lo = Math.max(i, u0), hi = Math.min(i + 1, u1); if (hi > lo) s += `<path class="seg-fill" pathLength="1" style="animation-delay:${(lo * 0.16).toFixed(2)}s" d="${arc(a0 + segA * (lo - i), a0 + segA * (hi - i))}" fill="none" stroke="${col}" stroke-width="${sw}"/>`; };
    p(0, tf, '#9a9a94'); p(tf, af, '#ffe600');
  }
  const pct = cfg.metaAno > 0 ? Math.min(999, Math.round(tot / cfg.metaAno * 100)) : 0;
  s += `<text x="120" y="92" text-anchor="middle" font-size="13" fill="#a3a39d">Meta ${ANO}</text>`;
  s += `<text x="120" y="130" text-anchor="middle" font-size="${tot >= 100000 ? 28 : 34}" font-weight="800" fill="#ffffff" letter-spacing="-1" id="ringVal">${esc(R(tot))}</text>`;
  s += `<text x="120" y="154" text-anchor="middle" font-size="13" fill="#a3a39d">${cfg.metaAno > 0 ? 'de ' + esc(R(cfg.metaAno)) : 'defina a meta do ano'}</text>`;
  s += `<text x="120" y="180" text-anchor="middle" font-size="15" font-weight="700" fill="#ffe600">${pct}%</text>`;
  const chave = `${tr.toFixed(2)}|${ab.toFixed(2)}|${cfg.metaAno}|${n}`, mudou = chave !== ant.ring;
  if (!mudou && $('ring').firstChild) return;
  $('ring').classList.toggle('ring-on', !REDUZ);
  $('ring').innerHTML = s;
  if (mudou) { contar($('ringVal'), ant.tot ?? 0, tot, null, 1400); ant.ring = chave; ant.tot = tot; }
  $('ring').setAttribute('aria-label', `Guardado ${R(tot)} de ${R(cfg.metaAno)}, ${pct}%`);
}
function renderHero() {
  drawRing();
  const pj = projecao(ritmo());
  const tr = cfg.trancados.length ? 'libera ' + lista(cfg.trancados.map(t => mesAno(t.libera))) : 'aplicação com vencimento';
  $('hstats').innerHTML =
    `<div><span class="k">Reserva aberta<br>saque na hora</span><b class="num y">${esc(R(saldo('reserva')))}</b></div>` +
    `<div><span class="k">Trancado<br>${esc(tr)}</span><b class="num">${esc(R(saldo('trancado')))}</b></div>` +
    `<div><span class="k">Chega a ${esc(Rk(cfg.metaAno))}<br>guardando ${esc(R(ritmo()))}/mês</span><b>${esc(cfg.metaAno > 0 ? cap(quandoTxt(pj.at)) : '—')}</b></div>` +
    `<div><span class="k">Dezembro de ${ANO}<br>${esc(cenarioTxt())}</span><b class="num">${esc(R(pj.dez))}</b></div>` +
    `<div class="hnote">Cada pedaço do anel é cerca de 1 mês do seu custo de vida (${esc(R(custoEssencial()))}). Cinza é o trancado, amarelo é a reserva aberta.</div>`;
  drawCurve();
}
function curveData() {
  const t = TODAY(), real = [];
  for (let i = 0; i <= 12; i++) {
    const end = i === 0 ? new Date(ANO - 1, 11, 31) : new Date(ANO, i, 0);
    if (i > 0 && new Date(ANO, i - 1, 1) > t) { real.push(null); continue; }
    real.push(totalGuardado(iso(end)));
  }
  const v0 = real[0], meta1 = [v0], pot = [v0];
  for (let i = 1; i <= 12; i++) { const p = temRenda() ? plano(i - 1).pode : cfg.metaMensal; meta1.push(meta1[i - 1] + Math.min(cfg.metaMensal, p)); pot.push(pot[i - 1] + p); }
  return {labels: ['hoje'].concat(MES3), real, meta: meta1, pot};
}
let CV = null, curveW = 0;
function drawCurve(forcar) {
  const host = $('curve'); if (!host) return;
  const W = Math.max(280, Math.round(host.clientWidth || 320)), H = 210, pl = 8, pr = 8, pt = 16, pb = 26;
  curveW = W;
  const d = curveData();
  const all = [...d.meta, ...d.pot, ...d.real.filter(v => v != null), cfg.metaAno, 1];
  const maxY = Math.max(...all) * 1.08, minY = Math.min(0, ...all);
  const X = i => pl + i * (W - pl - pr) / 12, Y = v => pt + (1 - (v - minY) / (maxY - minY)) * (H - pt - pb);
  const line = arr => arr.map((v, i) => v == null ? '' : `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const base = Y(Math.max(minY, 0));
  let s = `<defs><linearGradient id="gPot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e2e2b"/><stop offset="1" stop-color="#161615"/></linearGradient><linearGradient id="gReal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8a400"/><stop offset="1" stop-color="#ffe600"/></linearGradient><filter id="brilhoReal" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  s += `<path class="c-pot" d="${line(d.pot)}L${X(12)} ${base}L${X(0)} ${base}Z" fill="url(#gPot)"/>`;
  s += `<path class="c-pot" d="${line(d.pot)}" fill="none" stroke="#4a4a46" stroke-width="1.5"/>`;
  if (cfg.metaAno > 0) { const yy = Y(cfg.metaAno); s += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke="#ffe600" stroke-opacity=".45" stroke-dasharray="2 4"/><text x="${W - pr}" y="${yy - 6}" text-anchor="end" font-size="11" fill="#ffe600">${esc(Rk(cfg.metaAno))}</text>`; }
  s += `<path class="c-meta" d="${line(d.meta)}" fill="none" stroke="#f4f4f0" stroke-width="1.6" stroke-dasharray="5 5"/>`;
  const pts = d.real.map((v, i) => v == null ? null : [X(i), Y(v)]).filter(Boolean);
  if (pts.length > 1) s += `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('')}" fill="none" stroke="url(#gReal)" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" class="c-real" pathLength="1" filter="url(#brilhoReal)"/>`;
  if (pts.length) { const p = pts[pts.length - 1]; s += `<circle class="pulso" cx="${p[0]}" cy="${p[1]}" r="9" fill="#ffe600" fill-opacity=".35"/><circle class="pulso p2" cx="${p[0]}" cy="${p[1]}" r="9" fill="#ffe600" fill-opacity=".25"/><circle class="c-ponto" cx="${p[0]}" cy="${p[1]}" r="5" fill="#ffe600"/>`; }
  const narrow = W < 460;
  d.labels.forEach((l, i) => { if (narrow && i % 2) return; s += `<text x="${X(i)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === 12 ? 'end' : 'middle'}" font-size="11" fill="#8a8a85">${l}</text>`; });
  s += `<line id="hl" x1="0" x2="0" y1="${pt}" y2="${H - pb}" stroke="#f4f4f0" stroke-opacity=".5" visibility="hidden"/>`;
  const chave = JSON.stringify([d.real, d.meta, d.pot, W, cfg.metaAno]), mudou = forcar || chave !== ant.curva;
  if (!mudou && host.firstChild) return;
  const soLargura = !forcar && ant.curva && JSON.stringify([d.real, d.meta, d.pot]) === JSON.stringify(JSON.parse(ant.curva).slice(0, 3));
  ant.curva = chave;
  host.classList.toggle('curva-on', !REDUZ && !soLargura);
  host.innerHTML = `<svg id="curveSvg" viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Curva do dinheiro guardado em ${ANO}">${s}</svg>`;
  CV = {d, X, W};
}
function curveTip(e) {
  if (!CV) return;
  const svg = $('curveSvg'); if (!svg) return;
  const rc = svg.getBoundingClientRect(), px = (e.clientX - rc.left) * CV.W / rc.width;
  let i = 0, best = 1e9; for (let k = 0; k <= 12; k++) { const dd = Math.abs(CV.X(k) - px); if (dd < best) { best = dd; i = k; } }
  const hl = $('hl'); hl.setAttribute('x1', CV.X(i)); hl.setAttribute('x2', CV.X(i)); hl.setAttribute('visibility', 'visible');
  const tip = $('tip');
  tip.innerHTML = `<b>${esc(i === 0 ? `Início de ${ANO}` : `Fim de ${MESES[i - 1]}`)}</b><br>Meta: ${esc(R(CV.d.meta[i]))}<br>Possível: ${esc(R(CV.d.pot[i]))}` + (CV.d.real[i] != null ? `<br><b>Real: ${esc(R(CV.d.real[i]))}</b>` : '');
  tip.style.display = 'block';
  const wrap = tip.parentElement.getBoundingClientRect(), hx = rc.left - wrap.left + CV.X(i) * rc.width / CV.W, tw = tip.offsetWidth;
  tip.style.left = Math.max(0, Math.min(wrap.width - tw, hx - tw / 2)) + 'px';
  tip.style.top = (rc.top - wrap.top - 8) + 'px';
}
function hideTip() { $('tip').style.display = 'none'; const hl = $('hl'); if (hl) hl.setAttribute('visibility', 'hidden'); }
$('curve').addEventListener('pointermove', curveTip);
$('curve').addEventListener('pointerdown', curveTip);
$('curve').addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hideTip(); });
document.addEventListener('pointerdown', e => { if (!$('curve').contains(e.target)) hideTip(); });

function alertas() {
  const t = TODAY(), cur = first(t), out = [], day = t.getDate();
  const ref = cur < JAN ? JAN : cur, m = mes(ref), mi = mi27(ref), p = plano(mi), k = ym(ref), metaM = metaDoMes(ref), nm = MESES[ref.getMonth()];
  const has = (tipo, f) => mes(cur).list.some(x => x.tipo === tipo && x.fonte === f);
  if (!configurado()) return [['info', 'Abra o link de configuração para o Cofre fazer as contas com os seus números.']];
  if (cur < JAN) {
    const n = dias(JAN, t), ap = +cfg.mes1.aporteValor || 0;
    out.push(['info', p.maz > 0 ? P(`faltam ${n} dias para janeiro. No dia 10 entram ${R(p.maz)} de ${N().r2}: ${R(cfg.metaMensal)} vão para a reserva${ap > 0 ? ` e ${R(ap)} para o ${potNome(cfg.mes1.aportePote)}` : ''} no mesmo dia.`) : P(`faltam ${n} dias para janeiro. A meta de ${R(cfg.metaMensal)} começa no primeiro pagamento.`)]);
  }
  if (cur >= JAN) {
    if (cfg.renda.r1 > 0 && day <= 5 && !has('recebi', 'r1')) out.push(['info', `O salário (${N().r1}) caiu? Registre e pague as contas fixas antes de qualquer outro gasto.`]);
    if (day >= 10 && p.maz > 0 && !has('recebi', 'r2')) out.push(['warn', `Dia de ${N().r2} (${R(p.maz)}). Quando cair, a meta sai primeiro.`]);
    if (metaM > 0 && day >= 12 && m.guardado < metaM) out.push(['bad', P(`você ainda não guardou a meta de ${nm}. Faltam ${R(metaM - m.guardado)}.`)]);
    if (metaM <= 0 && cfg.metaMensal > 0) out.push([m.guardado < metaM ? 'bad' : 'info', `Mês sem ${contrato()}: o plano fecha em ${R(metaM)}. Meta de ${nm}: tirar no máximo ${R(-metaM)} da reserva. Até agora: ${R(Math.max(0, -m.guardado))}.`]);
    if (metaM > 0 && m.guardado >= metaM) out.push(['ok', `Meta de ${nm} batida: ${R(m.guardado)} guardados.`]);
    if (cfg.ajuda.valor > 0 && N().ajuda && day >= 10 && !(cfg.checks[k] || {}).ajuda) out.push(['warn', `${N().ajuda} ainda não colocou os ${R(cfg.ajuda.valor)} do mercado de ${nm}.`]);
    for (const c of cats()) { const it = cfg.itens.find(i => i.id === c.id); const orc = c.id === 'empresa' ? p.emp : it ? orcItem(it, mi) : 0; const g = m.pago[c.id] || 0; if (c.id !== 'fora' && orc > 0 && g > orc + 1) out.push(['bad', `${c.curto} passou ${R(g - orc)} do orçamento de ${nm}.`]); }
    if (cfg.metas.saude > 0 && t >= new Date(ANO, 0, 11) && saldo('saude') < cfg.metas.saude * 0.5) out.push(['warn', `${potNome('saude')} em ${R(saldo('saude'))}. A meta é ${R(cfg.metas.saude)}.`]);
  }
  const mc = mes(cur), nc = MESES[cur.getMonth()];
  if (mc.tiradoSave > 0) out.push(['bad', `Saíram ${R(mc.tiradoSave)} da reserva e do trancado em ${nc}. Reponha no próximo dia 10.`]);
  if ((mc.pago.fora || 0) > 100) out.push(['warn', `${R(mc.pago.fora)} fora do plano em ${nc}. A regra: esperar 24 horas${N().parceira ? ` e falar com ${N().parceira}` : ''} antes.`]);
  const last = entries.filter(x => x.tipo !== 'ajuste').map(x => x.criadoEm || x.data).sort().pop();
  if (!entries.length) out.push(['info', 'Nenhum lançamento ainda. Toque em "+ Lançar" quando o dinheiro entrar, sair ou for guardado.']);
  else if (last) { const dd = Math.floor((Date.now() - new Date(last)) / 864e5); if (dd > 7) out.push(['warn', `Faz ${dd} dias sem lançar nada.`]); }
  const conf = entries.filter(x => x.tipo === 'ajuste').map(x => x.data).sort().pop();
  const desde = entries.map(x => x.criadoEm || x.data).sort()[0];
  if (desde && (Date.now() - new Date(desde)) / 864e5 > 7 && (!conf || dias(t, parseD(conf)) > 14)) out.push(['warn', `Confira os saldos com o ${N().banco}: botão "Conferir saldos", em Início.`]);
  const lb = meta.lastBackup ? new Date(meta.lastBackup) : null;
  if (entries.length >= 5 && (!lb || (Date.now() - lb) / 864e5 > 30)) out.push(['warn', lb ? `Faz ${Math.floor((Date.now() - lb) / 864e5)} dias sem backup. Em Mais, toque em "Salvar backup".` : 'Você ainda não fez backup. Os dados só existem neste celular: em Mais, toque em "Salvar backup".']);
  if (cfg.renda.fim && temR2() && cfg.renda.ultimoMes < 12) { const fim = parseD(cfg.renda.fim), df = dias(fim, t); if (df <= 60 && df >= -30) out.push(['warn', `O contrato ${contrato()} pode acabar em ${fim.toLocaleDateString('pt-BR')}. Já confirmou?`]); }
  for (const tr of cfg.trancados) { const dv = dias(parseD(tr.libera), t); if (dv >= 0 && dv <= 15) out.push(['warn', `Em ${dv} dias vencem ${R(tr.valor)} ${N().caixinhaMeta ? 'do ' + N().caixinhaMeta : 'do trancado'}. Aplique de novo no mesmo dia.`]); }
  const abertas = (cfg.pendencias || []).filter(x => !cfg.feitos[x.id] && x.prazo).sort((a, b) => a.prazo.localeCompare(b.prazo));
  const atras = abertas.filter(x => parseD(x.prazo) < t), logo = abertas.filter(x => { const dv = dias(parseD(x.prazo), t); return dv >= 0 && dv <= 10; });
  if (atras.length > 2) out.push(['bad', `${atras.length} pendências atrasadas, na aba Mais. A mais antiga: ${atras[0].texto}`]);
  else atras.forEach(x => out.push(['bad', `Atrasada desde ${shortDate(x.prazo)}: ${x.texto}`]));
  if (logo.length > 2) out.push(['warn', `${logo.length} pendências vencem nos próximos 10 dias. A primeira, até ${shortDate(logo[0].prazo)}: ${logo[0].texto}`]);
  else logo.forEach(x => out.push(['warn', `Até ${shortDate(x.prazo)}: ${x.texto}`]));
  const order = {bad: 0, warn: 1, info: 2, ok: 3};
  return out.sort((a, b) => order[a[0]] - order[b[0]]);
}

function passos() {
  const t = TODAY(), cur = first(t), ref = cur < JAN ? JAN : cur, mi = mi27(ref), p = plano(mi), m = mes(ref), k = ym(ref), metaM = metaDoMes(ref);
  const has = (tipo, key, v) => m.list.some(x => x.tipo === tipo && x[key] === v);
  const fixas = cfg.itens.filter(i => i.fixa && +i.valor > 0), fixasTot = fixas.reduce((s, i) => s + (+i.valor || 0), 0);
  const destino = metaReserva() > 0 && saldo('reserva') >= metaReserva() ? 'trancado' : 'reserva';
  const cx = destino === 'reserva' ? N().caixinhaReserva : N().caixinhaMeta;
  const L = [];
  if (cfg.renda.r1 > 0) L.push({q: 'Dia 1', t: `Registrar o salário (${N().r1})`, v: p.seg, done: has('recebi', 'fonte', 'r1'), act: {form: {tipo: 'recebi', fonte: 'r1', valor: p.seg, data: dataPara(ref, 1)}}});
  if (fixas.length) L.push({q: 'Dia 1', t: `Pagar as contas fixas: ${lista(fixas.map(i => i.curto))}`, v: fixasTot, done: fixas.every(i => (m.pago[i.id] || 0) >= (+i.valor || 0) - 1), act: {fixas: ref}});
  if (cfg.ajuda.valor > 0 && N().ajuda) L.push({q: 'Até dia 10', t: `${N().ajuda}: ${R(cfg.ajuda.valor)} do mercado`, v: cfg.ajuda.valor, done: !!(cfg.checks[k] || {}).ajuda, act: {check: 'ajuda', k}});
  if (p.maz > 0) L.push({q: 'Dia 10', t: `Registrar ${N().r2}`, v: p.maz, done: has('recebi', 'fonte', 'r2'), act: {form: {tipo: 'recebi', fonte: 'r2', valor: Math.round(p.maz * 100) / 100, data: dataPara(ref, 10)}}});
  if (p.emp > 0) L.push({q: 'Dia 10', t: p.maz > 0 ? `Separar a empresa: ${N().empresa}` : 'Pagar o fixo da empresa', v: p.emp, done: (m.pago.empresa || 0) >= p.emp - 1, act: {form: {tipo: 'paguei', cat: 'empresa', valor: Math.round(p.emp * 100) / 100, data: dataPara(ref, 10)}}});
  if (metaM > 0) L.push({q: 'Dia 10', t: `Guardar a meta na ${destino === 'reserva' ? 'reserva aberta' : 'aplicação trancada'}${cx ? ` (${cx})` : ''}`, v: metaM, done: m.guardado >= metaM, act: {form: {tipo: 'guardei', pote: destino, valor: Math.max(0, metaM - m.guardado) || metaM, data: dataPara(ref, 10)}}});
  else if (cfg.metaMensal > 0) L.push({q: 'O mês todo', t: `Sem ${contrato()}: tirar no máximo ${R(-metaM)} da reserva`, v: -metaM, done: m.guardado >= metaM, act: null});
  if (mi === 0 && ref.getFullYear() === ANO && cfg.mes1.aporteValor > 0) L.push({q: 'Dia 10', t: `Criar o ${potNome(cfg.mes1.aportePote)}`, v: cfg.mes1.aporteValor, done: saldo(cfg.mes1.aportePote) >= cfg.mes1.aporteValor, act: {form: {tipo: 'guardei', pote: cfg.mes1.aportePote, valor: cfg.mes1.aporteValor, data: dataPara(ref, 10)}}});
  return {ref, list: L};
}

function renderInicio() {
  $('setup').hidden = configurado();
  renderGasto(); aplicarPrivado();
  renderHero();
  const t = TODAY(), cur = first(t), ref = cur < JAN ? JAN : cur, m = mes(ref), metaM = metaDoMes(ref), nm = MESES[ref.getMonth()];
  $('hello').textContent = cur < JAN ? `Faltam ${dias(JAN, t)} dias para ${ANO}` : `${cap(nm)} de ${ANO}`;
  $('mmTitle').textContent = `Meta de ${nm}`;
  contar($('mmVal'), ant.mm ?? 0, m.guardado); ant.mm = m.guardado;
  $('metaMes').classList.toggle('batida', metaM > 0 && m.guardado >= metaM && !REDUZ);
  if (metaM > 0) {
    $('mmOf').textContent = `de ${R(metaM)}`;
    $('mmBar').style.width = Math.max(0, Math.min(100, m.guardado / metaM * 100)) + '%';
    $('mmMsg').textContent = m.guardado >= metaM ? 'Meta batida. O que sobrar também vai para a reserva.' : cur < JAN ? 'Começa no dia 10 de janeiro. Esse dinheiro sai antes de qualquer gasto.' : `Faltam ${R(metaM - m.guardado)}. No dia 10 esse dinheiro sai antes de qualquer gasto.`;
  } else if (cfg.metaMensal > 0) {
    $('mmOf').textContent = `limite: −${R(-metaM)}`;
    $('mmBar').style.width = (m.guardado >= metaM ? 100 : 0) + '%';
    $('mmMsg').textContent = `Mês sem ${contrato()}. A meta aqui é proteger a reserva: só sai o que faltar para o essencial.`;
  } else { $('mmOf').textContent = ''; $('mmBar').style.width = '0%'; $('mmMsg').textContent = 'Defina a meta mínima por mês em Mais, na parte de Ajustes.'; }
  const ms = []; for (let i = 0; i < 12; i++) { const d = new Date(ANO, i, 1), past = d < cur, now = ym(d) === ym(cur), g = mes(d).guardado, mt = metaDoMes(d); ms.push(`<i class="${(past || now) && g >= mt && (past || g > 0) ? 'on' : past ? 'no' : ''}" title="${MES3[i]}"></i>`); }
  $('mmStreak').innerHTML = ms.join('');
  $('mmStreak').setAttribute('aria-label', `${streak()} meses seguidos com a meta batida`);
  $('alerts').innerHTML = alertas().map(([kk, txt]) => `<li><span class="dot ${kk}"></span><span>${esc(txt)}</span></li>`).join('') || '<li><span class="dot ok"></span><span>Tudo em dia.</span></li>';
  const ps = passos();
  $('stepsTitle').textContent = `Roteiro de ${MESES[ps.ref.getMonth()]}`;
  $('steps').innerHTML = ps.list.length ? ps.list.map((x, i) => `<li><span class="chk ${x.done ? 'on' : ''}" aria-label="${x.done ? 'Feito' : 'Pendente'}">${x.done ? '✓' : ''}</span><span><span class="small mute">${esc(x.q)}</span><br><span style="${x.done ? 'opacity:.55' : ''}">${esc(x.t)} · <b class="num">${esc(R(x.v))}</b></span></span>${x.done || !x.act ? '<span></span>' : `<button class="btn sm" data-step="${i}">${x.act.check ? 'Confirmar' : 'Lançar'}</button>`}</li>`).join('') : '<li><span></span><span class="mute">O roteiro aparece depois da configuração.</span><span></span></li>';
  $('steps').querySelectorAll('[data-step]').forEach(b => b.onclick = () => { const a = ps.list[+b.dataset.step].act; if (a.form) openForm(a.form); else if (a.fixas) openFixas(a.fixas); else if (a.check) toggleCheck(a.k, a.check); });
  $('pots').innerHTML = potes().map(p => { const v = saldo(p.id); let sub = p.onde || ''; if (p.id === 'trancado' && cfg.trancados.length) sub = cfg.trancados.map(tr => `${R(tr.valor)} libera ${mesAno(tr.libera)}`).join(' · '); if (p.id === 'saude' && cfg.metas.saude > 0) sub = `Meta ${R(cfg.metas.saude)} · ${p.onde || 'aberta'}`; return `<div class="pot"><div class="small mute">${esc(p.nome)}</div><div class="v num">${esc(R(v))}</div><div class="small mute">${esc(sub)}</div></div>`; }).join('');
  const ult = entries.slice(0, 6);
  $('ultimos').innerHTML = ult.length ? ult.map(itemHTML).join('') : '<li><span class="mute">Nada lançado ainda.</span><span></span></li>';
  bindItems($('ultimos'));
}
function label(x) {
  if (x.tipo === 'recebi') return `Recebi · ${fonteNome(x.fonte)}`;
  if (x.tipo === 'paguei') return `Paguei · ${(cats().find(c => c.id === x.cat) || {curto: 'Outro'}).curto}`;
  if (x.tipo === 'guardei') return `Guardei · ${potNome(x.pote)}`;
  if (x.tipo === 'tirei') return `Tirei · ${potNome(x.pote)}`;
  return `Saldo conferido · ${potNome(x.pote)}`;
}
function itemHTML(x) {
  const cls = x.tipo === 'recebi' ? 'plus' : x.tipo === 'paguei' || x.tipo === 'tirei' ? 'minus' : '';
  const pre = x.tipo === 'recebi' ? '+' : x.tipo === 'paguei' || x.tipo === 'tirei' ? '−' : x.tipo === 'guardei' ? '→ ' : (x.valor >= 0 ? '+' : '−');
  const sub = [shortDate(x.data), x.motivo, x.nota].filter(Boolean).join(' · ');
  return `<li data-id="${esc(x.id)}"><span><span>${esc(label(x))}</span><br><span class="small mute">${esc(sub)}</span></span><span class="num ${cls}" style="font-weight:600">${esc(pre + R2(Math.abs(x.valor)))}</span></li>`;
}
function bindItems(ul) { ul.querySelectorAll('li[data-id]').forEach(li => li.onclick = () => { const x = entries.find(e => e.id === li.dataset.id); if (x && x.tipo !== 'ajuste') openForm(x, true); }); }

/* ================= mês ================= */
let filtro = 'todos';
const MIN_M = new Date(ANO - 1, 11, 1), MAX_M = new Date(ANO, 11, 1);
let sel = (() => { const m = first(TODAY()); return m < MIN_M ? MIN_M : m > MAX_M ? MAX_M : m; })();
function renderMes() {
  const d = sel, m = mes(d), mi = d >= JAN ? mi27(d) : -1, p = mi >= 0 ? plano(mi) : null;
  $('mLabel').textContent = `${MES3[d.getMonth()]} ${d.getFullYear()}`;
  $('mPrev').disabled = sel <= MIN_M; $('mNext').disabled = sel >= MAX_M;
  $('mesTitle').textContent = `${cap(MESES[d.getMonth()])} de ${d.getFullYear()}`;
  const orcTot = p ? cfg.itens.reduce((s, it) => s + orcItem(it, mi), 0) + p.emp : 0;
  const box = (t, v, sub, cls) => `<div><span class="small mute">${esc(t)}</span><b class="num ${cls || ''}">${esc(R(v))}</b><span class="small mute">${esc(sub)}</span></div>`;
  const metaM = metaDoMes(d);
  $('mesSum').innerHTML = box('Recebido', m.recebido, p ? `plano ${R(p.entra)}` : 'antes do plano') + box('Pago', m.pagoTotal, p ? `orçamento ${R(orcTot)}` : '', p && m.pagoTotal > orcTot + 1 ? 'minus' : '') + box('Guardado', m.guardado, metaM > 0 ? `meta ${R(metaM)}` : metaM < 0 ? `limite −${R(-metaM)}` : '', m.guardado >= metaM && m.guardado > 0 ? 'plus' : '') + box('Sobra na conta', m.sobra, 'recebido − pago − guardado');
  const corr = m.fonte.corridas || 0, gas = m.pago.gasolina || 0;
  $('corridas').hidden = !(corr || gas);
  if (corr || gas) $('corridas').innerHTML = `<div class="row between"><span>${esc(fonteNome('corridas'))} − gasolina</span><b class="num ${corr - gas >= 0 ? 'plus' : 'minus'}">${esc(R(corr - gas))}</b></div><p class="small mute" style="margin:6px 0 0">Entraram ${esc(R(corr))} das corridas e saíram ${esc(R(gas))} de gasolina. ${corr - gas > 0 ? 'A sobra pode ir direto para a reserva.' : 'As corridas não cobriram a gasolina este mês.'}</p>`;
  let html = '';
  for (const g of GRUPOS()) {
    let its;
    if (g.id === 'empresa') its = [{id: 'empresa', curto: cap(N().empresa), orc: p ? p.emp : 0}];
    else if (g.id === 'fora') its = [{id: 'fora', curto: 'Fora do plano', orc: 0}];
    else its = cfg.itens.filter(i => i.grupo === g.id).map(i => ({id: i.id, curto: i.nome, orc: orcItem(i, mi)}));
    const go = its.reduce((s, i) => s + i.orc, 0), gp = its.reduce((s, i) => s + (m.pago[i.id] || 0), 0);
    if (!go && !gp) continue;
    const over = go ? gp > go + 1 : gp > 0;
    html += `<div class="grp"><div class="row between"><b>${esc(g.nome)}</b><span class="num ${over ? 'minus' : ''}"><b>${esc(R(gp))}</b> <span class="mute">/ ${esc(go ? R(go) : 'sem orçamento')}</span></span></div><div class="track"><i class="${over ? 'over' : ''}" style="width:${go ? Math.min(100, gp / go * 100) : (gp ? 100 : 0)}%"></i></div>`;
    if (its.length > 1) html += its.map(i => { const v = m.pago[i.id] || 0; if (!i.orc && !v) return ''; const ov = i.orc ? v > i.orc + 1 : v > 0; return `<div class="it small"><div class="row between"><span>${esc(i.curto)}</span><span class="num ${ov ? 'minus' : 'mute'}">${esc(R(v))} / ${esc(i.orc ? R(i.orc) : '—')}</span></div><div class="track"><i class="${ov ? 'over' : ''}" style="width:${i.orc ? Math.min(100, v / i.orc * 100) : (v ? 100 : 0)}%"></i></div></div>`; }).join('');
    html += '</div>';
  }
  $('cats').innerHTML = html || '<p class="mute">Sem orçamento para este mês.</p>';
  const tipos = [['todos', 'Todos'], ['recebi', 'Recebi'], ['guardei', 'Guardei'], ['tirei', 'Tirei'], ['paguei', 'Paguei']];
  $('filtros').innerHTML = tipos.map(([kk, n]) => `<button class="chip" aria-pressed="${filtro === kk}" data-f="${kk}">${n}</button>`).join('');
  $('filtros').querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filtro = b.dataset.f; renderMes(); });
  const list = m.list.filter(x => filtro === 'todos' || x.tipo === filtro);
  $('mesList').innerHTML = list.length ? list.map(itemHTML).join('') : `<li><span class="mute">Nada lançado em ${MESES[d.getMonth()]}.</span><span></span></li>`;
  bindItems($('mesList'));
}

/* ================= metas ================= */
function marcos() {
  const tot = totalGuardado(), res = saldo('reserva'), ce = custoEssencial(), s = streak();
  const bat = mesesDoAno().filter(d => cfg.metaMensal > 0 && mes(d).guardado >= cfg.metaMensal).length;
  const any = entries.some(x => x.tipo === 'guardei' && x.data >= `${ANO}-01-01`);
  const pr = (a, b) => `${R(Math.max(0, a))} de ${R(b)}`;
  return [
    {t: `Primeiro depósito de ${ANO}`, ok: any, p: 'No primeiro pagamento do ano', on: true},
    {t: `Primeira meta de ${R(cfg.metaMensal)}`, ok: bat >= 1, p: `${bat} de 1`, on: cfg.metaMensal > 0},
    {t: `${potNome('saude')} completo`, ok: saldo('saude') >= cfg.metas.saude, p: pr(saldo('saude'), cfg.metas.saude), on: cfg.metas.saude > 0},
    {t: 'Reserva com 1 mês de custo de vida', ok: res >= ce, p: pr(res, ce), on: ce > 0},
    {t: '3 meses seguidos sem falhar', ok: s >= 3, p: `${s} de 3`, on: cfg.metaMensal > 0},
    {t: 'R$ 10 mil guardados', ok: tot >= 10000, p: pr(tot, 10000), on: true},
    {t: 'Reserva com 3 meses', ok: res >= ce * 3, p: pr(res, ce * 3), on: ce > 0},
    {t: `${potNome('dividas')} zeradas`, ok: saldo('dividas') >= cfg.metas.dividas, p: pr(saldo('dividas'), cfg.metas.dividas), on: cfg.metas.dividas > 0},
    {t: `${Rk(cfg.metaAno)} guardados`, ok: tot >= cfg.metaAno, p: pr(tot, cfg.metaAno), on: cfg.metaAno > 0},
    {t: '6 meses seguidos sem falhar', ok: s >= 6, p: `${s} de 6`, on: cfg.metaMensal > 0},
    {t: `Reserva completa: ${cfg.mesesReserva} meses`, ok: res >= metaReserva(), p: pr(res, metaReserva()), on: ce > 0},
    {t: `${Rk(cfg.metas.caixinha)} no trancado`, ok: saldo('trancado') >= cfg.metas.caixinha, p: pr(saldo('trancado'), cfg.metas.caixinha), on: cfg.metas.caixinha > 0}
  ].filter(b => b.on);
}
function renderMetas() {
  const v = +$('simRange').value; $('simVal').textContent = R(v);
  const pj = projecao(v), ult = cfg.renda.ultimoMes;
  $('simText').textContent = `Conta com o que você já tem (${R(totalGuardado())}), rendimento perto de 100% do CDI e o plano mês a mês${temR2() && ult < 12 ? `: nos meses sem ${contrato()}, a sobra do plano manda` : ''}.`;
  $('simOut').innerHTML = [[`Chega a ${Rk(cfg.metaAno)} em`, cfg.metaAno > 0 ? cap(quandoTxt(pj.at)) : '—'], [temR2() && ult >= 1 && ult < 12 ? `Em ${MESES[ult - 1]}, fim do contrato` : 'Em agosto', R(temR2() && ult >= 1 && ult < 12 ? pj.em(ANO, ult - 1) : pj.ago)], [`Em dezembro de ${ANO}`, R(pj.dez)]].map(([a, b]) => `<div><span class="small mute">${esc(a)}</span><b class="num">${esc(b)}</b></div>`).join('');
  const tr = Math.max(0, saldo('trancado')), pace = ritmo(), mr = metaReserva(), cheia = mr > 0 && saldo('reserva') >= mr, cheiaEm = quando(mr - saldo('reserva'), pace);
  const cxNome = N().caixinhaMeta || 'Caixinha da meta';
  const G = [
    {n: `Meta de ${ANO}: ${Rk(cfg.metaAno)}`, s: 'Reserva aberta mais o trancado', tem: totalGuardado(), alvo: cfg.metaAno, eta: `No seu ritmo: ${quandoTxt(projecao(pace).at)}`},
    {n: 'Reserva de emergência aberta', s: `${cfg.mesesReserva} meses do seu custo de vida, para sacar na hora`, tem: saldo('reserva'), alvo: mr, eta: `No seu ritmo: ${cheiaEm}`},
    {n: potNome('saude'), s: 'Caixinha aberta, só para saúde', tem: saldo('saude'), alvo: cfg.metas.saude, eta: cfg.mes1.aporteValor > 0 ? 'Planejado para 10 de janeiro' : 'Um pouco todo mês'},
    {n: potNome('dividas'), s: 'Nome limpo abre a porta do aluguel maior', tem: saldo('dividas'), alvo: cfg.metas.dividas, eta: cheia ? 'Agora é a vez dela' : `Depois que a reserva encher (${cheiaEm})`},
    {n: cxNome, s: 'A meta que você colocou no banco', tem: tr, alvo: cfg.metas.caixinha, eta: cheia ? `No seu ritmo: ${quando(cfg.metas.caixinha - tr, pace)}` : `Cresce depois que a reserva encher (${cheiaEm})`},
    {n: 'Casa nova: caução, mudança e móveis', s: 'O dinheiro trancado, até chegar lá', tem: Math.min(tr, cfg.metas.casa), alvo: cfg.metas.casa, eta: `Depois da ${cxNome.toLowerCase()}`},
    {n: 'Troca de carro (entrada)', s: 'Depois da casa nova', tem: Math.max(0, Math.min(cfg.metas.carro, tr - cfg.metas.casa)), alvo: cfg.metas.carro, eta: 'Depois da casa nova'}
  ].filter(g => g.alvo > 0);
  $('goals').innerHTML = '<h3>Suas metas, na ordem</h3>' + (G.length ? G.map((g, i) => { const pct = Math.min(100, Math.max(0, g.tem) / g.alvo * 100), done = pct >= 100; return `<div class="goal"><div class="row between" style="align-items:flex-start;gap:12px"><span><span class="tag">${i === 0 && cfg.metaAno > 0 ? 'Ano' : i || 1}</span> <b style="font-weight:700">${esc(g.n)}</b><br><span class="small mute">${esc(g.s)}</span></span><span class="num" style="text-align:right;white-space:nowrap"><b>${esc(R(g.tem))}</b><br><span class="small mute">de ${esc(R(g.alvo))}</span></span></div><div class="track"><i class="${done ? 'done' : ''}" style="width:${pct}%"></i></div><div class="small mute" style="margin-top:6px">${Math.round(pct)}% · ${esc(done ? 'Meta cumprida' : g.eta)}</div></div>`; }).join('') : '<p class="mute small">As metas aparecem depois da configuração.</p>');
  const B = marcos(), n = B.filter(b => b.ok).length;
  $('badgeCount').textContent = `${n} de ${B.length}`;
  $('badges').innerHTML = B.map((b, i) => `<div class="badge ${b.ok ? 'on' : ''}"><span class="mk">${b.ok ? '✓' : i + 1}</span><b>${esc(b.t)}</b><span class="small ${b.ok ? '' : 'mute'}" style="${b.ok ? 'color:#a3a39d' : ''}">${esc(b.ok ? 'Conquistado' : b.p)}</span></div>`).join('');
}

/* ================= plano ================= */
function renderPlano() {
  const sb = $('cfgContrato');
  $('contratoLabel').textContent = temR2() ? `Contrato ${contrato()}: até quando paga` : 'Último mês com a renda PJ';
  if (!sb.options.length) sb.innerHTML = ['Já acabou'].concat(MESES.map((m, i) => i === 11 ? 'O ano todo' : `Até ${m}`)).map((tx, i) => `<option value="${i}">${tx}</option>`).join('');
  sb.value = String(cfg.renda.ultimoMes);
  const t = TODAY(), PL = Array.from({length: 12}, (_, i) => plano(i));
  const max = Math.max(cfg.metaMensal, 1, ...PL.map(p => Math.abs(p.pode))) * 1.05;
  let tot = 0;
  $('plano').innerHTML = PL.map((p, i) => { tot += p.pode; const d = new Date(ANO, i, 1), g = d <= t ? mes(d).guardado : 0; return `<div class="prow"><span class="num" style="font-weight:700">${MES3[i]}</span><div class="pbar"><i class="${p.pode < 0 ? 'neg' : ''}" style="width:${Math.abs(p.pode) / max * 100}%"></i>${g > 0 ? `<u style="width:${Math.min(100, g / max * 100)}%"></u>` : ''}${cfg.metaMensal > 0 ? `<em style="left:${cfg.metaMensal / max * 100}%"></em>` : ''}</div><span class="num ${p.pode < 0 ? 'minus' : ''}" style="text-align:right;font-weight:600">${esc(R(p.pode))}</span></div>`; }).join('');
  const neg = PL.filter(p => p.pode < 0).length, acima = PL.filter(p => p.pode >= cfg.metaMensal).length;
  $('planoNote').textContent = !temRenda() ? 'Preencha a renda em Ajustes para ver o plano.' : `Somando ${ANO}, sobram ${R(tot)}. Em ${acima} ${acima === 1 ? 'mês' : 'meses'} dá para guardar a meta de ${R(cfg.metaMensal)}.` + (neg ? ` Em ${neg} ${neg === 1 ? 'mês' : 'meses'} sem ${contrato()} o plano fecha no vermelho, e a reserva cobre.` : '');
  const ce = custoEssencial(), fixoEmp = cfg.empresa.fixo, so1 = cfg.renda.r1 - ce - fixoEmp, res = Math.max(metaReserva(), 1), gasto = Math.max(1, ce + fixoEmp);
  $('scen').innerHTML = `<div><span class="small mute">Só com ${esc(N().r1)}</span><b class="num ${so1 < 0 ? 'minus' : 'plus'}">${esc(R(so1))}/mês</b><span class="small mute">${so1 < 0 ? `reserva cheia aguenta ${Math.floor(res / -so1)} meses` : 'ainda sobra'}</span></div><div><span class="small mute">Sem nenhuma renda</span><b class="num minus">${esc(R(-gasto))}/mês</b><span class="small mute">reserva cheia aguenta ${Math.floor(res / gasto)} meses</span></div>`;
  const hoje = saldo('reserva') / gasto;
  $('scenNote').textContent = `Com a reserva hoje (${R(saldo('reserva'))}), sem nenhuma renda você aguentaria ${hoje.toLocaleString('pt-BR', {maximumFractionDigits: 1})} ${hoje >= 2 ? 'meses' : 'mês'}. É por isso que a reserva aberta vem antes de tudo.`;
  let L = '';
  for (const g of GRUPOS().slice(0, 4)) { const its = cfg.itens.filter(i => i.grupo === g.id); if (!its.length) continue; L += `<li class="h"><span>${esc(g.nome)}</span><span class="num">${esc(R(somaGrupo(g.id)))}</span></li>` + its.map(i => `<li class="s small"><span>${esc(i.nome)}${i.nota ? `<br><span class="mute">${esc(i.nota)}</span>` : ''}</span><span class="num">${esc(+i.valor ? R(i.valor) : '—')}</span></li>`).join(''); }
  if (fixoEmp > 0 || cfg.empresa.das > 0) { const varE = Math.max(0, (PL[1] || PL[0]).emp - fixoEmp); L += `<li class="h"><span>Empresa</span><span class="num">${esc(R(fixoEmp))}+</span></li><li class="s small"><span>${esc(N().empresaFixo)}</span><span class="num">${esc(R(fixoEmp))}</span></li>` + (varE > 0 ? `<li class="s small"><span>Impostos (${esc((cfg.empresa.das * 100).toLocaleString('pt-BR'))}% da nota) e INSS, nos meses com ${esc(N().r2)}</span><span class="num">${esc(R(varE))}</span></li>` : ''); }
  $('custoLines').innerHTML = L || '<li class="s small mute"><span>Sem contas cadastradas.</span><span></span></li>';
  $('custoTot').textContent = `${R(ce)}/mês`;
  const E = [];
  if (cfg.renda.r1 > 0) E.push([`${N().r1} (dia 1)`, R(cfg.renda.r1), cfg.renda.r1Mes1 && cfg.renda.r1Mes1 !== cfg.renda.r1 ? `Janeiro: ${R(cfg.renda.r1Mes1)}` : 'Salário']);
  if (temR2()) E.push([`${N().r2} (dia 10)`, cfg.renda.r2Hora > 0 ? `≈ ${R((PL[1] || PL[0]).maz)}` : R(cfg.renda.r2Fixo), cfg.renda.r2Hora > 0 ? `Horas do mês anterior × ${cfg.renda.r2HorasDia}h × ${R2(cfg.renda.r2Hora)}${cfg.renda.r2Mes1 ? `. Janeiro: ${R2(cfg.renda.r2Mes1)}` : ''}` : 'Estimativa por mês']);
  for (const e of (cfg.entradas || [])) E.push([e.nome, e.valor ? R(e.valor) : 'variável', e.nota || '']);
  $('rendaLines').innerHTML = E.length ? E.map(([a, b, c]) => `<li class="s"><span>${esc(a)}<br><span class="small mute">${esc(c)}</span></span><span class="num" style="font-weight:600">${esc(b)}</span></li>`).join('') : '<li class="s small mute"><span>Sem renda cadastrada.</span><span></span></li>';
}

/* ================= mais ================= */
function renderMais() {
  const t = TODAY(), PD = (cfg.pendencias || []).slice().sort((a, b) => String(a.prazo).localeCompare(String(b.prazo)));
  const ab = PD.filter(x => !cfg.feitos[x.id]).length;
  $('todoCount').textContent = PD.length ? `${ab} em aberto` : '';
  $('todo').innerHTML = PD.length ? PD.map(x => { const done = !!cfg.feitos[x.id], late = !done && x.prazo && parseD(x.prazo) < t; return `<li><button class="chk ${done ? 'on' : ''}" data-todo="${esc(x.id)}" aria-pressed="${done}" aria-label="Marcar como feita: ${esc(x.texto)}">${done ? '✓' : ''}</button><span style="${done ? 'text-decoration:line-through;opacity:.5' : ''}">${esc(x.texto)}<br><span class="small ${late ? 'late' : 'mute'}">${x.prazo ? 'até ' + esc(parseD(x.prazo).toLocaleDateString('pt-BR')) : ''}${x.porque ? ' · ' + esc(x.porque) : ''}</span></span></li>`; }).join('') : '<li><span></span><span class="mute">Sem pendências.</span></li>';
  $('todo').querySelectorAll('[data-todo]').forEach(b => b.onclick = () => saveCfg({feitos: {...cfg.feitos, [b.dataset.todo]: !cfg.feitos[b.dataset.todo]}}));
  const regras = [
    'Pague-se primeiro: no dia do pagamento, a meta sai antes de qualquer gasto.',
    'Reserva aberta só para emergência de verdade: renda, saúde, conserto que não dá para adiar.',
    'Tirou de alguma caixinha? O motivo fica registrado e você repõe no próximo pagamento.',
    `Gasto fora do plano acima de R$ 100: espere 24 horas${N().parceira ? ` e converse com ${N().parceira}` : ''} antes.`,
    'Dinheiro trancado não se mexe. Venceu? Aplica de novo no mesmo dia.',
    `Toda semana, 2 minutos: conferir os saldos com o ${N().banco}.`,
    'Todo mês: salvar um backup do Cofre.'
  ];
  $('rules').innerHTML = regras.map(r => `<li>${esc(r)}</li>`).join('');
  $('ondeGuardar').innerHTML = potes().map(p => `<li><span>${esc(p.nome)}<br><span class="small mute">${esc(p.onde || '')}</span></span><span class="num">${esc(R(saldo(p.id)))}</span></li>`).join('');
  $('notaCx').hidden = !cfg.notas.caixinhas; $('notaCx').textContent = cfg.notas.caixinhas || '';
  $('cfTxt').textContent = `Abra o ${N().banco} e digite o saldo de cada caixinha. O app registra a diferença: rendimento ou algo que ficou sem lançar.`;
  const F = $('ajustes'), sig = cfg.itens.map(i => i.id).join('|') + (N().ajuda ? '+a' : '');
  if (F.dataset.sig !== sig) {
    const fld = (id, lb, tx) => `<div><label for="${id}">${esc(lb)}</label><input class="inp${tx ? '' : ' num'}" id="${id}" ${tx ? 'autocomplete="off"' : 'inputmode="decimal"'}></div>`;
    F.innerHTML = fld('a-nome', 'Seu nome', true) + fld('a-meta', 'Meta mínima por mês') + fld('a-ano', 'Meta do ano') + fld('a-meses', 'Meses de reserva') + fld('a-r1', 'Salário por mês') + fld('a-trn', 'Trancado no início') + (N().ajuda ? fld('a-aju', `${N().ajuda} no mercado`) : '') + cfg.itens.map(i => fld('i-' + i.id, i.nome)).join('') + '<div style="grid-column:1/-1"><button class="btn" type="submit" style="width:100%">Salvar ajustes</button></div>';
    F.dataset.sig = sig;
  }
  const vals = {'a-meta': cfg.metaMensal, 'a-ano': cfg.metaAno, 'a-meses': cfg.mesesReserva, 'a-r1': cfg.renda.r1, 'a-trn': cfg.ini.trancado, 'a-aju': cfg.ajuda.valor};
  cfg.itens.forEach(i => vals['i-' + i.id] = i.valor);
  for (const k in vals) { const el = $(k); if (el && document.activeElement !== el) el.value = String(vals[k] ?? 0).replace('.', ','); }
  if (document.activeElement !== $('a-nome')) $('a-nome').value = cfg.nome || '';
  $('versao').textContent = `Versão ${VERSAO}`;
  $('novidades').innerHTML = NOVIDADES.map(t => `<li>${esc(t)}</li>`).join('');
  $('lastBackup').textContent = meta.lastBackup ? `Último backup: ${new Date(meta.lastBackup).toLocaleDateString('pt-BR')}.` : 'Nenhum backup feito ainda.';
  renderInstall();
}


/* ================= pode gastar hoje ================= */
function gastoHoje() {
  const t = TODAY(), cur = first(t), mi = mi27(cur), m = mes(cur);
  const vars = cfg.itens.filter(i => !i.fixa && orcItem(i, mi) > 0);
  const orc = vars.reduce((s, i) => s + orcItem(i, mi), 0);
  const gasto = vars.reduce((s, i) => s + (m.pago[i.id] || 0), 0) + (m.pago.fora || 0);
  const ultimo = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate(), restam = ultimo - t.getDate() + 1;
  const sobra = orc - gasto;
  return {orc, gasto, sobra, restam, dia: Math.max(0, sobra) / restam, nomes: vars.map(i => i.curto || i.nome)};
}
function renderGasto() {
  const g = gastoHoje(), el = $('gastoHoje');
  el.hidden = !(g.orc > 0);
  if (!g.orc) return;
  const dia0 = ant.dia ?? 0; ant.dia = g.dia;
  el.innerHTML = `<div class="row between"><span class="small mute">Pode gastar hoje</span><span class="small mute">${g.restam} ${g.restam === 1 ? 'dia' : 'dias'} até o fim do mês</span></div><b class="num ${g.sobra < 0 ? 'minus' : ''}" id="gastoVal">${esc(R(g.dia))}</b><div class="track"><i class="${g.sobra < 0 ? 'over' : ''}" style="width:${Math.min(100, g.gasto / g.orc * 100)}%"></i></div><p class="small mute" style="margin:8px 0 0">${g.sobra >= 0 ? `Sobram ${esc(R(g.sobra))} de ${esc(R(g.orc))} do dia a dia: ${esc(lista(g.nomes))}.` : `Você passou ${esc(R(-g.sobra))} do orçamento do dia a dia. Até o fim do mês, só o essencial.`}</p>`;
  contar($('gastoVal'), dia0, g.dia);
}

/* ================= modo discreto ================= */
function aplicarPrivado() { document.body.classList.toggle('privado', !!meta.privado); $('btnPriv').setAttribute('aria-pressed', String(!!meta.privado)); $('btnPriv').setAttribute('aria-label', meta.privado ? 'Mostrar valores' : 'Ocultar valores'); }
$('btnPriv').onclick = () => { meta.privado = !meta.privado; persist(); aplicarPrivado(); toast(meta.privado ? 'Valores ocultos. Toque no olho para mostrar.' : 'Valores visíveis.'); };

/* ================= configuração guiada ================= */
let wz = null;
const GRUPO_OPTS = () => ['casa', 'saude', 'pessoal', 'carro'].map(g => [g, cfg.grupos[g] || g]);
function abrirWizard() {
  wz = {passo: 0, d: {
    nome: cfg.nome || '', metaMensal: cfg.metaMensal || '', metaAno: cfg.metaAno || '', banco: N().banco === 'banco' ? '' : N().banco,
    r1Nome: N().r1, r1: cfg.renda.r1 || '', r2Nome: N().r2, r2: cfg.renda.r2Fixo || '', r2Hora: cfg.renda.r2Hora > 0, ultimoMes: cfg.renda.ultimoMes,
    itens: cfg.itens.map(i => ({...i, _orig: i.nome})), reserva: cfg.ini.reserva || '', trancado: cfg.ini.trancado || '', meses: cfg.mesesReserva
  }};
  mode('wizf', 'Configurar o Cofre'); renderWiz(); show(true);
}
const PASSOS = ['Você', 'Renda', 'Contas do mês', 'O que já tem'];
function campo(id, rot, val, opt) { opt = opt || {}; return `<div><label class="fl" for="${id}">${esc(rot)}</label><input class="inp${opt.num ? ' num' : ''}" id="${id}" ${opt.num ? 'inputmode="decimal"' : 'autocomplete="off"'} value="${esc(String(val ?? '').replace('.', ','))}" placeholder="${esc(opt.ph || '')}"></div>`; }
function renderWiz() {
  const d = wz.d, p = wz.passo;
  let h = `<div class="wzdots">${PASSOS.map((n, i) => `<span class="${i <= p ? 'on' : ''}">${esc(n)}</span>`).join('')}</div>`;
  if (p === 0) h += campo('wz-nome', 'Seu nome', d.nome, {ph: 'Como o app chama você'}) + campo('wz-meta', 'Meta: guardar por mês, no mínimo', d.metaMensal, {num: 1, ph: '3.000'}) + campo('wz-ano', 'Meta do ano: quanto quer ter guardado', d.metaAno, {num: 1, ph: '20.000'}) + campo('wz-banco', 'Seu banco', d.banco, {ph: 'Nubank, Inter, Itaú...'});
  if (p === 1) {
    h += campo('wz-r1n', 'Nome da renda fixa', d.r1Nome, {ph: 'Salário'}) + campo('wz-r1', 'Quanto cai por mês', d.r1, {num: 1, ph: '3.100'});
    if (d.r2Hora) h += `<p class="small mute" style="margin:14px 0 0">A renda de ${esc(d.r2Nome)} é calculada por hora trabalhada e dias úteis (veio do seu link). Ela continua como está.</p>`;
    else h += campo('wz-r2n', 'Outra renda (PJ, freela, extra)', d.r2Nome, {ph: 'Renda extra'}) + campo('wz-r2', 'Quanto entra por mês, em média', d.r2, {num: 1, ph: '0'}) + `<div><label class="fl" for="wz-ult">Essa renda vai até</label><select class="inp" id="wz-ult">${['Já acabou'].concat(MESES.map((m, i) => i === 11 ? 'O ano todo' : `Até ${m}`)).map((t, i) => `<option value="${i}" ${+d.ultimoMes === i ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  }
  if (p === 2) {
    h += `<p class="small mute" style="margin:10px 0 4px">Marque "fixa" no que sai igual todo mês (aluguel, internet). O resto entra no "Pode gastar hoje".</p><div id="wzItens">` + d.itens.map((it, k) => `<div class="itrow" data-k="${k}"><input class="inp" data-f="nome" aria-label="Nome da conta" value="${esc(it.nome)}" placeholder="Nome da conta"><input class="inp num" data-f="valor" inputmode="decimal" aria-label="Valor por mês" value="${esc(String(it.valor ?? '').replace('.', ','))}" placeholder="R$"><div class="row" style="grid-column:1/-1;gap:8px;flex-wrap:wrap"><select class="inp" data-f="grupo" aria-label="Grupo" style="width:auto;min-height:40px">${GRUPO_OPTS().map(([g, n]) => `<option value="${g}" ${it.grupo === g ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><label class="small row" style="gap:6px"><input type="checkbox" data-f="fixa" ${it.fixa ? 'checked' : ''} style="width:20px;height:20px;accent-color:#111"> fixa</label><button type="button" class="btn ghost sm" data-del="${k}" style="margin-left:auto">Remover</button></div></div>`).join('') + `</div><button type="button" class="btn ghost sm" id="wzAdd" style="margin-top:12px">+ Adicionar conta</button>`;
  }
  if (p === 3) {
    const tot = d.itens.reduce((s, i) => s + (num(i.valor) || 0), 0), renda = (num(d.r1) || 0) + (d.r2Hora ? 0 : (num(d.r2) || 0));
    h += campo('wz-res', 'Reserva aberta hoje (saque na hora)', d.reserva, {num: 1, ph: '0'}) + campo('wz-trn', 'Dinheiro trancado hoje (com vencimento)', d.trancado, {num: 1, ph: '0'}) + campo('wz-mes', 'Meses de reserva que você quer ter', d.meses, {num: 1, ph: '6'});
    h += `<div class="card" style="margin-top:16px"><div class="row between"><span>Custo de vida</span><b class="num">${esc(R(tot))}/mês</b></div>${renda ? `<div class="row between" style="margin-top:6px"><span>Sobra estimada</span><b class="num ${renda - tot < 0 ? 'minus' : 'plus'}">${esc(R(renda - tot))}/mês</b></div>` : ''}</div>`;
  }
  $('wizBody').innerHTML = h;
  $('wzVoltar').hidden = p === 0;
  $('wzOk').textContent = p === PASSOS.length - 1 ? 'Concluir' : 'Continuar';
  if (p === 2) {
    $('wzItens').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { lerPasso(); wz.d.itens.splice(+b.dataset.del, 1); renderWiz(); });
    $('wzAdd').onclick = () => { lerPasso(); wz.d.itens.push({nome: '', valor: '', grupo: 'casa', fixa: false, _novo: true}); renderWiz(); const ins = $('wzItens').querySelectorAll('[data-f=nome]'); ins[ins.length - 1].focus(); };
  }
}
function lerPasso() {
  const d = wz.d, v = id => $(id) ? $(id).value : undefined;
  if (wz.passo === 0) { d.nome = v('wz-nome'); d.metaMensal = v('wz-meta'); d.metaAno = v('wz-ano'); d.banco = v('wz-banco'); }
  if (wz.passo === 1) { d.r1Nome = v('wz-r1n'); d.r1 = v('wz-r1'); if (!d.r2Hora) { d.r2Nome = v('wz-r2n'); d.r2 = v('wz-r2'); d.ultimoMes = +v('wz-ult'); } }
  if (wz.passo === 2) $('wzItens').querySelectorAll('.itrow').forEach(row => { const it = d.itens[+row.dataset.k]; row.querySelectorAll('[data-f]').forEach(el => { it[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; }); });
  if (wz.passo === 3) { d.reserva = v('wz-res'); d.trancado = v('wz-trn'); d.meses = v('wz-mes'); }
}
function concluirWiz() {
  const d = wz.d, n = x => { const y = num(x); return isNaN(y) ? 0 : y; };
  const usados = new Set(d.itens.filter(i => i.id && !i._novo).map(i => i.id));
  const slug = t => { const b = String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'conta'; let id = b, k = 2; while (usados.has(id) || ['empresa', 'fora'].includes(id)) id = `${b}-${k++}`; usados.add(id); return id; };
  const itens = d.itens.filter(i => String(i.nome || '').trim()).map(i => { const nome = String(i.nome).trim(); const curto = i.curto && nome === i._orig ? i.curto : nome.split(/[\s:(]/)[0]; const o = {...i, id: i.id && !i._novo ? i.id : slug(nome), nome, curto, valor: n(i.valor), fixa: !!i.fixa}; delete o._orig; delete o._novo; return o; });
  const r1n = String(d.r1Nome || '').trim() || 'Salário', r2n = String(d.r2Nome || '').trim() || 'Renda extra', ult = +d.ultimoMes;
  const renda = {...cfg.renda, r1: n(d.r1), r1Mes1: cfg.renda.r1Mes1 && n(d.r1) === cfg.renda.r1 ? cfg.renda.r1Mes1 : 0};
  if (!d.r2Hora) Object.assign(renda, {r2Fixo: n(d.r2), r2Mes1: 0, ultimoMes: ult, fim: ult >= 1 && ult < 12 ? iso(new Date(ANO, ult, 0)) : ''});
  const ok = saveCfg({nome: String(d.nome || '').trim(), metaMensal: n(d.metaMensal), metaAno: n(d.metaAno), mesesReserva: Math.max(1, Math.round(n(d.meses) || 6)),
    nomes: {...cfg.nomes, banco: String(d.banco || '').trim() || 'banco', r1: r1n, r2: d.r2Hora ? cfg.nomes.r2 : r2n},
    fontes: cfg.fontes.map(f => f.id === 'r1' ? {...f, nome: r1n} : f.id === 'r2' && !d.r2Hora ? {...f, nome: r2n} : f),
    renda, ini: {...cfg.ini, reserva: n(d.reserva), trancado: n(d.trancado)}, itens});
  wz = null; show(false);
  if (ok) toast(`Pronto${cfg.nome ? ', ' + cfg.nome : ''}. Tudo recalculado.`);
}
$('wizf').onsubmit = e => { e.preventDefault(); lerPasso(); if (wz.passo < PASSOS.length - 1) { wz.passo++; renderWiz(); $('sheet').scrollTop = 0; } else concluirWiz(); };
$('wzVoltar').onclick = () => { lerPasso(); wz.passo = Math.max(0, wz.passo - 1); renderWiz(); };
$('btnWizSetup').onclick = abrirWizard; $('btnWizAjustes').onclick = abrirWizard;

function renderAll() { renderInicio(); renderMes(); renderMetas(); renderPlano(); renderMais(); }

/* ================= rotas ================= */
const VIEWS = ['inicio', 'mes', 'metas', 'plano', 'mais'];
let viewAtual = null;
function route() {
  if (location.hash === '#lancar') { history.replaceState(null, '', location.pathname + location.search + '#inicio'); setTimeout(() => openForm(null), 60); }
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'inicio';
  for (const x of VIEWS) $('v-' + x).classList.toggle('on', x === v);
  document.querySelectorAll('nav.tabs a').forEach(a => { a.classList.toggle('on', a.dataset.v === v); if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('monthsel').hidden = v !== 'mes'; $('hello').hidden = v === 'mes';
  if (v !== viewAtual) { reanimar($('v-' + v), 'entrando', 1400); viewAtual = v; if (v === 'inicio') { drawCurve(true); ant.ring = null; drawRing(); } }
  else if (v === 'inicio') drawCurve();
}
addEventListener('hashchange', () => { if (lerConfigDaUrl()) return; route(); scrollTo(0, 0); });
$('mPrev').onclick = () => { sel = addM(sel, -1); renderMes(); };
$('mNext').onclick = () => { sel = addM(sel, 1); renderMes(); };
$('simRange').oninput = renderMetas;
$('cfgContrato').onchange = () => { const u = +$('cfgContrato').value; saveCfg({renda: {...cfg.renda, ultimoMes: u, fim: iso(new Date(ANO, Math.max(1, u), 0))}}); toast('Cenário atualizado. Todo o app recalculou.'); };

/* ================= feedback ================= */
let toastT = null, undoFn = null;
function toast(msg, undo) { $('toastMsg').textContent = msg; undoFn = undo || null; $('toastUndo').hidden = !undo; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 5500); }
$('toastUndo').onclick = () => { $('toast').classList.remove('on'); if (undoFn) { const f = undoFn; undoFn = null; f(); } };
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
  const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const cols = ['#ffe600', '#ffe600', '#111111', '#ffffff'];
  const PT = Array.from({length: 150}, () => ({x: W / 2 + (Math.random() - .5) * 120, y: H * .42, vx: (Math.random() - .5) * 16, vy: -Math.random() * 15 - 5, r: Math.random() * 6, vr: (Math.random() - .5) * .4, w: 6 + Math.random() * 7, h: 9 + Math.random() * 9, c: cols[Math.random() * cols.length | 0]}));
  const t0 = performance.now();
  const f = now => { g.clearRect(0, 0, W, H); for (const p of PT) { p.vy += .42; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.strokeStyle = 'rgba(0,0,0,.3)'; g.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); } if (now - t0 < 2400) requestAnimationFrame(f); else c.remove(); };
  requestAnimationFrame(f);
}

/* ================= formulários ================= */
let fTipo = 'guardei', fOpt = 'reserva', editId = null;
function opts() {
  const L = fTipo === 'recebi' ? cfg.fontes : fTipo === 'paguei' ? cats().map(c => ({id: c.id, nome: c.curto})) : potes();
  $('optLabel').textContent = fTipo === 'recebi' ? 'De onde veio' : fTipo === 'paguei' ? 'Com o quê' : fTipo === 'guardei' ? 'Para qual caixinha' : 'De qual caixinha';
  if (!L.some(o => o.id === fOpt)) fOpt = L[0].id;
  $('opts').innerHTML = L.map(o => `<button type="button" class="chip" aria-pressed="${o.id === fOpt}" data-o="${esc(o.id)}">${esc(o.nome)}</button>`).join('');
  $('opts').querySelectorAll('[data-o]').forEach(b => b.onclick = () => { fOpt = b.dataset.o; opts(); });
  document.querySelectorAll('#tipoSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === fTipo)));
  $('tirarBox').hidden = fTipo !== 'tirei';
}
document.querySelectorAll('#tipoSeg button').forEach(b => b.onclick = () => { fTipo = b.dataset.t; opts(); });
function renderMotivos() { $('motivos').innerHTML = (cfg.motivos || []).map(m => `<button type="button" class="chip" data-m="${esc(m)}">${esc(m)}</button>`).join(''); $('motivos').querySelectorAll('[data-m]').forEach(b => b.onclick = () => { $('f-motivo').value = b.dataset.m; }); }
function mode(which, title) { for (const id of ['lf', 'cf', 'ff', 'impf', 'wizf', 'pwf']) $(id).hidden = id !== which; $('shTitle').textContent = title; }
function openForm(pre, isEdit) {
  mode('lf', isEdit ? 'Editar lançamento' : 'Novo lançamento');
  renderMotivos();
  editId = isEdit ? pre.id : null; $('fDel').hidden = !isEdit;
  fTipo = (pre && pre.tipo) || 'guardei'; fOpt = (pre && (pre.fonte || pre.pote || pre.cat)) || 'reserva';
  $('f-valor').value = pre && pre.valor ? String(Math.round(pre.valor * 100) / 100).replace('.', ',') : '';
  $('f-data').value = (pre && pre.data) || iso(TODAY());
  $('f-nota').value = (pre && pre.nota) || ''; $('f-motivo').value = (pre && pre.motivo) || '';
  opts(); show(true); setTimeout(() => $('f-valor').focus(), 280);
}
function show(on) { $('sheet').classList.toggle('on', on); $('scrim').classList.toggle('on', on); }
$('fab').onclick = () => openForm(null);
$('shClose').onclick = () => show(false); $('scrim').onclick = () => show(false);
addEventListener('keydown', e => { if (e.key === 'Escape') show(false); });
const efeito = x => !x ? 0 : x.tipo === 'guardei' && SAVE.includes(x.pote) ? x.valor : x.tipo === 'tirei' && SAVE.includes(x.pote) ? -x.valor : 0;
function celebrar(x, prev) {
  const d = first(parseD(x.data)), metaM = metaDoMes(d), g0 = mes(d).guardado - (prev && String(prev.data).slice(0, 7) === ym(d) ? efeito(prev) : 0), g1 = g0 + efeito(x);
  const t0 = totalGuardado() - efeito(prev), t1 = t0 + efeito(x);
  if (metaM > 0 && g0 < metaM && g1 >= metaM) { confetti(); return P(`meta de ${MESES[d.getMonth()]} batida: ${R(g1)} guardados.`); }
  for (const marco of [cfg.metaAno, 10000]) if (marco > 0 && t0 < marco && t1 >= marco) { confetti(); return `${Rk(marco)} guardados. Olha onde você chegou.`; }
  return null;
}
const novoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
$('lf').onsubmit = e => {
  e.preventDefault();
  const v = num($('f-valor').value);
  if (!(v > 0)) { toast('Digite um valor maior que zero.'); $('f-valor').focus(); return; }
  if (fTipo === 'tirei' && !$('f-motivo').value.trim()) { toast('Escreva o motivo antes de tirar.'); $('f-motivo').focus(); return; }
  const x = {tipo: fTipo, valor: Math.round(v * 100) / 100, data: $('f-data').value || iso(TODAY()), nota: $('f-nota').value.trim(), criadoEm: new Date().toISOString()};
  if (fTipo === 'recebi') x.fonte = fOpt; else if (fTipo === 'paguei') x.cat = fOpt; else x.pote = fOpt;
  if (fTipo === 'tirei') x.motivo = $('f-motivo').value.trim();
  const id = editId || novoId('l'), prev = editId ? entries.find(en => en.id === editId) : null;
  const msg = celebrar(x, prev);
  show(false);
  if (!putEntry(id, x)) return;
  vibrar(msg ? [30, 60, 30, 60, 60] : 18);
  toast(msg || (editId ? 'Lançamento atualizado.' : `${label(x)}: ${R2(x.valor)}`), prev ? () => putEntry(id, strip(prev)) : () => delEntry(id));
};
const strip = x => { const o = {...x}; delete o.id; return o; };
$('fDel').onclick = () => { if (!editId) return; const prev = entries.find(en => en.id === editId), id = editId; show(false); if (delEntry(id)) toast('Lançamento excluído.', () => putEntry(id, strip(prev))); };

$('btnConferir').onclick = () => {
  mode('cf', 'Conferir saldos');
  $('cfFields').innerHTML = potes().map(p => `<label class="fl" for="c-${esc(p.id)}">${esc(p.nome)} <span>· no app: ${esc(R2(saldo(p.id)))}</span></label><input class="inp num" id="c-${esc(p.id)}" inputmode="decimal" placeholder="Saldo no ${esc(N().banco)}">`).join('');
  show(true);
};
$('cf').onsubmit = e => {
  e.preventDefault(); const novos = [];
  for (const p of potes()) { const v = num($('c-' + p.id).value); if (isNaN(v)) continue; const diff = Math.round((v - saldo(p.id)) * 100) / 100; novos.push([novoId('a'), {tipo: 'ajuste', pote: p.id, valor: diff, saldoInformado: v, data: iso(TODAY()), nota: diff ? 'Diferença do banco' : 'Bateu certinho', criadoEm: new Date().toISOString()}]); }
  show(false);
  if (!novos.length) { toast('Nenhum saldo digitado.'); return; }
  if (putMany(novos)) toast(`Saldos conferidos (${novos.length}).`, () => delMany(novos.map(n => n[0])));
};

function openFixas(ref) {
  mode('ff', `Contas fixas de ${MESES[ref.getMonth()]}`);
  const m = mes(ref);
  $('ffRows').innerHTML = cfg.itens.filter(i => i.fixa && +i.valor > 0).map(i => { const pago = (m.pago[i.id] || 0) >= (+i.valor || 0) - 1; return `<div class="fxrow"><input type="checkbox" id="fx-${esc(i.id)}" ${pago ? '' : 'checked'}><label for="fx-${esc(i.id)}">${esc(i.nome)}${pago ? '<br><span class="small mute">já lançado</span>' : ''}</label><input class="inp num" id="fv-${esc(i.id)}" inputmode="decimal" value="${esc(String(i.valor).replace('.', ','))}" aria-label="Valor de ${esc(i.nome)}"></div>`; }).join('');
  $('ff-data').value = dataPara(ref, 1);
  show(true);
}
$('ff').onsubmit = e => {
  e.preventDefault(); const data = $('ff-data').value || iso(TODAY()), novos = [];
  for (const i of cfg.itens.filter(it => it.fixa && +it.valor > 0)) { if (!$('fx-' + i.id).checked) continue; const v = num($('fv-' + i.id).value); if (!(v > 0)) continue; novos.push([novoId('l'), {tipo: 'paguei', cat: i.id, valor: Math.round(v * 100) / 100, data, nota: 'Conta fixa', criadoEm: new Date().toISOString()}]); }
  show(false);
  if (!novos.length) { toast('Nada marcado.'); return; }
  if (putMany(novos)) toast(`${novos.length} contas fixas lançadas.`, () => delMany(novos.map(n => n[0])));
};
function toggleCheck(k, key) { const cur = cfg.checks[k] || {}; if (saveCfg({checks: {...cfg.checks, [k]: {...cur, [key]: !cur[key]}}})) toast(!cur[key] ? 'Confirmado.' : 'Desmarcado.'); }

$('ajustes').onsubmit = e => {
  e.preventDefault();
  const g = id => { const el = $(id); if (!el) return null; const v = num(el.value); return isNaN(v) ? null : v; };
  const itens = cfg.itens.map(i => ({...i, valor: g('i-' + i.id) ?? i.valor}));
  if (saveCfg({nome: $('a-nome').value.trim(), metaMensal: g('a-meta') ?? cfg.metaMensal, metaAno: g('a-ano') ?? cfg.metaAno, mesesReserva: Math.max(1, Math.round(g('a-meses') ?? cfg.mesesReserva)), renda: {...cfg.renda, r1: g('a-r1') ?? cfg.renda.r1}, ini: {...cfg.ini, trancado: g('a-trn') ?? cfg.ini.trancado}, ajuda: {...cfg.ajuda, valor: g('a-aju') ?? cfg.ajuda.valor}, itens})) toast('Ajustes salvos. Todo o app recalculou.');
};

/* ================= dados: backup, restauração, exportação ================= */
function baixar(nome, texto, tipo) { const b = new Blob([texto], {type: tipo}); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
const csv = () => ['data;tipo;origem/destino;valor;motivo;observacao'].concat(entries.slice().reverse().map(x => [x.data, x.tipo, x.fonte ? fonteNome(x.fonte) : x.cat ? (cats().find(c => c.id === x.cat) || {curto: x.cat}).curto : x.pote ? potNome(x.pote) : '', String(x.valor).replace('.', ','), x.motivo || '', x.nota || ''].map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'))).join('\n');
$('btnCsv').onclick = () => baixar(`cofre-${ANO}-lancamentos.csv`, '\ufeff' + csv(), 'text/csv;charset=utf-8');
$('btnCopy').onclick = async () => { try { await navigator.clipboard.writeText(csv()); toast('Lançamentos copiados.'); } catch (e) { toast('Não deu para copiar aqui.'); } };
const te = new TextEncoder();
const u64 = buf => { const b = new Uint8Array(buf); let t = ''; for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const d64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function chaveDe(senha, salt, it) { const base = await crypto.subtle.importKey('raw', te.encode(senha), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({name: 'PBKDF2', salt, iterations: it, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']); }
let pwAcao = null;
function pedirSenha(titulo, texto, botao, novo, acao) { mode('pwf', titulo); $('pwTxt').textContent = texto; $('pwOk').textContent = botao; $('pwIn').value = ''; $('pwIn').autocomplete = novo ? 'new-password' : 'current-password'; pwAcao = acao; show(true); setTimeout(() => $('pwIn').focus(), 280); }
$('pwf').onsubmit = e => { e.preventDefault(); const v = $('pwIn').value; $('pwIn').value = ''; show(false); const a = pwAcao; pwAcao = null; if (a) a(v); };
$('btnBackup').onclick = () => pedirSenha('Salvar backup', 'Crie uma senha para proteger o arquivo. É o recomendado, porque ele vai para o Drive ou para o WhatsApp. Sem a senha, ninguém abre, nem você: guarde-a bem. Deixe em branco para salvar sem senha.', 'Salvar backup', true, salvarBackup);
async function salvarBackup(senha) {
  const nome = `cofre-${ANO}-backup-${iso(TODAY())}.json`, agora = new Date().toISOString();
  let txt = JSON.stringify({app: 'cofre-2027', v: 2, exportadoEm: agora, cfg, entries});
  try {
    if (senha) {
      const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), it = 310000;
      const ct = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, await chaveDe(senha, salt, it), te.encode(txt));
      txt = JSON.stringify({app: 'cofre-2027', v: 2, protegido: true, exportadoEm: agora, kdf: 'PBKDF2-SHA256', it, salt: u64(salt), iv: u64(iv), ct: u64(ct)});
    }
  } catch (e) { toast('Não deu para proteger o backup neste aparelho.'); return; }
  try {
    const file = new File([txt], nome, {type: 'application/json'});
    if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({files: [file], title: 'Backup do Cofre'}); marcarBackup(!!senha); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  baixar(nome, txt, 'application/json'); marcarBackup(!!senha);
}
function marcarBackup(prot) { meta.lastBackup = new Date().toISOString(); persist(); renderAll(); toast(prot ? 'Backup protegido salvo. Guarde o arquivo no Drive e a senha na cabeça.' : 'Backup salvo. Guarde o arquivo no Drive ou no WhatsApp.'); }
$('btnRestore').onclick = () => $('fileRestore').click();
function restaurar(o) {
  if (!o || o.app !== 'cofre-2027' || !isObj(o.cfg) || !Array.isArray(o.entries)) { toast('Esse arquivo não é um backup do Cofre.'); return; }
  pedirImport(`Restaurar o backup de ${o.exportadoEm ? new Date(o.exportadoEm).toLocaleDateString('pt-BR') : 'data desconhecida'}? Ele tem ${o.entries.length} lançamentos e substitui o que está no app agora.`, 'Restaurar', () => {
    const antes = {cfg, entries};
    cfg = migrar(merge(DEF, o.cfg)); entries = sortE(o.entries.filter(x => x && typeof x.id === 'string' && typeof x.valor === 'number'));
    if (persist()) { renderAll(); toast('Backup restaurado.', () => { cfg = antes.cfg; entries = antes.entries; persist(); renderAll(); }); }
  });
}
$('fileRestore').onchange = () => {
  const f = $('fileRestore').files[0]; $('fileRestore').value = '';
  if (!f) return;
  f.text().then(txt => {
    let o; try { o = JSON.parse(txt); } catch (e) { toast('Esse arquivo não é um backup do Cofre.'); return; }
    if (o && o.app === 'cofre-2027' && o.protegido) {
      pedirSenha('Backup protegido', 'Digite a senha que você criou ao salvar este backup.', 'Abrir backup', false, async senha => {
        try { const pt = await crypto.subtle.decrypt({name: 'AES-GCM', iv: d64(o.iv)}, await chaveDe(senha, d64(o.salt), o.it || 310000), d64(o.ct)); restaurar(JSON.parse(new TextDecoder().decode(pt))); }
        catch (e) { toast('Senha errada. O backup continua protegido.'); }
      });
      return;
    }
    restaurar(o);
  });
};
let impAcao = null;
function pedirImport(texto, botao, acao) { mode('impf', 'Confirmar'); $('impTxt').textContent = texto; $('impOk').textContent = botao; impAcao = acao; show(true); }
$('impf').onsubmit = e => { e.preventDefault(); show(false); const a = impAcao; impAcao = null; if (a) a(); };
$('impNo').onclick = () => { impAcao = null; show(false); };

/* configuração por link. Nada pessoal fica no código nem no repositório:
   os dados vêm no trecho depois do # (que não sai do aparelho), comprimidos (#z=) ou não (#config=). */
const b64u = s => Uint8Array.from(atob(String(s).trim().replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function decodificar(texto) {
  const t = String(texto || '').trim();
  const mz = t.match(/#z=([A-Za-z0-9_-]+)/), mc = t.match(/#config=([A-Za-z0-9_-]+)/);
  let bytes;
  if (mz) {
    if (!('DecompressionStream' in window)) throw new Error('sem suporte');
    const ds = new Blob([b64u(mz[1])]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    bytes = new Uint8Array(await new Response(ds).arrayBuffer());
  } else if (mc) bytes = b64u(mc[1]);
  else throw new Error('formato');
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function aplicarCodigo(texto) {
  let o = null;
  try { o = await decodificar(texto); } catch (e) { o = null; }
  if (!isObj(o) || o.versao !== 1) { toast('Link de configuração incompleto. Copie o link inteiro.'); return; }
  const aplicar = () => {
    const antes = cfg;
    cfg = merge(DEF, o); cfg.feitos = {...(o.feitos || {}), ...(antes.feitos || {})}; cfg.checks = {...(o.checks || {}), ...(antes.checks || {})};
    if (persist()) { renderAll(); toast(`Pronto${o.nome ? ', ' + o.nome : ''}. Tudo configurado.`); }
  };
  if (!configurado()) aplicar();
  else pedirImport(`Atualizar a configuração${o.nome ? ` de ${o.nome}` : ''}? Renda, contas, caixinhas, metas e pendências ficam iguais às do link. Seus lançamentos continuam como estão.`, 'Atualizar', aplicar);
}
document.querySelectorAll('form[data-codigo]').forEach(f => f.onsubmit = e => { e.preventDefault(); const inp = f.querySelector('input'); aplicarCodigo(inp.value); inp.value = ''; });

function lerConfigDaUrl() {
  const h = location.hash;
  if (!h.startsWith('#z=') && !h.startsWith('#config=')) return false;
  history.replaceState(null, '', location.pathname + location.search + '#inicio');
  route();
  aplicarCodigo(h);
  return true;
}

/* ================= armazenamento local ================= */
const sortE = a => a.sort((p, q) => (q.data || '').localeCompare(p.data || '') || String(q.criadoEm || '').localeCompare(String(p.criadoEm || '')));
let pediuPersist = false;
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify({v: 2, app: VERSAO, cfg, entries, meta}));
    if (!pediuPersist && navigator.storage && navigator.storage.persist) { pediuPersist = true; navigator.storage.persist().catch(() => {}); }
    setSync('ok', '');
    return true;
  } catch (e) { setSync('bad', 'Não consegui salvar neste aparelho. Libere espaço e tente de novo.'); toast('Não salvou. Tente de novo.'); return false; }
}
/* migrações de esquema: cada versão nova do formato ganha um passo aqui */
function migrar(c) {
  if (!Array.isArray(c.itens)) c.itens = DEF.itens.map(i => ({...i}));
  c.itens = c.itens.map(i => ({...i, valor: +i.valor || 0, curto: i.curto || String(i.nome || '').split(/[\s:(]/)[0]}));
  if (c.renda && c.renda.r2Fixo == null) c.renda.r2Fixo = 0;
  return c;
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) { setSync('ok', ''); return; }
    const o = JSON.parse(raw);
    cfg = migrar(merge(DEF, o.cfg || {})); entries = sortE(Array.isArray(o.entries) ? o.entries : []); meta = isObj(o.meta) ? o.meta : {};
    setSync('ok', '');
  } catch (e) { setSync('bad', 'Não consegui ler os dados salvos neste aparelho.'); }
}
function putEntry(id, x) { const i = entries.findIndex(e => e.id === id); const item = {...x, id}; if (i >= 0) entries[i] = item; else entries.push(item); sortE(entries); const ok = persist(); renderAll(); return ok; }
function delEntry(id) { entries = entries.filter(e => e.id !== id); const ok = persist(); renderAll(); return ok; }
function putMany(list) { for (const [id, x] of list) { const i = entries.findIndex(e => e.id === id); const item = {...x, id}; if (i >= 0) entries[i] = item; else entries.push(item); } sortE(entries); const ok = persist(); renderAll(); return ok; }
function delMany(ids) { const s = new Set(ids); entries = entries.filter(e => !s.has(e.id)); persist(); renderAll(); }
function saveCfg(patch) { cfg = merge(cfg, patch); const ok = persist(); renderAll(); return ok; }
function setSync(k, msg) { $('sync').className = 'sync ' + (k || ''); $('sync').title = k === 'ok' ? 'Salvo neste aparelho' : 'Problema ao salvar'; const b = $('banner'); b.hidden = !msg; b.textContent = msg || ''; }
addEventListener('storage', e => { if (e.key === KEY) { load(); renderAll(); } });

/* ================= instalação (PWA) ================= */
let deferred = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function renderInstall() {
  $('btnInstall').hidden = !deferred; $('installBar').hidden = !deferred || standalone();
  $('installTxt').textContent = standalone() ? 'Você está usando o app instalado. Ele abre sem internet e sem o navegador.' : deferred ? 'Toque em Instalar para colocar o Cofre na gaveta de apps, com ícone próprio.' : 'No Chrome do Android: toque nos três pontinhos e escolha "Instalar app" (ou "Adicionar à tela inicial").';
}
async function instalar() { if (!deferred) return; const d = deferred; deferred = null; d.prompt(); try { await d.userChoice; } catch (e) {} renderInstall(); }
$('btnInstall').onclick = instalar; $('btnInstallTop').onclick = instalar;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; renderInstall(); });
addEventListener('appinstalled', () => { deferred = null; renderInstall(); toast('App instalado. Procure o Cofre na gaveta de apps.'); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('./sw.js').catch(() => {});

/* ================= início ================= */
new ResizeObserver(() => { const w = Math.round($('curve').clientWidth); if (w && w !== curveW) drawCurve(); }).observe($('curve'));
load();
if (!lerConfigDaUrl()) route();
renderAll();
document.addEventListener('visibilitychange', () => { if (!document.hidden) renderAll(); });
})();
