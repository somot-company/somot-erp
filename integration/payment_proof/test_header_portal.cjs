const fs=require('fs'),vm=require('vm'),assert=require('assert');
let extension,provided,mounted,patched,unmount,willRender,present=false;
const context={FormController:function(){},ControlPanel:function(){},useState:x=>x,useSubEnv:x=>{provided=x},toRaw:x=>x,onWillRender:f=>{willRender=f},onMounted:f=>{mounted=f},onPatched:f=>{patched=f},onWillUnmount:f=>{unmount=f},document:{getElementById:()=>present?{}:null},patch:(target,value)=>{if(target===context.FormController.prototype)extension=value;Object.setPrototypeOf(value,{setup(){}})}};
const code=fs.readFileSync(require('path').resolve(__dirname,'../../custom-addons/somot_theme/static/src/form_workspace.js'),'utf8').split('\n').filter(l=>!l.startsWith('import ')).join('\n');
vm.runInNewContext(code,context);
const controller=Object.create(extension);controller.env={};controller.props={resModel:'account.move'};controller.constructor={template:'web.FormView'};
controller.setup();assert.strictEqual(provided.somotHeaderPortal.target,null);
mounted();assert.strictEqual(provided.somotHeaderPortal.target,null);
present=true;patched();assert.strictEqual(provided.somotHeaderPortal.target,'#'+controller.somotHeaderPortalId);
present=false;patched();assert.strictEqual(provided.somotHeaderPortal.target,null);
// The More menu, status and gear targets follow the same rule, and unmounting clears them all.
const targets=()=>[provided.somotHeaderPortal.target,provided.somotMorePortal.actionsTarget,provided.somotMorePortal.smartTarget,provided.somotFocusPortal.statusTarget,provided.somotFocusPortal.gearTarget];
assert(targets().every(t=>t===null));present=true;patched();assert(targets().every(t=>/^#sm-form-/.test(t)));assert.strictEqual(new Set(targets()).size,5);
unmount();assert(targets().every(t=>t===null));
const dialog=Object.create(extension);dialog.env={inDialog:true};dialog.props={resModel:'account.move'};dialog.constructor={template:'web.FormView'};
dialog.setup();mounted();assert.strictEqual(provided.somotHeaderTarget,null);assert(targets().every(t=>t===null));
// Phones use their own targets and redraw the form body once per target change.
present=false;let draws=0;const phone=Object.create(extension);phone.env={isSmall:true};phone.props={resModel:'purchase.order'};phone.constructor={template:'web.FormView'};phone.render=deep=>{assert.strictEqual(deep,true);draws++};
phone.setup();willRender();mounted();assert.strictEqual(draws,0);present=true;patched();patched();assert.strictEqual(draws,1);assert(provided.somotHeaderPortal.phone);assert(provided.somotHeaderPortal.target.endsWith('-phone'));
phone.env.isSmall=false;willRender();assert(targets().every(t=>t===null));patched();assert.strictEqual(draws,2);assert(!provided.somotHeaderPortal.phone&&!provided.somotHeaderPortal.target.endsWith('-phone'));
const petty=Object.create(phone);petty.constructor={template:'somot_petty_cash.WorksheetForm'};petty.env={isSmall:true};assert.strictEqual(petty.somotPhoneForm,false);
console.log('PASS portal stays local until mount target exists and restores fallback if target disappears');
