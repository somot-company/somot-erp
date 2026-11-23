/** @odoo-module **/
import { registry } from "@web/core/registry";
import { SpreadsheetDashboardAction } from "@spreadsheet_dashboard/bundle/dashboard_action/dashboard_action";
class WarehouseMetrics extends SpreadsheetDashboardAction {
 static path="warehouse-metrics";
 static displayName="Warehouse Metrics";
}
registry.category("actions").add("somot_cwh_dashboard.warehouse_metrics",WarehouseMetrics,{force:true});
