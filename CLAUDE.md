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
| `scripts/fechar-mes.js` | Lê o CSV do mês e adiciona/substitui a aba no `index.html`. Rode com `--simular` para só ver o resumo. |
| `scripts/servidor-local.js` | Servidor local (http://localhost:5500) para conferir o painel antes de publicar. Usado pela configuração "painel" em `.claude/launch.json`. |
| `.claude/commands/fechar-mes.md` | O comando `/fechar-mes`, que faz o fechamento guiado. |
| `*.csv` | Exportações de vendas. **Nunca vão para o GitHub** (têm nomes de pacientes; o repositório é público) — bloqueados no `.gitignore`. |

## Passo a passo mensal

1. Coloque o CSV do mês nesta pasta (`Z:\Time\CS\painel-vendas`).
2. No Claude Code, digite **`/fechar-mes`**.
3. Confirme os nomes do CS encontrados, os números das avaliações do Google (ou deixe "Pendente"), confira o painel
   que abre no navegador e diga **"pode publicar"**.

Manualmente (PowerShell, nesta pasta):
```
node scripts/fechar-mes.js "consulta dezembro.csv" --simular
node scripts/fechar-mes.js "consulta dezembro.csv" --avaliacoes 52 --foto 30 --escrita 75
git add index.html; git commit -m "Fechamento Dezembro/2026"; git push origin main
```
Para refazer um mês já publicado, acrescente `--substituir`.

## Como o CSV é lido

- Separador `;`, colunas: `venda; aprovada_em; unidade; prontuario; paciente; procedimento; quantidade; valor_item; valor_total_venda; vendedor; sdr`. Decimais com ponto (`29.9`).
- Cada procedimento é uma linha; **cada venda soma uma única vez** pelo número em `venda`, usando `valor_total_venda`.
- **Venda do CS** = alguém do CS aparece na coluna `vendedor` **ou** na coluna `sdr` (decidido pela Helena em 04/12/2026).
  Time de CS: **Helena, Emanuelly (Queiroz), Rebeca (Carvalho)** — lista `CS_NOMES` no script.
- Itens com valor R$ 0 (vouchers, protetor bucal brinde) **não contam** em quantidade nem metas.
- Quando a venda tem desconto, o `valor_total_venda` é dividido entre os itens na proporção do `valor_item`.
- HOF (Botox, Ácido Hialurônico, Fios, Hialuronidase) conta **pacientes distintos** (`prontuario`); os demais somam `quantidade`.
- A tradução procedimento → categoria fica na lista `CATEGORIAS` do script. Procedimento desconhecido entra com o
  próprio nome e o script avisa.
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
