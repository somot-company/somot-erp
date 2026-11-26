const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const source=fs.readFileSync(process.argv[2],'utf8');
 const {dashboardMoney}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 for(const [input,expected] of [
  ['1,234.50 ₱','₱1,234.50'],['-1,234.50 PHP','₱-1,234.50'],
  ['₱1,234.50','₱1,234.50'],['₫ 1.234.567','1.234.567\u00a0₫'],
  ['VND -1,000','-1,000\u00a0₫'],['1.234.567 ₫','1.234.567 ₫'],
  ['1,000 ₱ · ₫ 20.000','₱1,000 · 20.000\u00a0₫'],['—','—'],['$1,000.00','$1,000.00']
 ]) assert.equal(dashboardMoney(input),expected,input);
 console.log('PASS dashboard currency placement, negatives, locale grouping, mixed currencies and unavailable values');
})();
