-- Accounts are no longer separated by type: all of them count the same way.
UPDATE accounts SET offbudget = 0;
