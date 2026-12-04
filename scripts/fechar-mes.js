#!/usr/bin/env node
/*
 * Fechamento mensal do Painel de Vendas — CS
 *
 * Lê o arquivo vendas_cs_AAAA-MM.csv (uma linha por procedimento, só vendas do CS)
 * e adiciona (ou substitui) a aba do mês no index.html.
 *
 *   - categoria_painel            → categoria usada nas metas e nos gráficos
 *   - valor_com_desconto_rateado  → valor de cada procedimento
 *   - valor_total_venda           → faturamento, contado só na linha com primeira_linha_da_venda = sim
 *
 * Uso:
 *   node scripts/fechar-mes.js "vendas_cs_2026-12.csv" [opções]
 *
 * Opções:
 *   --avaliacoes N   avaliações 5★ LÍQUIDAS do mês (já descontadas as de 1–2★)
 *   --foto P         % das avaliações válidas com foto   (ex.: 35)
 *   --escrita P      % das avaliações válidas com escrita (ex.: 72)
 *   --substituir     substitui a aba do mês se ela já existir
 *   --simular        só mostra o resumo, sem alterar o index.html
 *
 * Sem --avaliacoes/--foto/--escrita a comissão fica como "Pendente".
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ---------------- Configuração ----------------
// Quem é do CS (conferido na coluna cs_da_venda; nomes que começam assim).
const CS_NOMES = ['helena', 'emanuelly', 'rebeca'];

const COLUNAS = ['venda', 'data_aprovacao', 'prontuario', 'cs_da_venda', 'procedimento', 'categoria_painel',
  'valor_com_desconto_rateado', 'valor_total_venda', 'primeira_linha_da_venda'];

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho',
  'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

// Valores da coluna categoria_painel → chave e nome usados no painel.
// As chaves são as mesmas dos meses antigos, para a comparação com o mês anterior funcionar.
// Categoria que não estiver aqui entra com o próprio nome (e o script avisa).
const CATEGORIAS = {
  'arcada': { key: 'arcada', name: 'Arcada', unit: 'unidade' },
  'limpeza': { key: 'limpeza', name: 'Limpeza', unit: 'unidade' },
  'hof': { key: 'hof', name: 'HOF (Botox, Ácido Hialurônico, Fios)', unit: 'paciente' },
  'placa de bruxismo': { key: 'placa', name: 'Placa de Bruxismo', unit: 'unidade' },
  'coroa de ceramica (e.max)': { key: 'coroa', name: 'Coroa de Cerâmica (E.Max)', unit: 'unidade' },
  'lentes de contato (individuais)': { key: 'lentes', name: 'Lentes de Contato (individuais)', unit: 'unidade' },
  'outros': { key: 'outros', name: 'Outros', unit: 'unidade' },
};

// Regras de comissão (Política de Remuneração – Equipe de CS)
const COMISSAO_BASE = 0.03;
const FAIXAS = [ // avaliações 5★ líquidas
  { max: 45, nome: 'Meta 1 — até 45 avaliações líquidas', pct: 0.30, bonusFixo: 0 },
  { max: 75, nome: 'Meta 2 — 46 a 75 avaliações líquidas', pct: 0.50, bonusFixo: 100 },
  { max: 105, nome: 'Meta 3 — 76 a 105 avaliações líquidas', pct: 0.70, bonusFixo: 100 },
  { max: Infinity, nome: 'Meta 4 — acima de 105 avaliações líquidas', pct: 1.00, bonusFixo: 100 },
];
const BONUS_FOTO_POR_10PCT = 20;   // R$ 20 a cada 10% completos com foto
const BONUS_FOTO_TETO = 100;       // teto de R$ 100 (confirmado com a Helena em 04/12/2026)
const BONUS_ESCRITA = 100;         // R$ 100 se MAIS de 60% com escrita
const ESCRITA_MINIMO = 60;
// Desde 05/10/2026 os bônus de foto e escrita só valem a partir da Meta 2.

// ---------------- Utilidades ----------------
const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const isCS = nome => CS_NOMES.some(n => semAcento(nome || '').startsWith(n));
const brl = v => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = s => {
  s = String(s || '').trim();
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); // formato 1.234,56
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
};
const r2 = v => Math.round(v * 100) / 100;
const plural = (unit, q) => q === 1 ? unit : unit + 's';

function falhar(msg) { console.error('\nERRO: ' + msg + '\n'); process.exit(1); }

// ---------------- Argumentos ----------------
const args = process.argv.slice(2);
const opt = {};
const posicionais = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--substituir' || a === '--simular') opt[a.slice(2)] = true;
  else if (a.startsWith('--')) opt[a.slice(2)] = args[++i];
  else posicionais.push(a);
}
if (!posicionais[0]) falhar('informe o arquivo CSV. Ex.: node scripts/fechar-mes.js "vendas_cs_2026-12.csv"');
const csvPath = path.resolve(posicionais[0]);
const htmlPath = path.resolve(__dirname, '..', 'index.html');
if (!fs.existsSync(csvPath)) falhar('CSV não encontrado: ' + csvPath);

// ---------------- Leitura do CSV ----------------
const linhas = fs.readFileSync(csvPath, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
const cab = linhas[0].split(';').map(c => c.trim());
for (const c of COLUNAS) {
  if (!cab.includes(c)) falhar(`a coluna "${c}" não existe no CSV. Este script espera o arquivo vendas_cs_AAAA-MM.csv. Colunas encontradas: ${cab.join(', ')}`);
}
const rows = linhas.slice(1).map((l, i) => {
  const c = l.split(';');
  if (c.length !== cab.length) falhar(`a linha ${i + 2} tem ${c.length} colunas (esperado ${cab.length}). Verifique se há ";" dentro de algum texto.`);
  const o = {}; cab.forEach((k, j) => o[k] = (c[j] || '').trim()); return o;
});

// Mês do arquivo (todas as linhas devem ser do mesmo mês)
const meses = [...new Set(rows.map(r => r.data_aprovacao.slice(3, 10)))];
if (meses.length !== 1) falhar('o CSV tem vendas de mais de um mês: ' + meses.join(', '));
const [mm, aaaa] = meses[0].split('/');
const chave = `${aaaa}-${mm}`;
const rotulo = `${MESES[parseInt(mm, 10) - 1]}/${aaaa}`;
const avisos = [];
const mesNome = (path.basename(csvPath).match(/(\d{4}-\d{2})/) || [])[1];
if (mesNome && mesNome !== chave) avisos.push(`o nome do arquivo diz ${mesNome}, mas as vendas são de ${chave}.`);

// Agrupa as linhas por venda e confere a consistência de cada venda
const vendas = new Map();
for (const r of rows) {
  if (!vendas.has(r.venda)) vendas.set(r.venda, []);
  vendas.get(r.venda).push(r);
}
const ehPrimeira = r => semAcento(r.primeira_linha_da_venda) === 'sim';
for (const [venda, rs] of vendas) {
  const nSim = rs.filter(ehPrimeira).length;
  if (nSim !== 1) avisos.push(`venda ${venda}: ${nSim} linhas com primeira_linha_da_venda = sim (deveria ser 1).`);
  const totais = new Set(rs.map(r => numero(r.valor_total_venda)));
  if (totais.size > 1) avisos.push(`venda ${venda}: valor_total_venda diferente entre as linhas.`);
  const somaRateio = r2(rs.reduce((s, r) => s + numero(r.valor_com_desconto_rateado), 0));
  const total = numero(rs[0].valor_total_venda);
  if (Math.abs(somaRateio - total) > 0.01) avisos.push(`venda ${venda}: soma do rateado (${brl(somaRateio)}) ≠ valor_total_venda (${brl(total)}).`);
  const csDaVenda = new Set(rs.map(r => r.cs_da_venda));
  for (const p of csDaVenda) if (!isCS(p)) avisos.push(`venda ${venda}: cs_da_venda "${p}" não é do time de CS.`);
}

// ---------------- Cálculos ----------------
// Faturamento: valor_total_venda só na primeira linha de cada venda
let faturamento = rows.filter(ehPrimeira).reduce((s, r) => s + numero(r.valor_total_venda), 0);
const nVendas = rows.filter(ehPrimeira).length;

const cats = new Map();
const pacientesHOF = new Set();
const naoMapeados = new Set();
const pessoas = {};
for (const [, rs] of vendas) { const p = rs[0].cs_da_venda; pessoas[p] = (pessoas[p] || 0) + 1; }

for (const r of rows) {
  const valor = numero(r.valor_com_desconto_rateado);
  if (valor <= 0) continue; // vouchers e itens gratuitos não entram em quantidade
  let def = CATEGORIAS[semAcento(r.categoria_painel)];
  if (!def) {
    const nome = r.categoria_painel || 'Sem categoria';
    def = { key: semAcento(nome).replace(/[^a-z0-9]+(.)?/g, (_, ch) => ch ? ch.toUpperCase() : ''), name: nome, unit: 'unidade' };
    naoMapeados.add(nome);
  }
  if (!cats.has(def.key)) cats.set(def.key, { key: def.key, name: def.name, unit: def.unit, value: 0, qty: 0 });
  const c = cats.get(def.key);
  c.value += valor;
  // cada linha conta 1 (1 arcada, 1 limpeza...). A coluna "quantidade" não é usada:
  // nela uma arcada vem como 10 dentes e um plano de assinatura como 9 meses.
  if (def.key === 'hof') pacientesHOF.add(r.prontuario); // HOF conta pacientes distintos
  else c.qty += 1;
}
if (cats.has('hof')) cats.get('hof').qty = pacientesHOF.size;
const somaCats = r2([...cats.values()].reduce((s, c) => s + c.value, 0));
if (Math.abs(somaCats - r2(faturamento)) > 0.01) avisos.push(`a soma dos procedimentos (${brl(somaCats)}) é diferente do faturamento (${brl(faturamento)}).`);

// Ajusta arredondamento para que a soma das categorias bata exatamente com o faturamento
const categorias = [...cats.values()].map(c => ({ ...c, value: r2(c.value), unit: plural(c.unit, c.qty) }))
  .sort((a, b) => b.value - a.value);
const dif = r2(faturamento - categorias.reduce((s, c) => s + c.value, 0));
if (categorias.length && dif !== 0) categorias[0].value = r2(categorias[0].value + dif);
faturamento = r2(faturamento);

const qtd = k => (cats.get(k) || { qty: 0 }).qty;
const goalsActual = { limpeza: qtd('limpeza'), arcada: qtd('arcada'), hofPatients: pacientesHOF.size };

// ---------------- Comissão ----------------
let commission = null;
const temAval = opt.avaliacoes !== undefined && opt.foto !== undefined && opt.escrita !== undefined;
if (!temAval && (opt.avaliacoes !== undefined || opt.foto !== undefined || opt.escrita !== undefined)) {
  falhar('para calcular a comissão informe os três: --avaliacoes, --foto e --escrita.');
}
if (temAval) {
  const liquidas = parseInt(opt.avaliacoes, 10);
  const foto = numero(opt.foto);
  const escrita = numero(opt.escrita);
  if (isNaN(liquidas) || liquidas < 0) falhar('--avaliacoes precisa ser um número inteiro >= 0');
  const faixa = FAIXAS.find(f => liquidas <= f.max);
  const nFaixa = FAIXAS.indexOf(faixa) + 1;
  const bloqueado = nFaixa < 2;
  const bonusFoto = Math.min(BONUS_FOTO_TETO, Math.floor(foto / 10) * BONUS_FOTO_POR_10PCT);
  commission = {
    tierLabel: faixa.nome,
    tierPct: faixa.pct,
    netReviews: liquidas,
    photoBonusPct: Math.min(100, foto),
    photoBonusAmount: bonusFoto,
    writingBonusUnlocked: escrita > ESCRITA_MINIMO,
    writingBonusAmount: BONUS_ESCRITA,
    writingPct: escrita,
    bonusLocked: bloqueado,
    tierBonusAmount: faixa.bonusFixo,
  };
}

// ---------------- Leitura do index.html ----------------
const htmlOriginal = fs.readFileSync(htmlPath, 'utf8');
const EOL = htmlOriginal.includes('\r\n') ? '\r\n' : '\n'; // mantém o tipo de quebra de linha do arquivo
let html = htmlOriginal.replace(/\r\n/g, '\n');
const ini = html.indexOf('const SEED = {');
const fim = html.indexOf('\n};\n', ini);
if (ini < 0 || fim < 0) falhar('não encontrei o bloco "const SEED = { ... };" no index.html');
const seedTxt = html.slice(ini + 'const SEED = '.length, fim + 2);
const SEED = vm.runInNewContext('(' + seedTxt + ')');

const existe = !!SEED[chave];
if (existe && !opt.substituir && !opt.simular) falhar(`a aba ${rotulo} já existe no painel. Use --substituir para refazê-la.`);
const anteriores = Object.keys(SEED).filter(k => k < chave).sort();
const prev = anteriores.length ? SEED[anteriores[anteriores.length - 1]] : null;

// ---------------- Resumo ----------------
const nProc = categorias.reduce((s, c) => s + c.qty, 0);
const ticket = nProc ? faturamento / nProc : 0;
const varPct = (a, b) => b ? ((a - b) / b * 100).toFixed(1).replace('.', ',') + '%' : '—';
const L = [];
L.push(`\n===== FECHAMENTO ${rotulo.toUpperCase()} (${path.basename(csvPath)}) =====`);
L.push(`Vendas: ${nVendas} (linhas com primeira_linha_da_venda = sim) · ${rows.length} linhas de procedimento`);
L.push(`Vendas por pessoa (cs_da_venda): ${Object.entries(pessoas).map(([p, n]) => `${p} (${n})`).join(', ') || 'nenhuma'}`);
const ausentes = CS_NOMES.filter(n => !Object.keys(pessoas).some(p => semAcento(p).startsWith(n)));
if (ausentes.length) L.push(`ATENÇÃO: não apareceram no CSV: ${ausentes.join(', ')}`);
L.push('');
L.push(`Faturamento:      ${brl(faturamento)}` + (prev ? `   (${prev.label}: ${brl(prev.revenue)}, variação ${varPct(faturamento, prev.revenue)})` : ''));
L.push(`Procedimentos:    ${nProc}`);
L.push(`Ticket médio:     ${brl(ticket)}`);
L.push('');
L.push('Metas:');
L.push(`  Limpeza  ${goalsActual.limpeza} / 100` + (prev ? `   (mês anterior: ${prev.goalsActual.limpeza})` : ''));
L.push(`  Arcada   ${goalsActual.arcada} / 10` + (prev ? `   (mês anterior: ${prev.goalsActual.arcada})` : ''));
L.push(`  HOF      ${goalsActual.hofPatients} / 3 pacientes` + (prev ? `   (mês anterior: ${prev.goalsActual.hofPatients})` : ''));
L.push('');
L.push('Por procedimento:');
for (const c of categorias) {
  const pc = prev && prev.categories.find(x => x.key === c.key);
  L.push(`  ${c.name.padEnd(40)} ${String(c.qty).padStart(3)} ${c.unit.padEnd(10)} ${brl(c.value).padStart(14)}` + (prev ? `   (mês anterior: ${pc ? pc.qty : 0})` : ''));
}
if (naoMapeados.size) L.push(`\nATENÇÃO: categoria_painel desconhecida (entrou com o próprio nome): ${[...naoMapeados].join(' | ')}`);
if (avisos.length) L.push('\nATENÇÃO — conferências do arquivo:\n  - ' + avisos.join('\n  - '));
L.push('');
if (commission) {
  const base = faturamento * COMISSAO_BASE;
  const parte = base * commission.tierPct;
  const qual = commission.bonusLocked ? 0 : commission.photoBonusAmount + (commission.writingBonusUnlocked ? BONUS_ESCRITA : 0);
  L.push('Comissão:');
  L.push(`  Comissão cheia (3%):      ${brl(base)}`);
  L.push(`  ${commission.tierLabel}: ${Math.round(commission.tierPct * 100)}% = ${brl(parte)}`);
  L.push(`  Bônus fixo da faixa:      ${brl(commission.tierBonusAmount)}`);
  L.push(`  Bônus foto (${commission.photoBonusPct}%):       ${brl(commission.photoBonusAmount)}${commission.bonusLocked ? ' — bloqueado (abaixo da Meta 2)' : ''}`);
  L.push(`  Bônus escrita (${commission.writingPct}%):    ${brl(commission.writingBonusUnlocked ? BONUS_ESCRITA : 0)}${commission.bonusLocked ? ' — bloqueado (abaixo da Meta 2)' : ''}`);
  L.push(`  TOTAL:                    ${brl(parte + commission.tierBonusAmount + qual)}`);
} else {
  L.push('Comissão: PENDENTE (sem dados de avaliações do Google)');
}
console.log(L.join('\n'));

if (opt.simular) { console.log('\n(simulação — index.html NÃO foi alterado)\n'); process.exit(0); }

// ---------------- Gravação no index.html ----------------
const q = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const n2 = v => v.toFixed(2);
let bloco = `  ${q(chave)}: {\n`;
bloco += `    label: ${q(rotulo)},\n`;
bloco += `    revenue: ${n2(faturamento)},\n`;
bloco += `    goalsActual: { limpeza: ${goalsActual.limpeza}, arcada: ${goalsActual.arcada}, hofPatients: ${goalsActual.hofPatients} },\n`;
bloco += `    categories: [\n`;
for (const c of categorias) bloco += `      { key: ${q(c.key)}, name: ${q(c.name)}, value: ${n2(c.value)}, qty: ${c.qty}, unit: ${q(c.unit)} },\n`;
bloco += `    ],\n`;
if (commission) {
  bloco += `    commission: {\n`;
  bloco += `      tierLabel: ${q(commission.tierLabel)},\n`;
  bloco += `      tierPct: ${commission.tierPct.toFixed(2)},\n`;
  bloco += `      netReviews: ${commission.netReviews},\n`;
  bloco += `      photoBonusPct: ${commission.photoBonusPct},\n`;
  bloco += `      photoBonusAmount: ${commission.photoBonusAmount},\n`;
  bloco += `      writingBonusUnlocked: ${commission.writingBonusUnlocked},\n`;
  bloco += `      writingBonusAmount: ${commission.writingBonusAmount},\n`;
  bloco += `      writingPct: ${commission.writingPct},\n`;
  bloco += `      bonusLocked: ${commission.bonusLocked},\n`;
  bloco += `      tierBonusAmount: ${commission.tierBonusAmount},\n`;
  bloco += `    },\n`;
} else {
  bloco += `    commission: null,\n`;
}
bloco += `  },\n`;

let seedNovo = seedTxt;
if (existe) {
  const ib = seedNovo.indexOf(`\n  ${q(chave)}: {`);
  const fb = seedNovo.indexOf('\n  },\n', ib);
  seedNovo = seedNovo.slice(0, ib + 1) + seedNovo.slice(fb + '\n  },\n'.length);
}
// insere na posição cronológica
const depois = Object.keys(SEED).filter(k => k > chave).sort()[0];
if (depois) {
  const pos = seedNovo.indexOf(`\n  ${q(depois)}: {`);
  seedNovo = seedNovo.slice(0, pos + 1) + bloco + seedNovo.slice(pos + 1);
} else {
  seedNovo = seedNovo.slice(0, seedNovo.lastIndexOf('}')) + bloco + '}';
}
vm.runInNewContext('(' + seedNovo + ')'); // garante que o resultado continua válido
html = html.slice(0, ini + 'const SEED = '.length) + seedNovo + html.slice(fim + 2);
fs.writeFileSync(htmlPath, html.replace(/\n/g, EOL), 'utf8');
console.log(`\nOK: aba ${rotulo} ${existe ? 'substituída' : 'adicionada'} no index.html\n`);
