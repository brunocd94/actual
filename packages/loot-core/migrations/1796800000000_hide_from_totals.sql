-- Entries the user leaves out of income and expense totals.
ALTER TABLE transactions ADD COLUMN hide_from_totals INTEGER DEFAULT 0;

-- Categories created without a subcategory could not be chosen anywhere.
INSERT INTO categories (id, name, is_income, cat_group, sort_order, tombstone, hidden)
SELECT lower(hex(randomblob(16))), g.name, g.is_income, g.id, 16384, 0, 0
FROM category_groups g
WHERE g.tombstone = 0
  AND NOT EXISTS (
    SELECT 1 FROM categories c WHERE c.cat_group = g.id AND c.tombstone = 0
  );

INSERT INTO category_mapping (id, transferId)
SELECT c.id, c.id FROM categories c
WHERE NOT EXISTS (SELECT 1 FROM category_mapping m WHERE m.id = c.id);

-- Totals changed, so the cached ones are rebuilt.
DELETE FROM kvcache;
DELETE FROM kvcache_key;
