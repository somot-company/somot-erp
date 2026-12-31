const assert = require("node:assert/strict");
const testMobile = require("./mobile_workspace.cjs");

testMobile({
    name: "sales",
    heading: "sm-so-sheet-heading",
    tabs: ["all", "quote", "to_deliver", "done", "to_invoice", "cancel"],
    checkStatus(app) {
        const row = { state: "draft", stateLabel: "Quote", isOverdue: true, deliveryStatus: "partial",
            deliveryLabel: "Partial", invoiceLabel: "Invoiced" };
        const label = changes => app.mobileStatus(app._decorateRow({ ...row, ...changes })).label;
        const tone = changes => app.mobileStatus(app._decorateRow({ ...row, ...changes })).tone;
        assert.equal(tone({}), "is-warn");
        assert.equal(tone({ state: "cancel" }), "is-danger");
        assert.equal(tone({ state: "sale", isOverdue: false, deliveryStatus: "pending" }), "is-info");
        assert.equal(app.mobileStatus({ state: "sale", invoiceLabel: "Invoiced", invoiceTone: "is-brand" }).tone, "is-success");
        assert.equal(app.mobileStatus({ state: "sale", invoiceLabel: "Nothing to invoice" }).tone, "is-neutral");
        assert.equal(label({}), "Quote");
        assert.equal(label({ state: "cancel", stateLabel: "Cancelled" }), "Cancelled");
        row.state = "sale";
        assert.equal(label({}), "Overdue");
        row.isOverdue = false;
        assert.equal(label({}), "Partial");
        assert.equal(label({ deliveryStatus: "pending", deliveryLabel: "Waiting" }), "Waiting");
        assert.equal(label({ deliveryStatus: "started", deliveryLabel: "Started" }), "Started");
        row.deliveryStatus = "full";
        assert.equal(label({}), "Invoiced");
        assert.equal(label({ invoiceLabel: "", stateLabel: "Sales Order" }), "Sales Order");
    },
}).catch(error => { console.error(error); process.exitCode = 1; });
