# Pendências

Atualizado em 25/12/2026.

## Testar no celular

- Atualização do banco de dados com os dados reais (fatura da compra e fim dos tipos de conta). Fazer backup antes.
- Botão "voltar" do Android fechando os novos seletores e o calendário. Só dá para testar no aparelho.
- Seletores e calendário com o teclado aberto e em listas longas.
- Arrastar para reordenar contas, categorias e subcategorias.
- Teclado numérico abrindo sozinho na nova transação.
- Login no Google e backup no Drive.

## Decidir

- **Parcelas futuras nas faturas.** O limite usado já conta todas. A fatura de um mês futuro na tela de cartões ainda só soma cada parcela quando a data dela chega.
- **Compra com data antiga.** O campo Fatura vem na fatura aberta. A alternativa é vir na fatura da própria data.
- **Tags digitadas na descrição.** O campo Tags só aceita as cadastradas, mas um `#texto` escrito na descrição ou nas notas ainda vira tag.

## Melhorias conhecidas

- Há um botão dentro de outro no campo de valor das linhas de divisão ou similar (`FocusableAmountInput.tsx`). O app funciona; o navegador só avisa no console.
- Em inglês, o botão "Manual adjustment" fica cortado na tela de cartões.
