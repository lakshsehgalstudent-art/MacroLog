"use strict";
const assert=require("node:assert/strict");
const N=require("../nutrition.js");
const test=(desc,fn)=>{fn();console.log("PASS",desc)};
test("Raw chicken, cooked rice and dahi",()=>{
 const r=N.estimateText("250g raw chicken, 200g cooked rice and 100g dahi");
 assert.equal(r.cal,621);assert.equal(r.pro,65.2);assert.equal(r.unknown.length,0);assert.equal(r.items.length,3);
});
test("Eggs, bread and oil",()=>{
 const r=N.estimateText("3 eggs and 2 slices of bread and 1 tsp oil");
 assert.equal(r.items.length,3);assert.equal(r.cal,403);assert.equal(r.pro,23.9);
});
test("Oats, milk and banana",()=>{
 const r=N.estimateText("60g oats and 250ml milk and 1 banana");
 assert.equal(r.cal,485);assert.equal(r.pro,17.2);assert.ok(r.notes.some(x=>x.includes("whole milk")));
});
test("Voice-style text without commas",()=>{
 const r=N.estimateText("250g chicken 200g rice");
 assert.equal(r.items.length,2);assert.equal(r.cal,673);assert.ok(r.notes.some(x=>x.includes("cooked")));
});
test("Missing ingredient is flagged",()=>{
 const r=N.estimateText("250g chicken gravy, mystery salad");
 assert.equal(r.items.length,1);assert.ok(r.unknown.some(x=>x.includes("gravy")));assert.ok(r.unknown.some(x=>x.includes("salad")));
});
test("Multiline and fraction portions",()=>{
 assert.equal(N.estimateText("250g raw chicken\n200g cooked rice").items.length,2);
 assert.equal(N.estimateText("1/2 cup oats").cal,153);
});
test("Unknown food returns no fabricated items",()=>{
 assert.equal(N.estimateText("some unknown special dish").items.length,0);
 assert.ok(N.estimateText("some unknown special dish").unknown.length);
});
test("Raw and cooked weights differ",()=>{
 assert.equal(N.estimateText("100g raw chicken").cal,120);
 assert.equal(N.estimateText("100g cooked chicken").cal,165);
});
test("Starter estimates match the built-in lookup",()=>{
 for(const [i,s] of ["60g oats, 250ml milk, 1 banana","3 eggs, 2 slices bread","250g raw chicken, 200g cooked rice, 100g dahi"].entries()){
   const r=N.estimateText(s);assert.equal(r.cal,N.STARTERS[i].cal);assert.equal(r.pro,N.STARTERS[i].pro);
 }
});
console.log("All nutrition tests passed.");
