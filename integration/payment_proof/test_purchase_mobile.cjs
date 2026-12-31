const assert = require("node:assert/strict");
const testMobile = require("./mobile_workspace.cjs");

testMobile({
    name: "purchase",
    heading: "sm-po-sheet-heading",
    tabs: ["all", "rfq", "to_receive", "done", "to_bill", "cancel"],
    checkStatus(app) {
        const row = { state: "draft", stateLabel: "RFQ", isOverdue: true, receiptStatus: "partial",
            receiptLabel: "Partial", invoiceLabel: "Billed" };
        const label = changes => app.mobileStatus(app._decorateRow({ ...row, ...changes })).label;
        const tone = changes => app.mobileStatus(app._decorateRow({ ...row, ...changes })).tone;
        assert.equal(tone({}), "is-warn");
        assert.equal(tone({ state: "cancel" }), "is-danger");
        assert.equal(tone({ state: "purchase", isOverdue: false, receiptStatus: "pending" }), "is-info");
        assert.equal(app.mobileStatus({ state: "purchase", invoiceLabel: "Billed", invoiceTone: "is-brand" }).tone, "is-success");
        assert.equal(app.mobileStatus({ state: "purchase", invoiceLabel: "Nothing to bill" }).tone, "is-neutral");
        assert.equal(label({}), "RFQ");
        assert.equal(label({ state: "cancel", stateLabel: "Cancelled" }), "Cancelled");
        row.state = "purchase";
        assert.equal(label({}), "Overdue");
        row.isOverdue = false;
        assert.equal(label({}), "Partial");
        assert.equal(label({ receiptStatus: "pending", receiptLabel: "Waiting" }), "Waiting");
        row.receiptStatus = "full";
        assert.equal(label({}), "Billed");
        assert.equal(label({ invoiceLabel: "", stateLabel: "Purchased" }), "Purchased");
    },
}).catch(error => { console.error(error); process.exitCode = 1; });
