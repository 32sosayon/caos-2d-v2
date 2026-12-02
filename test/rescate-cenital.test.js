const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../www/rescate-cenital.js');
const play=(s,commands)=>commands.reduce(L.act,s);
test('recorrido completo recogiendo madera, crafteando y entregando',()=>{
 let s=play(L.create(),['right','right','right','down','down','left','right','right','craft','right','right','right','up','up','right','right','right','right','down','down','down','down','left']);
 assert.equal(s.bridge,true);assert.equal(s.metal,1);assert.equal(s.status,'win');assert.equal(L.act(s,'wait'),s);
});
test('canal y banco no aceptan decisiones inválidas',()=>{
 let s=play(L.create(),['right','right','right','right']);
 assert.equal(L.act(s,'right').x,5);
 assert.equal(L.act(s,'craft').energy,s.energy);
 const bank={...s,x:5,y:3};
 assert.equal(L.act(bank,'right').x,5,'el canal al lado del banco exige el puente');
 assert.equal(L.act({...bank,bridge:true},'right').x,6);
});
test('batería y dron influyen y existe derrota',()=>{
 let s=L.act({...L.create(), x:7,y:3,turn:6},'wait');
 assert.equal(s.energy,37);
 s=L.act({...s,energy:1},'wait');
 assert.equal(s.status,'lost');
});
