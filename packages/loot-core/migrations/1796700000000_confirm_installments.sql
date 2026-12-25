-- The instalments of a confirmed purchase are all confirmed.
UPDATE transactions SET cleared = 1
WHERE cleared = 0
  AND notes LIKE '%[installment:%'
  AND EXISTS (
    SELECT 1 FROM transactions AS first
    WHERE first.tombstone = 0
      AND first.cleared = 1
      AND instr(
        first.notes,
        substr(
          transactions.notes,
          instr(transactions.notes, '[installment:'),
          13 + instr(
            substr(
              transactions.notes,
              instr(transactions.notes, '[installment:') + 13
            ),
            ':'
          )
        ) || '1/'
      ) > 0
  );

-- Spending now counts only confirmed entries, so cached totals are rebuilt.
DELETE FROM kvcache;
DELETE FROM kvcache_key;
