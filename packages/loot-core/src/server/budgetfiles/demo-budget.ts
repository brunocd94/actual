import { addTransactions } from '#server/accounts/sync';
import * as budgetActions from '#server/budget/actions';
import { runMutator } from '#server/mutators';
import * as sheet from '#server/sheet';
import { batchMessages } from '#server/sync';
import type { Handlers } from '#types/handlers';

const categories = [
  { group: 'Receitas', income: true, names: ['Salário', 'Renda extra'] },
  { group: 'Moradia', names: ['Aluguel', 'Energia', 'Internet'] },
  { group: 'Dia a dia', names: ['Mercado', 'Transporte', 'Restaurantes'] },
  { group: 'Qualidade de vida', names: ['Saúde', 'Lazer', 'Assinaturas'] },
] as const;

const payeeNames = [
  'Empresa Horizonte',
  'Cliente Projeto',
  'Imobiliária Central',
  'Supermercado Avenida',
  'Posto Cidade',
  'Energia Luz',
  'Internet Conecta',
  'Streaming',
  'Restaurante Praça',
  'Farmácia Saúde',
] as const;

function getId(ids: Map<string, string>, name: string): string {
  const id = ids.get(name);
  if (!id) {
    throw new Error(`Missing demo data: ${name}`);
  }
  return id;
}

export async function populateDemoBudget(handlers: Handlers): Promise<void> {
  const categoryIds = new Map<string, string>();
  const payeeIds = new Map<string, string>();
  const accountIds = new Map<string, string>();

  await runMutator(() =>
    batchMessages(async () => {
      for (const group of categories) {
        const isIncome = 'income' in group && group.income;
        const groupId = await handlers['category-group-create']({
          name: group.group,
          isIncome,
          color: '#12bfe8',
          icon: 'wallet',
        });
        for (const name of group.names) {
          categoryIds.set(
            name,
            await handlers['category-create']({ name, groupId, isIncome }),
          );
        }
      }

      for (const name of payeeNames) {
        payeeIds.set(name, await handlers['payee-create']({ name }));
      }

      for (const name of ['Conta corrente', 'Poupança', 'Carteira']) {
        accountIds.set(name, await handlers['account-create']({ name }));
      }
    }),
  );
  const checking = getId(accountIds, 'Conta corrente');
  const savings = getId(accountIds, 'Poupança');
  const wallet = getId(accountIds, 'Carteira');
  const cardId = await runMutator(() =>
    handlers['credit-card-create']({
      name: 'Cartão principal',
      institution: 'Banco Exemplo',
      accountId: checking,
      limitAmount: 600000,
      closingDay: 20,
      dueDay: 5,
    }),
  );
  const card = (await handlers['credit-cards-get']()).find(
    item => item.id === cardId,
  );
  if (!card?.card_account_id) {
    throw new Error('Demo credit card account was not created');
  }
  const cardAccount = card.card_account_id;

  await runMutator(() =>
    batchMessages(async () => {
      for (const tag of [
        { tag: 'casa', color: '#1976D2', description: 'Despesas da casa' },
        { tag: 'alimentacao', color: '#388E3C', description: 'Alimentação' },
        { tag: 'lazer', color: '#7B1FA2', description: 'Lazer e passeios' },
      ]) {
        await handlers['tags-create'](tag);
      }

      const checkingTransactions = [];
      const cardTransactions = [];
      for (let year = 2025; year <= 2030; year++) {
        for (let month = 1; month <= 12; month++) {
          const date = `${year}-${String(month).padStart(2, '0')}`;
          checkingTransactions.push(
            {
              date: `${date}-05`,
              amount: 650000,
              payee: getId(payeeIds, 'Empresa Horizonte'),
              category: getId(categoryIds, 'Salário'),
              cleared: true,
            },
            {
              date: `${date}-18`,
              amount: 120000,
              payee: getId(payeeIds, 'Cliente Projeto'),
              category: getId(categoryIds, 'Renda extra'),
              cleared: false,
            },
            {
              date: `${date}-06`,
              amount: -180000,
              payee: getId(payeeIds, 'Imobiliária Central'),
              category: getId(categoryIds, 'Aluguel'),
              notes: '#casa',
              cleared: true,
            },
            {
              date: `${date}-09`,
              amount: -(50000 + month * 1000),
              payee: getId(payeeIds, 'Supermercado Avenida'),
              category: getId(categoryIds, 'Mercado'),
              notes: '#alimentacao',
              cleared: true,
            },
            {
              date: `${date}-10`,
              amount: -18000,
              payee: getId(payeeIds, 'Posto Cidade'),
              category: getId(categoryIds, 'Transporte'),
              cleared: true,
            },
            {
              date: `${date}-12`,
              amount: -14500,
              payee: getId(payeeIds, 'Energia Luz'),
              category: getId(categoryIds, 'Energia'),
              notes: '#casa',
              cleared: true,
            },
            {
              date: `${date}-22`,
              amount: -12990,
              payee: getId(payeeIds, 'Internet Conecta'),
              category: getId(categoryIds, 'Internet'),
              notes: '#casa',
              cleared: false,
            },
            {
              date: `${date}-25`,
              amount: -3990,
              payee: getId(payeeIds, 'Streaming'),
              category: getId(categoryIds, 'Assinaturas'),
              notes: '#lazer',
              cleared: false,
            },
          );
          cardTransactions.push(
            {
              date: `${date}-11`,
              amount: -18500,
              payee: getId(payeeIds, 'Restaurante Praça'),
              category: getId(categoryIds, 'Restaurantes'),
              notes: '#alimentacao #lazer',
              cleared: true,
            },
            {
              date: `${date}-16`,
              amount: -7600,
              payee: getId(payeeIds, 'Farmácia Saúde'),
              category: getId(categoryIds, 'Saúde'),
              cleared: false,
            },
          );
        }
      }

      await addTransactions(checking, checkingTransactions);
      await addTransactions(cardAccount, cardTransactions);
      await addTransactions(savings, [
        {
          date: '2025-01-01',
          amount: 800000,
          category: getId(categoryIds, 'Renda extra'),
          notes: 'Reserva inicial fictícia',
          cleared: true,
        },
      ]);
      await addTransactions(wallet, [
        {
          date: '2025-01-01',
          amount: 50000,
          category: getId(categoryIds, 'Renda extra'),
          notes: 'Dinheiro inicial fictício',
          cleared: true,
        },
      ]);

      const rule = await handlers['rule-add']({
        stage: null,
        conditionsOp: 'and',
        conditions: [
          {
            field: 'payee',
            op: 'is',
            value: getId(payeeIds, 'Supermercado Avenida'),
          },
        ],
        actions: [
          {
            op: 'set',
            field: 'category',
            value: getId(categoryIds, 'Mercado'),
          },
        ],
      });
      if ('error' in rule) {
        throw new Error('Could not create the demo categorization rule');
      }

      for (const schedule of [
        {
          name: 'Aluguel',
          payee: 'Imobiliária Central',
          day: '06',
          amount: -180000,
        },
        {
          name: 'Internet',
          payee: 'Internet Conecta',
          day: '22',
          amount: -12990,
        },
        {
          name: 'Salário',
          payee: 'Empresa Horizonte',
          day: '05',
          amount: 650000,
        },
      ]) {
        await handlers['schedule/create']({
          schedule: { name: schedule.name, posts_transaction: false },
          conditions: [
            {
              op: 'is',
              field: 'payee',
              value: getId(payeeIds, schedule.payee),
            },
            { op: 'is', field: 'account', value: checking },
            {
              op: 'is',
              field: 'date',
              value: {
                start: `2026-01-${schedule.day}`,
                frequency: 'monthly',
                patterns: [],
                skipWeekend: false,
                weekendSolveMode: 'after',
              },
            },
            { op: 'is', field: 'amount', value: schedule.amount },
          ],
        });
      }

      for (let month = 1; month <= 12; month++) {
        const monthName = `2026-${String(month).padStart(2, '0')}`;
        for (const [name, amount] of [
          ['Aluguel', 180000],
          ['Mercado', 70000],
          ['Transporte', 25000],
          ['Energia', 18000],
          ['Internet', 13000],
          ['Restaurantes', 25000],
          ['Saúde', 15000],
          ['Lazer', 20000],
          ['Assinaturas', 5000],
        ] as const) {
          await budgetActions.setBudget({
            category: getId(categoryIds, name),
            month: monthName,
            amount,
          });
        }
      }
    }),
  );
  await sheet.waitOnSpreadsheet();
}
