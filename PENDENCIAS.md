# Pendências

Atualizado em 25/12/2026.

## Emulador

Este PC tem o emulador "MyFinances" (Android 16). Para abrir: `& "$env:ANDROID_HOME\emulator\emulator.exe" -avd MyFinances`. Para instalar o app: `& "$env:ANDROID_HOME\platform-tools\adb.exe" install -r packages\mobile-client\android\app\build\outputs\apk\beta\app-beta.apk`.

- A barra de status e a barra de navegação aparecem brancas sobre o tema escuro (visto no emulador). Falta corrigir.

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
- Marcar e desmarcar "efetivada" num lançamento fixo e numa transferência, e conferir a mesma situação em Transações, Planejamento, Lançamentos fixos e tela inicial.
- Backup com o app fechado: sincronizar agora, alterar um lançamento, fechar o app e conferir no Drive depois do próximo horário (0h, 6h, 12h ou 18h). Repetir sem internet.
- Login no Google (agora sempre pergunta a conta) e backup no Drive.
- Login Microsoft e backup no OneDrive, depois de configurar o ID: entrar, sincronizar, restaurar e enviar com o app fechado.
- Sair mantendo os dados e sair apagando os dados; entrar com outra conta e conferir que os dados não se misturam.
- Trocar de Google para OneDrive e voltar.
- Fechar o app logo depois de abrir, várias vezes, e conferir que ele continua abrindo e salvando.
- Parcelamento: editar uma parcela escolhendo "Todas as parcelas" (valor e data).
- Visual das telas alteradas: gráfico de despesas por categoria, os cinco cards novos da tela inicial (livre no mês, resumo dos cartões, parcelas, assinaturas e ritmo de gastos), meses nas faturas, filtros de "Mover transações" e listas de seleção.

## Falta configurar

- ID do aplicativo Microsoft: sem ele o botão "Entrar com Microsoft" fica desativado. Passos em `packages/mobile-client/docs/MICROSOFT_ONEDRIVE_SETUP.md`.

## Publicação

- Decidido manter a chave atual (`~/.android/debug.keystore`, válida até 2056). Serve para distribuir o APK direto. **Guarde uma cópia**: sem ela, não dá para atualizar o app sem desinstalar.
- A Google Play recusa app assinado com chave de depuração. Publicar na loja exigiria trocar a chave: backup, desinstalar, registrar a chave nova no Google Cloud (login e Drive) e restaurar.

## Ícone

- Redesenhado em vetor (`packages/mobile-client/assets/icon.svg`) a partir da arte recebida, que tinha 203x190 px. Conferir no celular.
- Se o nome na tela de permissão do Google ainda for "My Finances", trocar no Google Cloud.

## Para analisar depois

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
- Fatura em aberto é "não efetivada": entra na comparação mensal e no calendário no mês do vencimento.
- Telas herdadas sem uso (regras, agendamentos e relatórios antigos) foram retiradas. Os lançamentos fixos continuam usando o motor de agendamentos.
- O app não consulta o GitHub para avisar de versão nova.
- Um só nome para o que ainda não aconteceu: "Não efetivada". "Projetado" fica só no saldo previsto das contas, mesmo quando é igual ao saldo atual.
- A situação de um lançamento é a mesma em todas as telas. Os dois lados de uma transferência são efetivados ou desmarcados juntos (transferências já gravadas com lados diferentes se acertam na próxima alteração).
- As telas de usuários e permissões foram retiradas.
- "Fatura passada" é a última fechada, paga ou não; "Fatura atual" é a aberta.
- A tela inicial tem um só cartão de lançamentos fixos, com todos os do mês e a situação de cada um.
- Mensagem de erro sempre diz o que era esperado e o que aconteceu, e fica na tela até ser fechada.
