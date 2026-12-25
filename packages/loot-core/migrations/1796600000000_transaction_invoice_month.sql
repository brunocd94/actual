-- The card invoice a purchase was put in, when it is not the one of its date.
ALTER TABLE transactions ADD COLUMN invoice_month TEXT DEFAULT NULL;
