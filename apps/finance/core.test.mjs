import test from 'node:test';
import assert from 'node:assert/strict';
import {empty,validate,parseAmount,isDate,monthlyTotals,remaining,payment,exportCSV,csvCell,asInput} from './core.mjs';
const record=(over={})=>({id:'r',type:'expense',category:'food',date:'2026-12-28',amount:12345,note:'test',...over});
const inst={id:'i',name:'Fixture',total:100000,monthly:20000,initialPaid:30000,dueDay:31};
test('minor units, whitespace and comma, rejects negative/scientific/excess precision',()=>{
 assert.equal(parseAmount('1 234,56'),123456);assert.equal(parseAmount('0.01'),1);assert.equal(asInput(199), '1.99');assert.equal(parseAmount('0',{zero:true}),0);
 for(const x of ['0','-1','1e3','1.001','NaN','Infinity','10000000001','2,3.4'])assert.throws(()=>parseAmount(x));
});
test('calendar validation',()=>{assert.equal(isDate('2028-02-29'),true);for(const d of ['2026-02-29','2026-13-01','2026-12-32','2026-1-01','2200-01-01'])assert.equal(isDate(d),false)});
test('monthly totals exact and category breakdown',()=>{
 const d=validate({...empty(),records:[record(),record({id:'b',type:'income',category:'salary',amount:20000}),record({id:'c',date:'2026-11-01'})]});
 assert.deepEqual(monthlyTotals(d,'2026-12').balance,7655);assert.equal(monthlyTotals(d,'2026-12').byCategory.food,12345);
});
test('payment becomes linked expense and remaining reconciles',()=>{
 let data=validate({...empty(),installments:[inst]});assert.equal(remaining(data,inst),70000);
 data=payment(data,'i',20000,'2026-12-28','pay1');assert.equal(remaining(data,inst),50000);assert.equal(monthlyTotals(data,'2026-12').expense,20000);
 assert.throws(()=>payment(data,'i',50001,'2026-12-28','pay2'));assert.throws(()=>payment(data,'i',100,'2026-12-28','pay1'));
 assert.equal(remaining(validate({...data,records:[]}),inst),70000);
});
test('duplicate IDs including across entity types and invalid references rejected',()=>{
 for(const data of [{...empty(),records:[record(),record()]},{...empty(),records:[record()],goals:[{id:'r',name:'Goal',target:100,saved:0}]},{...empty(),records:[record({category:'installments',installmentId:'x'})]},{...empty(),records:[record({type:'income',category:'food'})]}])assert.throws(()=>validate(data))
});
test('budget uniqueness and goal cap',()=>{assert.throws(()=>validate({...empty(),budgets:[{id:'b',category:'food',limit:1},{id:'c',category:'food',limit:2}]}));assert.throws(()=>validate({...empty(),goals:[{id:'g',name:'Goal',target:100,saved:101}]}))});
test('backup strips unknown fields without modifying source, accepts exact zero goal savings',()=>{const data={...empty(),records:[record({unexpected:'secret'})],goals:[{id:'g',name:'Goal',target:100,saved:0}]};const result=validate(data);assert.equal(result.records[0].unexpected,undefined);assert.equal(data.records[0].unexpected,'secret');assert.equal(result.goals[0].saved,0)});
test('spreadsheet exports neutralize formulas and quote embedded delimiters',()=>{
 for(const text of ['=1+2','  +cmd','-x','@SUM','\tfoo','\ufeff=1'])assert.match(csvCell(text),/^"'/);
 assert.equal(csvCell('a,"b"'),'"a,""b"""');assert.match(exportCSV([record({note:'=1+2'})]),/"'=1\+2"/);
});
