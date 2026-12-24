// Opens the app in a phone-sized browser window and creates a budget filled with
// random accounts, cards and transactions, for manual testing.
//
//   yarn start                          (in another terminal)
//   node scripts/seed-test-data.cjs
//
// Options: --open      only open the window, keeping the data already there
//          --seed=123  repeat the same random data
//
// The data stays in the browser profile ~/.my-finances-test-profile.
const { createRequire } = require('node:module');
const os = require('node:os');
const path = require('node:path');

const { chromium, devices } = createRequire(
  path.join(__dirname, '../packages/mobile-ui/package.json'),
)('@playwright/test');

const url = process.env.APP_URL ?? 'http://localhost:3001';
const openOnly = process.argv.includes('--open');
const seedArg = process.argv.find(arg => arg.startsWith('--seed='));
const seed = seedArg
  ? Number(seedArg.slice('--seed='.length))
  : Math.floor(Math.random() * 1e9);

// Runs inside the app.
async function createData(seed) {
  let state = seed >>> 0;
  function random() {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const between = (min, max) => min + Math.floor(random() * (max - min + 1));
  const pick = list => list[between(0, list.length - 1)];
  const money = (min, max) => between(min * 100, max * 100);

  const pad = n => String(n).padStart(2, '0');
  const iso = date =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const now = new Date();
  const dayOf = (monthOffset, day) =>
    iso(new Date(now.getFullYear(), now.getMonth() + monthOffset, day));

  await window.$send('create-budget', {
    budgetName: 'Massa de testes',
    avoidUpload: true,
  });

  const groups = {
    Moradia: ['Aluguel', 'Energia', 'Água', 'Internet'],
    Alimentação: ['Mercado', 'Restaurante', 'Padaria'],
    Transporte: ['Combustível', 'Aplicativo'],
    'Dia a dia': ['Farmácia', 'Lazer', 'Roupas', 'Presentes'],
  };
  // Replace the default categories with ones in Portuguese.
  const defaults = await window.$send('get-categories');
  let incomeGroup;
  for (const group of defaults.grouped) {
    if (group.is_income) {
      incomeGroup = group.id;
    } else {
      await window.$send('category-group-delete', { id: group.id });
    }
  }

  const categories = {};
  for (const [group, names] of Object.entries(groups)) {
    const groupId = await window.$send('category-group-create', {
      name: group,
    });
    for (const name of names) {
      categories[name] = await window.$send('category-create', {
        name,
        groupId,
      });
    }
  }
  for (const name of ['Salário', 'Extras']) {
    categories[name] = await window.$send('category-create', {
      name,
      groupId: incomeGroup,
      isIncome: true,
    });
  }

  const accounts = {};
  for (const [name, offBudget, balance] of [
    ['Conta corrente', false, money(9000, 15000)],
    ['Poupança', false, money(3000, 25000)],
    ['Carteira', false, money(50, 400)],
    ['Investimentos', true, money(10000, 120000)],
  ]) {
    accounts[name] = await window.$send('account-create', {
      name,
      offBudget,
      // This one is in reais, not in cents.
      balance: balance / 100,
    });
  }

  const cards = {};
  for (const [name, closingDay, dueDay] of [
    ['Cartão Azul', 3, 10],
    ['Cartão Roxo', 20, 28],
  ]) {
    await window.$send('credit-card-create', {
      name,
      accountId: accounts['Conta corrente'],
      limitAmount: money(3000, 12000),
      closingDay,
      dueDay,
    });
  }
  for (const card of await window.$send('credit-cards-get')) {
    cards[card.name] = card.card_account_id;
  }

  const spending = [
    ['Mercado', ['Compra do mês', 'Feira', 'Supermercado Central'], 35, 650],
    ['Restaurante', ['Almoço', 'Jantar fora', 'Lanche'], 18, 220],
    ['Padaria', ['Padaria Trigo Bom', 'Café da manhã'], 6, 60],
    ['Combustível', ['Posto Avenida'], 80, 320],
    ['Aplicativo', ['Corrida de aplicativo'], 9, 75],
    ['Farmácia', ['Farmácia Vida'], 12, 180],
    ['Lazer', ['Cinema', 'Streaming', 'Passeio de fim de semana'], 20, 260],
    ['Roupas', ['Loja de roupas', 'Calçados'], 60, 480],
    ['Presentes', ['Presente de aniversário'], 30, 250],
  ];
  const paying = [
    accounts['Conta corrente'],
    accounts['Conta corrente'],
    accounts['Carteira'],
    cards['Cartão Azul'],
    cards['Cartão Roxo'],
  ];
  const today = iso(now);
  const added = [];
  function add(transaction) {
    if (transaction.date > today) return;
    added.push({
      id: crypto.randomUUID(),
      cleared: random() < 0.8,
      ...transaction,
    });
  }

  for (let month = -5; month <= 0; month++) {
    add({
      account: accounts['Conta corrente'],
      date: dayOf(month, 5),
      amount: money(6500, 7500),
      category: categories['Salário'],
      notes: 'Salário',
    });
    if (random() < 0.5) {
      add({
        account: accounts['Conta corrente'],
        date: dayOf(month, between(8, 27)),
        amount: money(150, 1800),
        category: categories['Extras'],
        notes: pick(['Trabalho extra', 'Venda de usado', 'Reembolso']),
      });
    }
    for (const [category, description, day, min, max] of [
      ['Aluguel', 'Aluguel', 8, 1800, 1800],
      ['Energia', 'Conta de energia', 12, 110, 290],
      ['Água', 'Conta de água', 14, 60, 130],
      ['Internet', 'Internet residencial', 16, 120, 120],
    ]) {
      add({
        account: accounts['Conta corrente'],
        date: dayOf(month, day),
        amount: -money(min, max),
        category: categories[category],
        notes: description,
      });
    }
    for (let i = between(28, 45); i > 0; i--) {
      const [category, descriptions, min, max] = pick(spending);
      add({
        account: pick(paying),
        date: dayOf(month, between(1, 28)),
        amount: -money(min, max),
        category: categories[category],
        notes: `${pick(descriptions)}${random() < 0.15 ? ' #viagem' : ''}`,
      });
    }
  }

  // Things for the inconsistencies screen to find.
  const duplicate = {
    account: accounts['Conta corrente'],
    date: today,
    amount: -money(40, 90),
    category: categories['Restaurante'],
    notes: 'Jantar repetido',
  };
  add(duplicate);
  add({ ...duplicate });
  add({
    account: accounts['Conta corrente'],
    date: today,
    amount: -money(20, 80),
    notes: 'Compra sem categoria',
  });
  add({
    account: accounts['Conta corrente'],
    date: today,
    amount: -money(4000, 5000),
    category: categories['Padaria'],
    notes: 'Padaria Trigo Bom',
  });

  await window.$send('transactions-batch-update', {
    added,
    learnCategories: false,
  });

  // Opening balances are dated before the first entry.
  const opening = await window.$query(
    window
      .$q('transactions')
      .filter({ starting_balance_flag: true })
      .select('id'),
  );
  await window.$send('transactions-batch-update', {
    updated: opening.data.map(({ id }) => ({ id, date: dayOf(-5, 1) })),
    learnCategories: false,
  });

  // Transfers from checking to savings.
  const payees = await window.$send('payees-get');
  const toSavings = payees.find(
    payee => payee.transfer_acct === accounts['Poupança'],
  ).id;
  await window.$send('transactions-batch-update', {
    added: [-2, -1, 0]
      .map(month => ({
        id: crypto.randomUUID(),
        account: accounts['Conta corrente'],
        date: dayOf(month, 6),
        amount: -money(300, 900),
        payee: toSavings,
        notes: 'Transferência entre contas',
      }))
      .filter(transaction => transaction.date <= today),
    runTransfers: true,
    learnCategories: false,
  });

  // Pay the old card statements, leaving the latest one of each card overdue.
  const allPayees = await window.$send('payees-get');
  const invoices = await window.$send('credit-card-invoices-get', {});
  const payments = [];
  for (const card of await window.$send('credit-cards-get')) {
    const overdue = invoices
      .filter(
        invoice =>
          invoice.card_id === card.id &&
          invoice.due_date < today &&
          invoice.remaining_amount > 0,
      )
      .sort((a, b) => a.due_date.localeCompare(b.due_date));
    const payee = allPayees.find(
      item => item.transfer_acct === card.card_account_id,
    ).id;
    for (const invoice of overdue.slice(0, -1)) {
      payments.push({
        id: crypto.randomUUID(),
        account: accounts['Conta corrente'],
        date: invoice.due_date,
        amount: -invoice.remaining_amount,
        payee,
        notes: 'Pagamento de fatura',
      });
    }
  }
  await window.$send('transactions-batch-update', {
    added: payments,
    runTransfers: true,
    learnCategories: false,
  });

  // Cash withdrawals keep the wallet from running out.
  const toWallet = allPayees.find(
    payee => payee.transfer_acct === accounts['Carteira'],
  ).id;
  await window.$send('transactions-batch-update', {
    added: [-5, -4, -3, -2, -1, 0]
      .map(month => ({
        id: crypto.randomUUID(),
        account: accounts['Conta corrente'],
        date: dayOf(month, 2),
        amount: -money(1100, 1500),
        payee: toWallet,
        notes: 'Saque',
      }))
      .filter(transaction => transaction.date <= today),
    runTransfers: true,
    learnCategories: false,
  });

  // The receiving side of a transfer is created uncleared.
  const transfers = await window.$query(
    window
      .$q('transactions')
      .filter({ transfer_id: { $ne: null }, cleared: false })
      .select('id'),
  );
  await window.$send('transactions-batch-update', {
    updated: transfers.data.map(({ id }) => ({ id, cleared: true })),
    learnCategories: false,
  });

  const month = today.slice(0, 7);
  for (const names of Object.values(groups)) {
    for (const name of names) {
      await window.$send('budget/budget-amount', {
        month,
        category: categories[name],
        amount: name === 'Aluguel' ? 180000 : between(1, 9) * 10000,
      });
    }
  }

  // Fixed entries, due from a few days ago to a few weeks ahead.
  for (const [name, category, offset, amount] of [
    ['Academia', 'Lazer', -2, money(90, 140)],
    ['Condomínio', 'Aluguel', 0, money(350, 600)],
    ['Plano de saúde', 'Farmácia', 3, money(250, 700)],
    ['Seguro do carro', 'Combustível', 12, money(150, 320)],
  ]) {
    const payee = await window.$send('payee-create', { name });
    await window.$send('schedule/create', {
      schedule: { name, posts_transaction: false },
      category: categories[category],
      conditions: [
        { op: 'is', field: 'payee', value: payee },
        { op: 'is', field: 'account', value: accounts['Conta corrente'] },
        {
          op: 'isapprox',
          field: 'date',
          value: {
            start: iso(
              new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate() + offset,
              ),
            ),
            frequency: 'monthly',
          },
        },
        { op: 'isapprox', field: 'amount', value: -amount },
      ],
    });
  }

  return added.length;
}

async function main() {
  const context = await chromium.launchPersistentContext(
    path.join(os.homedir(), '.my-finances-test-profile'),
    {
      ...devices['Pixel 7'],
      headless: process.env.HEADLESS === 'true',
      locale: 'pt-BR',
    },
  );
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(url, { timeout: 180000 });
  await page.getByRole('button').first().waitFor({ timeout: 180000 });

  if (!openOnly) {
    const count = await page.evaluate(createData, seed);
    await page.reload();
    console.log(`Created ${count} transactions (seed ${seed}).`);
  }

  if (process.env.SHOTS_DIR) {
    await screenshots(page, process.env.SHOTS_DIR);
  }
  if (process.env.HEADLESS === 'true') {
    await context.close();
    return;
  }
  await new Promise(resolve => context.on('close', resolve));
}

async function screenshots(page, directory) {
  await page.getByTestId('home-summary').waitFor({ timeout: 180000 });
  const card = await page.evaluate(async () => {
    const [first] = await window.$send('credit-cards-get');
    return first?.card_account_id;
  });
  const routes = {
    home: '/home',
    accounts: '/accounts',
    transactions: '/accounts/all',
    account: `/accounts/${card}`,
    cards: '/cards',
    budget: '/budget',
    schedules: '/schedules',
    fixed: '/fixed',
    pending: '/pending',
    chart: '/expense-chart',
    balance: '/monthly-balance',
    diagnostics: '/diagnostics',
    move: '/move-transactions',
  };
  for (const [name, route] of Object.entries(routes)) {
    await page.evaluate(next => {
      window.history.pushState({}, '', next);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, route);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(directory, `${name}.png`) });
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
