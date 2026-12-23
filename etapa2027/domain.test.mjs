import test from 'node:test';
import assert from 'node:assert/strict';
import {conformity} from './catalog.mjs';
import {demo} from './demo.mjs';
import {activeComponents,activeIndicators,addComponent,configure,emptyState,entry,evaluation,production,review,setEntry,target,totals} from './domain.mjs';

const change=(s,u,id,from,to,goal,enabled=true)=>configure(s,u,id,{from,to,goal,enabled,reason:'Revisão de teste'});
test('alteração mensal isolada e zero distinto de ausência',()=>{
  const s=demo();
  change(s,'CREFES','giro','2027-11','2027-11','0,72');
  assert.equal(target(s,'CREFES','2027-11','giro'),.72);
  assert.equal(target(s,'CREFES','2027-10','giro'),.5);
  assert.equal(target(s,'CREFES','2027-12','giro'),.6);
  assert.equal(target(s,'HABF','2027-11','giro'),.6);
  setEntry(s,'CREFES','2027-11','giro',{value:'0'});
  assert.equal(evaluation(s,'CREFES','2027-11','giro').points,0);
  setEntry(s,'CREFES','2027-11','giro',{value:''});
  assert.equal(evaluation(s,'CREFES','2027-11','giro').points,null);
  setEntry(s,'CREFES','2027-11','giro',{value:'',na:true});
  assert.equal(evaluation(s,'CREFES','2027-11','giro').result,'NA');
});
test('cria produção por unidade e respeita vigência e metas mensais',()=>{
  const s=emptyState(),u='HEC',m='2027-11';
  change(s,u,'producao',m,m,100);
  addComponent(s,u,{name:'Exemplo de produção',measure:'exames',from:m,to:'2027-12'});
  assert.equal(activeComponents(s,u,'2027-10').length,0);
  assert.equal(activeComponents(s,'CREFES',m).length,0);
  const [{id}]=activeComponents(s,u,m);
  assert.throws(()=>change(s,u,id,'2027-10',m,100));
  change(s,u,id,m,'2027-12',100);
  setEntry(s,u,m,id,{value:'120'});
  assert.equal(production(s,u,m).result,100);
  assert.equal(evaluation(s,u,m,'producao').points,15);
  assert.equal(production(s,u,'2027-12').result,null);
  change(s,u,'producao',m,m,100,false);
  assert.equal(activeIndicators(s,u,m).length,0);
});
test('revisão de meta de componente reabre o indicador pai aprovado',()=>{
  const s=demo(),u='HABF',m='2027-11';
  setEntry(s,u,m,'producao',{evidence:'Referência simulada'});
  review(s,u,m,'producao','Aprovado');
  change(s,u,'prod-ha-cirurgias',m,m,210);
  assert.equal(entry(s,u,m,'producao').state,'Pendente');
  assert.ok(s.audit.some(e=>e.action==='Reabertura para conferência'&&e.item==='producao'));
  assert.equal(totals(s,u,m,conformity).ready,false);
});
