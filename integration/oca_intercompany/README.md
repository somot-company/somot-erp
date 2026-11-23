# SO MOT OCA intercompany integration

Installed on 2026-11-05 (Asia/Manila).
Source: https://github.com/OCA/multi-company/tree/19.0
Pinned commit: 695d847c05ada777064eff8ef42e57697bbd9b10
License: AGPL-3; upstream source and licenses retained unchanged.

## Installed addons
- purchase_sale_inter_company 19.0.1.0.1
- account_invoice_inter_company 19.0.1.0.5 (required dependency)

## Active configuration
- Central Warehouse: create sales orders from purchase orders enabled.
- Intercompany sale user: existing Administrator.
- Auto-confirm sales orders disabled; Central Warehouse reviews each quotation.
- Intercompany invoicing and auto-posting disabled for all seven existing company/branch records.
- Company hierarchy and stock warehouse definitions unchanged.

## Operator workflow
1. Select the requesting restaurant branch as the active company.
2. Purchase > Requests for Quotation: choose So Mot - Central Warehouse as vendor.
3. Set Deliver To to that branch's Receipts operation; select shared products and quantities.
4. Confirm/approve the PO. OCA creates a draft SO in Central Warehouse.
5. Central Warehouse reviews the quotation, price list, quantities and delivery address, then confirms it.
6. Central Warehouse completes its Delivery Order.
7. The branch checks actual quantities and validates its own Receipt.

Products must be accessible to both companies (shared products normally have no Company set).
The PO currency must match the customer's sale pricelist currency in Central Warehouse.
Branch users need Purchase access within their assigned branch; no existing user roles were broadened.
The SO uses the Central Warehouse sales pricelist: PO and SO prices are not guaranteed to match.
This is a purchase/sale workflow, not a zero-value internal transfer across companies.

## Scope and limitations
No automated cross-company stock validation or quantity synchronization was added.
The separate upstream purchase_sale_stock_inter_company addon is absent from the checked 19.0 branch.
Deliveries and receipts stay under each team's manual control; partial shipments require reconciliation.
No custom request dashboard or approval stage before PO confirmation was added.
No business PO, SO or stock movement was created in somot_dev by integration testing.
Future companies should be reviewed: upstream intercompany invoice defaults are enabled.

## Validation
On isolated database somot_oca_test_20261105:
- OCA tests: 27 tests, 0 failures, 0 errors.
- Five branch workflows with branch-restricted users: PO -> draft Central SO -> confirm -> delivery -> receipt.
- Correct source/destination warehouses, branch stock +3, and no invoices confirmed.
- All local workflow test records were rolled back.
Logs: backups/oca-intercompany-tests.log

## Recovery
Pre-install backup: backups/pre_oca_install_20261105_234530/
Contains database dump, original config and pre-configuration company settings.
Do not remove the OCA addons path while these modules remain installed.
Database restoration is destructive and should only be performed with an agreed restore point.
Review upstream updates on the test database before changing the pinned checkout.
