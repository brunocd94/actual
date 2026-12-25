# Pendências

Atualizado em 25/12/2026.

## Testar no celular

Só dá para conferir no aparelho, com os dados reais. Fazer backup antes.

- Atualização do banco: parcelas já lançadas efetivadas, categorias vazias ganhando uma subcategoria, faturas e totais.
- Botão "voltar" do Android fechando os seletores e o calendário.
- Seletores e calendário com o teclado aberto e em listas longas.
- Arrastar para reordenar contas, categorias e subcategorias.
- Teclado numérico abrindo sozinho na nova transação.
- Arrastar a tela principal para baixo para atualizar.
- Tocar em receitas, despesas e nas faturas da tela principal.
- Efetivar um lançamento não efetivado (conta e cartão) e conferir que ele não aparece duas vezes.
- Backup automático nos horários e a nova tentativa 30 minutos depois de uma falha.
- Login no Google e backup no Drive.
- Fechar o app logo depois de abrir, várias vezes, e conferir que ele continua abrindo e salvando.
- Parcelamento: editar uma parcela escolhendo "Todas as parcelas" (valor e data).
- Visual das telas alteradas: gráfico de despesas por categoria, os cinco cards novos da tela inicial (livre no mês, resumo dos cartões, parcelas, assinaturas e ritmo de gastos), meses nas faturas, filtros de "Mover transações" e listas de seleção.

## Publicação

- Decidido manter a chave atual (`~/.android/debug.keystore`, válida até 2056). Serve para distribuir o APK direto. **Guarde uma cópia**: sem ela, não dá para atualizar o app sem desinstalar.
- A Google Play recusa app assinado com chave de depuração. Publicar na loja exigiria trocar a chave: backup, desinstalar, registrar a chave nova no Google Cloud (login e Drive) e restaurar.

## Para decidir

- A tela Contas repete "Projetado" mesmo quando é igual ao saldo.
- As telas de usuários e permissões (herdadas) só funcionam com um servidor que o app não tem. Retirar?

## Ícone

- A arte recebida partiu de uma imagem de 203x190 px: fica sem nitidez em tamanhos grandes. Se houver o logo em vetor ou em alta resolução, trocar `packages/mobile-client/assets/icon.png` e rodar `yarn icons`.
- Se o nome na tela de permissão do Google ainda for "My Finances", trocar no Google Cloud.

## Para analisar depois

- Backup no Drive com o app fechado: hoje os horários (0h, 6h, 12h, 18h) só valem com o app vivo, e o horário perdido é feito ao voltar. Rodar com o app fechado exige uma tarefa nativa do Android (WorkManager) com exportação do banco e envio ao Drive em Java.
- Conexão com bancos por Open Finance através de um terceiro gratuito. A "Sincronização bancária" das configurações fica até lá.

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
- Fatura em aberto é "não efetivada": na comparação mensal e no calendário aparece como projeção, no mês do vencimento.
- Telas herdadas sem uso (regras, agendamentos e relatórios antigos) foram retiradas. Os lançamentos fixos continuam usando o motor de agendamentos.
- O app não consulta o GitHub para avisar de versão nova.
- Dois nomes para o que não está efetivado: "Não efetivada" (o lançamento existe) e "Projeção" (valor calculado).
- "Fatura passada" é a última fechada, paga ou não; "Fatura atual" é a aberta.
- A tela inicial tem um só cartão de lançamentos fixos, com todos os do mês e a situação de cada um.
- Mensagem de erro sempre diz o que era esperado e o que aconteceu, e fica na tela até ser fechada.
