const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../../custom-addons/somot_revenue_control/static/src/bank_sidebar.js"), "utf8")
    .replace(/^import .*;$/gm, "").replace(/export (class|async function)/g, "$1");
const sandbox = {Component: class {}, Dropdown: {}, DropdownItem: {}, DateTimePicker: {}, SomotCalendarPicker: {}, ReconcileRenderer: {components: {}}, ReconcileController: {components: {}}, console};
vm.createContext(sandbox);
vm.runInContext(source + "\nglobalThis.reloadBankSearch=reloadBankSearch;globalThis.BankTopScopeBar=BankTopScopeBar;globalThis.BankSidebar=BankSidebar;", sandbox);
// The account switcher moved from the queue sidebar to the top scope bar.
assert.equal(sandbox.ReconcileController.components.BankTopScopeBar,sandbox.BankTopScopeBar);
assert.equal(sandbox.ReconcileRenderer.components.BankSidebar,sandbox.BankSidebar);
const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture(fail=false) {
    let resolveLoad, rejectLoad;
    const data = new Promise((resolve,reject)=>{resolveLoad=resolve;rejectLoad=reject;});
    const events=[];
    const query=[{searchItemId:17}];
    const controller={props:{context:{active_id:1}},initialLoad:true,selectedRecordIndex:9,
      async selectRecord(){events.push("select");},async updateJournalInfo(){events.push("balance");}};
    const search={globalContext:{active_id:1,allowed_company_ids:[1],somot_bank_entry:true},globalDomain:[["journal_id","=",1]],globalGroupBy:[],globalOrderBy:[],query,
      async reload(config){events.push("reload");Object.assign(this,{globalContext:config.context,globalDomain:config.domain});},
      trigger(){events.push("update");if(this.globalContext.active_id===2){queueMicrotask(()=>{controller.props.context=this.globalContext;controller.model.load({context:this.globalContext,domain:this.globalDomain}).catch(()=>{});});}}};
    const originalLoad=function(params){events.push("load");assert.equal(params.context.active_id,2);assert.equal(params.context.allowed_company_ids[0],1);return data;};
    controller.model={load:originalLoad,root:{records:[{resId:42}]}};controller.state={selectedRecordId:1};controller.updateURL=()=>events.push("url");controller.env={searchModel:search};
    return {controller,search,events,query,originalLoad,resolveLoad,rejectLoad};
}
(async()=>{
    const f=fixture();
    const pending=sandbox.reloadBankSearch(f.controller,{domain:[["journal_id","=",2]],context:{active_id:2,default_journal_id:2}});
    await tick();assert.deepEqual(f.events,["reload","update","load"]);assert.equal(f.controller.model.load,f.originalLoad);
    f.resolveLoad();await pending;
    assert.equal(f.search.query,f.query);assert.equal(f.search.globalContext.somot_bank_entry,true);
    assert.deepEqual(f.events,["reload","update","load","select","balance"]);
    assert.equal(f.controller.selectedRecordIndex,-1);assert.equal(f.controller.somotBankEntrance.recordId,42);
    const bad=fixture();const failed=sandbox.reloadBankSearch(bad.controller,{domain:[],context:{active_id:2}});await tick();bad.rejectLoad(Error("offline"));
    await assert.rejects(failed,/offline/);assert.equal(bad.search.globalContext.active_id,1);assert.equal(bad.controller.model.load,bad.originalLoad);assert(!bad.events.includes("select"));
    const sidebar=Object.create(sandbox.BankTopScopeBar.prototype);
    let calls=0,notices=0;
    sidebar.state={busy:false,journalId:1,calendar:true};sidebar.orm={async call(){calls++;return {domain:[],context:{active_id:2}};}};sidebar.notification={add(){notices++;}};
    sidebar.props={controller:{props:{resModel:"account.bank.statement.line"},form_controller:{model:{root:{async isDirty(){return true;},async save(){return false;}}}}}};
    await sidebar.switchBank({target:{value:2}});assert.equal(calls,0);assert.equal(sidebar.state.busy,false);assert.equal(sidebar.state.journalId,1);
    sidebar.props.controller.form_controller=null;sidebar.orm.call=async()=>{throw Error("not permitted");};
    await sidebar.switchBank({target:{value:2}});assert.equal(notices,1);assert.equal(sidebar.state.busy,false);assert.equal(sidebar.state.journalId,1);
    sidebar.state.busy=true;await sidebar.switchBank({target:{value:2}});assert.equal(notices,1);
    // A successful switch selects the bank and refreshes that bank's statement balance only.
    const ok=fixture();ok.controller.props.resModel="account.bank.statement.line";
    sidebar.props={controller:ok.controller};
    sidebar.state={busy:false,journalId:1,calendar:true,overview:{total:3},journals:[{id:1,current_statement_balance:10},{id:2,current_statement_balance:20}]};
    sidebar.orm={async call(){return {domain:[["journal_id","=",2]],context:{active_id:2}};},async read(model,ids){assert.equal(model,"account.journal");assert.equal(ids[0],2);return [{current_statement_balance:25}];}};
    const switching=sidebar.switchBank({target:{value:2}});await tick();ok.resolveLoad();await switching;
    assert.equal(sidebar.state.journalId,2);assert.equal(sidebar.state.busy,false);assert.equal(sidebar.state.calendar,false);assert.equal(sidebar.state.overview,null);
    assert.deepEqual(sidebar.state.journals.map(j=>j.current_statement_balance),[10,25]);assert.equal(notices,1);
    console.log("Bank switching: single in-place load, filter/context retention, failure recovery and unsaved-form guards passed");
})().catch(error=>{console.error(error);process.exitCode=1;});
