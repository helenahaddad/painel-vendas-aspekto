# Painel de Vendas — CS (Clínica Aspekto)

Painel com o faturamento, as metas e a comissão do time de CS, mês a mês.
Publicado em **https://helenahaddad.github.io/painel-vendas-aspekto/** (GitHub Pages do repositório
`helenahaddad/painel-vendas-aspekto`, branch `main`).

A responsável é a Helena, que **não é programadora** e usa Windows: explique em português simples, um passo de cada
vez, e peça confirmação antes de gravar, publicar ou mudar regras.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | O painel inteiro (página única). Os dados de cada mês ficam no objeto `SEED`, um bloco por mês (`'2026-11': {...}`). As abas, gráficos e comparações são montados a partir dele. |
| `scripts/fechar-mes.js` | Lê o `vendas_cs_AAAA-MM.csv` do mês e adiciona/substitui a aba no `index.html`. Rode com `--simular` para só ver o resumo. |
| `scripts/servidor-local.js` | Servidor local (http://localhost:5500) para conferir o painel antes de publicar. Usado pela configuração "painel" em `.claude/launch.json`. |
| `.claude/commands/fechar-mes.md` | O comando `/fechar-mes`, que faz o fechamento guiado. |
| `*.csv` | Exportações de vendas. **Nunca vão para o GitHub** (têm nomes de pacientes; o repositório é público) — bloqueados no `.gitignore`. |

## Passo a passo mensal

1. Coloque o arquivo do mês, **`vendas_cs_AAAA-MM.csv`** (ex.: `vendas_cs_2026-12.csv`), nesta pasta
   (`Z:\Time\CS\painel-vendas`).
2. No Claude Code, digite **`/fechar-mes`**.
3. Confirme as vendas por pessoa do CS, os números das avaliações do Google (ou deixe "Pendente"), confira o painel
   que abre no navegador e diga **"pode publicar"**.

Manualmente (PowerShell, nesta pasta):
```
node scripts/fechar-mes.js "vendas_cs_2026-12.csv" --simular
node scripts/fechar-mes.js "vendas_cs_2026-12.csv" --avaliacoes 52 --foto 30 --escrita 75
git add index.html; git commit -m "Fechamento Dezembro/2026"; git push origin main
```
Para refazer um mês já publicado, acrescente `--substituir`.

## Fonte dos dados: `vendas_cs_AAAA-MM.csv`

Desde dezembro/2026 (decisão da Helena) a fonte do painel é o arquivo **`vendas_cs_AAAA-MM.csv`**, que já vem só
com as vendas do CS, **uma linha por procedimento**.

- Separador `;`, decimais com vírgula (`1215,00`). Colunas: `venda; data_aprovacao; paciente; prontuario; unidade;
  vendedor; sdr; cs_da_venda; procedimento; categoria_painel; dentes; quantidade; valor_tabela;
  valor_com_desconto_rateado; valor_total_venda; primeira_linha_da_venda`.
- **Faturamento** = soma de `valor_total_venda` só nas linhas com `primeira_linha_da_venda = sim`
  (cada venda conta uma única vez).
- **Valor de cada procedimento** = `valor_com_desconto_rateado` (o desconto da venda já vem dividido).
- **Metas e gráficos** usam a coluna `categoria_painel` (Arcada, Limpeza, HOF, Placa de Bruxismo,
  Coroa de Cerâmica (E.Max), Outros…). O mapa `CATEGORIAS` do script liga cada valor à chave usada no painel
  (`arcada`, `limpeza`, `hof`, `placa`, `coroa`, `outros`). Categoria nova entra com o próprio nome e o script avisa.
- **Quantidade:** cada linha conta 1 (1 arcada, 1 limpeza, 1 coroa). A coluna `quantidade` **não** é usada,
  porque nela uma arcada vem como 10 (dentes) e um plano de assinatura como 9 (meses).
  HOF conta **pacientes distintos** (`prontuario`).
- Linhas com valor R$ 0 (vouchers, protetor bucal brinde) **não contam** em quantidade nem metas.
- `cs_da_venda` diz de quem é a venda (Helena, Emanuelly Queiroz, Rebeca Carvalho — lista `CS_NOMES`). O script
  avisa se aparecer alguém de fora do CS ou se alguém do CS não aparecer.
- O script confere cada venda: exatamente uma linha "sim", mesmo `valor_total_venda` em todas as linhas, e soma do
  rateado igual ao total. Diferenças aparecem como "ATENÇÃO — conferências do arquivo".

Conferência feita em 04/12/2026 com `vendas_cs_2026-10.csv`: 19 vendas, R$ 14.234,10, Limpeza 8, Arcada 2, HOF 1,
18 procedimentos e ticket médio R$ 790,78 — igual ao que já estava no painel. A única diferença é que Núcleo,
Clareamento e Plano de Assinatura passam a aparecer juntos como "Outros".

Meses até novembro/2026 foram feitos a partir do relatório antigo (`consulta <mês>.csv`, com colunas `vendedor`/`sdr`
e venda do CS = alguém do CS como vendedor **ou** SDR). O script atual não lê mais esse formato.
## Painel

- No painel, os quadradinhos de "Procedimentos vendidos" mostram só Limpeza, Arcada, HOF e Placa
  (`CARD_INCLUDE` no `index.html`); todo o resto aparece no faturamento e no gráfico de pizza.

## Metas de vendas (por mês)

| Limpeza | Arcada | HOF |
|---|---|---|
| 100 | 10 | 3 pacientes |

## Regras de comissão

Fonte oficial: documento "Política de Remuneração – Equipe de CS"
(https://docs.google.com/document/d/18RsiUWgNKtxobasXfvqpSoM04Xp-54CmKqG0igBHJcY).

- **Comissão cheia = 3% do faturamento do CS no mês.**
- O percentual recebido depende das **avaliações 5★ líquidas** no Google do mês:
  cada avaliação de 1★ ou 2★ **anula 2** avaliações de 5★.

| Faixa | 5★ líquidas | Recebe | Bônus fixo |
|---|---|---|---|
| Meta 1 | até 45 | 30% | — |
| Meta 2 | 46 a 75 | 50% | + R$ 100 |
| Meta 3 | 76 a 105 | 70% | + R$ 100 |
| Meta 4 | acima de 105 | 100% | + R$ 100 |

- **Bônus de foto:** + R$ 20 a cada 10% **completos** das avaliações válidas com foto (25% → R$ 40),
  **teto de R$ 100** (confirmado pela Helena em 04/12/2026).
- **Bônus de escrita:** + R$ 100 se **mais de 60%** das avaliações válidas têm comentário escrito.
- Os bônus de foto e escrita somam entre si e com o bônus fixo da faixa.
- **Regra nova, desde 05/10/2026:** os bônus de foto e escrita **só valem a partir da Meta 2**
  (na Meta 1 aparecem como "bloqueado" no painel). Aplicada a outubro inteiro em diante.
- Sem os números das avaliações, a comissão do mês fica **"Pendente"** (`commission: null`).

Os números das avaliações vêm do painel https://helenahaddad.github.io/avaliacoes-aspekto/ (unidade "Todas",
período do 1º ao último dia do mês). Em novembro/2026 ele só tinha avaliações até 04/11 — vale conferir se a
captura está completa antes de usar.

## Ambiente (Windows)

- Git instalado em `%LOCALAPPDATA%\Programs\Git` (via winget); login no GitHub salvo no Gerenciador de Credenciais.
  Em shells abertos antes da instalação, o `git` pode não estar no PATH — recarregue o PATH ou use o caminho completo.
- A pasta `Z:` é um compartilhamento de rede (`\\10.10.10.12\aspekto-share`); foi adicionada uma exceção
  `safe.directory` no Git só para ela.
- Node.js está instalado (o script usa só Node, sem dependências).
- `index.html` usa quebras de linha CRLF; o script preserva o formato.
- O `window.storage` usado em `loadAllMonths` não existe fora do Claude; no GitHub Pages o painel cai no `SEED`
  (o erro "seed upsert failed" no console é esperado).
