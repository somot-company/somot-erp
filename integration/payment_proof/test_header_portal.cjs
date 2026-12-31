const fs=require('fs'),vm=require('vm'),assert=require('assert');
let extension,provided,mounted,patched,unmount,present=false;
const context={FormController:function(){},ControlPanel:function(){},useState:x=>x,useSubEnv:x=>{provided=x},onMounted:f=>{mounted=f},onPatched:f=>{patched=f},onWillUnmount:f=>{unmount=f},document:{getElementById:()=>present?{}:null},patch:(target,value)=>{if(target===context.FormController.prototype)extension=value;Object.setPrototypeOf(value,{setup(){}})}};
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
console.log('PASS portal stays local until mount target exists and restores fallback if target disappears');
