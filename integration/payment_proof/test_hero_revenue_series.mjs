import assert from 'node:assert/strict';
import {revenueSeries} from '../../custom-addons/somot_cash_dashboard/charts-src/revenue_series.mjs';
const source=[{date:'2026-11-01',in_amount:100,has_data:true},{date:'2026-11-02',in_amount:0,has_data:false},{date:'2026-11-03',in_amount:0,has_data:true},{date:'2026-11-04',in_amount:0},{date:'2026-11-05',in_amount:-50,has_data:true}];
const original=JSON.stringify(source);assert.deepEqual(revenueSeries(source).map(d=>d.in_amount),[100,null,0,null,-50]);assert.equal(JSON.stringify(source),original);assert.deepEqual(revenueSeries([]),[]);console.log('PASS hero revenue gaps, recorded zero, negative values and source immutability');
