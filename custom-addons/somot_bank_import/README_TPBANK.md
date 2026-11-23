# TPBank VND PDF import

Use the existing Head Office TPBank — VND journal (code TPB), Import button.
The supported source is a text-based bilingual TPBank ACCOUNT STATEMENT PDF,
with date/time, bank reference, description, Debit/Credit and running Balance.
No spreadsheet mapping is required. Scanned, encrypted or changed/ambiguous
layouts are rejected instead of guessed. Source PDF is attached by native OCA.

Debit is money out (negative), Credit is money in (positive). Amounts are whole
VND. Period, every running balance, debit/credit totals, beginning and closing
balances must agree. Wrapped descriptions are retained. Duplicate IDs use the
source account and bank reference, scoped by the native journal import ID.
Conflicting repeated references are rejected. Imports do not reconcile or
classify expenses automatically, and do not create counterpart contacts.

The configured bank account preserves the actual account holder name. The user
confirmed that this personal account is tracked at HO; it is not represented
as legally owned in the company's name. Do not invent an exchange rate:
HO's company currency is PHP, so a reviewed VND rate effective on or before the
statement start is required. No PDF transactions were imported into the live
DB during deployment. Native wizard imports were tested in the isolated QA DB.
