# Pendências

Atualizado em 25/12/2026.

## Testar no celular

Só dá para conferir no aparelho, com os dados reais. Fazer backup antes.

- Atualização do banco: parcelas já lançadas efetivadas, categorias vazias ganhando uma subcategoria, faturas e totais.
- Botão "voltar" do Android fechando os seletores e o calendário.
- Seletores e calendário com o teclado aberto e em listas longas.
- Arrastar para reordenar contas, categorias e subcategorias.
- Teclado numérico abrindo sozinho na nova transação.
- Login no Google e backup no Drive.
- Fechar o app logo depois de abrir, várias vezes, e conferir que ele continua abrindo e salvando.
- Parcelamento: editar uma parcela escolhendo "Todas as parcelas" (valor e data).
- Visual das telas alteradas: gráfico de despesas por categoria, os cinco cards novos da tela inicial (livre no mês, resumo dos cartões, parcelas, assinaturas e ritmo de gastos), meses nas faturas, filtros de "Mover transações" e listas de seleção.

## Antes de publicar

- O APK beta usa a chave de testes deste computador (`~/.android/debug.keystore`). Guarde uma cópia: sem ela, não dá para atualizar o app sem desinstalar.
- A publicação vai exigir uma chave própria. Trocar de chave obriga a desinstalar, então será preciso fazer backup, registrar a chave nova no Google Cloud (login e Drive) e restaurar.

## Para decidir antes de publicar

- Fatura em aberto: a tela inicial a mostra como despesa "Não efetivada"; comparação mensal, calendário e saldo do mês a somam como gasto. Os totais batem, a classificação não.
- "Sincronização bancária" nas configurações exige um servidor que o app não tem. Retirar?
- Telas herdadas sem uso claro: regras, agendamentos, tags, transferências recorrentes e os relatórios antigos (patrimônio, crossover, idade do dinheiro etc.). Retirar deixa o app menor.
- Excluir um cartão mantém os lançamentos fixos ligados a ele, e o que estava em aberto sai dos totais. Falta avisar na confirmação.
- A tela Contas repete "Projetado" mesmo quando é igual ao saldo.
- O app consulta o GitHub (`releases/latest`) para avisar de nova versão. Manter essa chamada externa?

## Melhorias conhecidas

- O cartão de Calendário da tela inicial tem um botão dentro de outro. Funciona, mas o navegador avisa no console.

## Decisões tomadas

- Compra com data antiga: o campo Fatura vem na fatura aberta.
- "Aparecer no total" tira o lançamento das somas de receitas e despesas. O saldo da conta, o limite e a fatura do cartão continuam contando.
- Excluir a última subcategoria de uma categoria tira a categoria das listas de seleção.
- Previsão e "Conferir saldo" usam as mesmas contas do saldo da tela inicial: só as que aparecem no total.
- A instituição do cartão é texto livre; o logo aparece quando o nome do banco é reconhecido.
- Nomes repetidos são aceitos em lançamentos fixos, contas, categorias e subcategorias. Renomear uma tag para o nome de outra junta as duas.
- Lançamento fixo não entra nos totais antes de ser efetivado; aparece como projetado nas contas até um mês à frente.
