/** @odoo-module **/
import { Component, onWillStart, onWillUpdateProps, useState } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { Domain } from "@web/core/domain";
import { SaleFileUploadListRenderer } from "@sale/views/sale_file_upload_list/sale_file_upload_list_renderer";
import { SaleListRenderer } from "@sale/views/sale_onboarding_list/sale_onboarding_list_renderer";

export class SalesDashboard extends Component {
    static template = "somot_cwh_dashboard.SalesDashboard";
    static props = {list: Object};
    setup() {
        this.orm = useService("orm");
        this.state = useState({metrics: [], failed: false});
        this.request = 0;
        onWillStart(() => this.load());
        onWillUpdateProps(() => this.load());
    }
    async load() {
        const request = ++this.request;
        try {
            const metrics = await this.orm.call("sale.order", "somot_sales_dashboard", [], {context: this.props.list.context});
            if (request === this.request) {this.state.metrics = metrics; this.state.failed = false;}
        } catch (error) {
            if (request === this.request) this.state.failed = true;
        }
    }
    filter(metric, mine = false) {
        const search = this.env.searchModel;
        // Match Purchase: replace search facets, never alter the action's company/security domain.
        search.query = [];
        search.createNewFilters([{description: `${mine ? "My · " : ""}${metric.label}`,
            domain: new Domain(mine ? metric.my_domain : metric.domain).toString()}]);
    }
}
for (const Renderer of [SaleFileUploadListRenderer, SaleListRenderer]) {
    Renderer.components = {...Renderer.components, SalesDashboard};
}
