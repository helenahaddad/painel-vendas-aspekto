---
description: Fecha o mês no Painel de Vendas do CS a partir do vendas_cs_AAAA-MM.csv da pasta e publica no GitHub (com confirmação)
argument-hint: [vendas_cs_AAAA-MM.csv opcional]
---

Você vai fazer o fechamento mensal do Painel de Vendas do CS. A usuária (Helena) não é programadora: fale em
português simples, explique cada etapa em poucas linhas e **só avance quando ela confirmar** nos pontos marcados
com ⏸. Leia o `CLAUDE.md` antes de começar: ele tem as regras de negócio.

Observações técnicas (não precisa explicar para ela):
- O Git está em `%LOCALAPPDATA%\Programs\Git\cmd\git.exe`. No PowerShell desta sessão, comece os comandos com
  `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User');`
  para o `git` ser encontrado.
- A pasta fica num servidor de rede (`Z:` = `\\10.10.10.12\aspekto-share`); a exceção `safe.directory` já está configurada.

## 1. Atualizar e achar o CSV
1. Rode `git pull --ff-only origin main` para pegar a versão publicada mais recente. Se falhar, pare e explique.
2. Arquivo CSV: use `$ARGUMENTS` se ela informou um. Senão, procure `vendas_cs_AAAA-MM.csv` na pasta e use o
   do mês que **ainda não tem aba** no painel (o mês está no nome do arquivo). Se houver mais de um candidato, ou
   nenhum, pergunte qual usar. Arquivos em outro formato (ex.: o antigo `consulta novembro.csv`) não servem: o
   script recusa e diz quais colunas faltam.

## 2. Simular e conferir (passo 5)
1. Rode `node scripts/fechar-mes.js "<csv>" --simular`.
2. Mostre a ela: número de vendas (linhas com `primeira_linha_da_venda = sim`), faturamento, e as vendas por
   pessoa da coluna `cs_da_venda` (o script avisa se alguém do CS — Helena, Emanuelly, Rebeca — não apareceu, ou
   se aparecer alguém de fora do CS).
3. Se o script mostrar "ATENÇÃO — conferências do arquivo" (venda sem ou com mais de uma linha "sim", soma do
   `valor_com_desconto_rateado` diferente do `valor_total_venda`, mês do nome diferente do mês das vendas),
   explique cada aviso em linguagem simples. Não corrija o CSV por conta própria.
4. Se aparecer "categoria_painel desconhecida", mostre qual é e pergunte se ela deve virar uma categoria nova ou
   ser tratada como uma existente. Ajuste o mapa `CATEGORIAS` de `scripts/fechar-mes.js` e simule de novo.
5. ⏸ Peça confirmação antes de seguir.

## 3. Avaliações do Google (passo 6)
1. Ofereça ler os números no painel de avaliações (https://helenahaddad.github.io/avaliacoes-aspekto/) com o
   navegador do app: unidade "Todas", datas do 1º ao último dia do mês do CSV. Pegue "5★ líquidas",
   "% com foto" e "% com comentário" (escrita).
2. Avise se os dados parecerem incompletos (poucas avaliações, nenhuma depois de certo dia, duplicadas).
3. ⏸ Pergunte se ela confirma esses três números, prefere informar outros, ou deixar a comissão **Pendente**.

## 4. Gravar e conferir (passo 7)
1. Com números: `node scripts/fechar-mes.js "vendas_cs_AAAA-MM.csv" --avaliacoes N --foto P --escrita P`
   Sem números: `node scripts/fechar-mes.js "vendas_cs_AAAA-MM.csv"` (comissão fica "Pendente").
   Se a aba do mês já existir e ela quiser refazer, acrescente `--substituir`.
2. Confira com `git diff --stat` que só o `index.html` mudou (além de ajustes no script, se houve).
3. Abra o painel local com `preview_start` (configuração "painel" do `.claude/launch.json`), clique na aba do mês
   novo e mostre o painel (`show_pane` "preview"). Confira também que a aba do mês anterior continua igual.
4. Mostre um resumo em tabela: faturamento (e variação), ticket médio, nº de procedimentos, Limpeza/Arcada/HOF
   versus meta e mês anterior, cada procedimento, e a comissão detalhada (faixa, %, bônus, total).
5. ⏸ Pergunte se pode publicar. Não publique sem um "pode publicar" (ou equivalente claro) dela.

## 5. Publicar (passo 8)
1. `git add index.html` (e `scripts/fechar-mes.js` se foi alterado). **Nunca** adicione arquivos `.csv`: eles têm
   nomes de pacientes e o repositório é público.
2. `git commit -m "Fechamento <Mês>/<Ano>"`.
3. `git push origin main`. O login fica salvo no Gerenciador de Credenciais; se o push falhar pedindo login,
   peça para ela rodar no PowerShell e fazer o login no navegador:
   `& "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe" -C 'Z:\Time\CS\painel-vendas' push origin main`
   e leia o terminal dela (read_terminal) para confirmar a linha `main -> main`.
4. Abra https://helenahaddad.github.io/painel-vendas-aspekto/ e confirme que a aba nova aparece
   (o GitHub Pages pode levar 1–2 minutos).
5. Termine com um resumo curto do que foi publicado e lembre-a de que o CSV do mês pode ficar na pasta (não é
   enviado).
