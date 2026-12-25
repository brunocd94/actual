import * as db from '#server/db';

// Names the transactions and categories created by manual adjustments.
export const ADJUSTMENT_NAME = 'Ajuste';

// Finds the "Ajuste" category of expenses or of incomes, creating it on the
// first use.
export async function getAdjustmentCategoryId(isIncome = false) {
  const kind = isIncome ? 1 : 0;
  const category = await db.first<{ id: string }>(
    `SELECT id FROM categories
     WHERE tombstone = 0 AND is_income = ? AND LOWER(name) = LOWER(?)`,
    [kind, ADJUSTMENT_NAME],
  );
  if (category) {
    return category.id;
  }

  // An income category joins the existing income group; an expense one gets a
  // group of its own.
  const group = await db.first<{ id: string }>(
    isIncome
      ? `SELECT id FROM category_groups
         WHERE tombstone = 0 AND is_income = 1 ORDER BY sort_order, id`
      : `SELECT id FROM category_groups
         WHERE tombstone = 0 AND is_income = 0 AND LOWER(name) = LOWER(?)`,
    isIncome ? [] : [ADJUSTMENT_NAME],
  );
  const groupId =
    group?.id ??
    (await db.insertCategoryGroup({
      name: isIncome ? `${ADJUSTMENT_NAME}s` : ADJUSTMENT_NAME,
      is_income: kind,
    }));
  return db.insertCategory({
    name: ADJUSTMENT_NAME,
    cat_group: groupId,
    is_income: kind,
  });
}
