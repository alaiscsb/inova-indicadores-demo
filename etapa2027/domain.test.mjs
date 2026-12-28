import test from 'node:test';
import assert from 'node:assert/strict';
import {conformity,units,months} from './catalog.mjs';
import {demo,withInitialQuarter} from './demo.mjs';
import {activeComponents,activeIndicators,addComponent,configure,emptyState,entry,evaluation,production,review,setEntry,target,totals,changeCompetence,competenceState,reviseComponent} from './domain.mjs';

const change=(s,u,id,from,to,goal,enabled=true)=>configure(s,u,id,{from,to,goal,enabled,reason:'Revisão de teste'});
test('alteração mensal isolada e zero distinto de ausência',()=>{
  const s=demo(),m='2027-03';
  change(s,'CREFES','giro',m,m,'0,72');
  assert.equal(target(s,'CREFES',m,'giro'),.72);
  assert.equal(target(s,'CREFES','2027-02','giro'),.55);
  assert.equal(target(s,'CREFES','2027-11','giro'),null);
  assert.equal(target(s,'HABF',m,'giro'),.6);
  setEntry(s,'CREFES',m,'giro',{value:'0'});
  assert.equal(evaluation(s,'CREFES',m,'giro').points,0);
  setEntry(s,'CREFES',m,'giro',{value:''});
  assert.equal(evaluation(s,'CREFES',m,'giro').points,null);
  setEntry(s,'CREFES',m,'giro',{value:'',na:true});
  assert.equal(evaluation(s,'CREFES',m,'giro').result,'NA');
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
  const [aboveTarget]=production(s,u,m).components;
  assert.equal(aboveTarget.ratio,120);
  assert.equal(aboveTarget.contribution,100);
  addComponent(s,u,{name:'Segundo componente',measure:'exames',from:m,to:'2027-12'});
  const [,second]=activeComponents(s,u,m);
  change(s,u,second.id,m,'2027-12',200);
  assert.equal(production(s,u,m).components[0].contribution,null);
  setEntry(s,u,m,second.id,{value:'100'});
  const combined=production(s,u,m);
  assert.deepEqual(combined.components.map(c=>c.contribution),[50,25]);
  assert.equal(combined.result,75);
  assert.equal(production(s,u,'2027-12').result,null);
  change(s,u,'producao',m,m,100,false);
  assert.equal(activeIndicators(s,u,m).length,0);
});
test('revisão de meta de componente reabre o indicador pai aprovado',()=>{
  const s=demo(),u='HABF',m='2027-03';
  setEntry(s,u,m,'producao',{evidence:'Referência simulada'});
  review(s,u,m,'producao','Aprovado');
  change(s,u,'prod-ha-cirurgias',m,m,210);
  assert.equal(entry(s,u,m,'producao').state,'Pendente');
  assert.ok(s.audit.some(e=>e.action==='Reabertura para conferência'&&e.item==='producao'));
  assert.equal(totals(s,u,m,conformity).ready,false);
});

test('trimestre completo tem posições possíveis e descontos variados',()=>{
  const s=demo();
  for(const m of months.slice(0,3)){
    const results=units.map(([u])=>totals(s,u,m,conformity));
    assert.ok(results.every(r=>r.ready));
    assert.deepEqual(new Set(results.map(r=>r.discount)),new Set([0,10]));
    assert.ok(new Set(results.map(r=>r.final)).size>1);
  }
});
test('meses fechados bloqueiam mudanças e reabertura exige justificativa',()=>{
  const s=demo(),u='CREFES',m=months[0];
  assert.throws(()=>change(s,u,'giro',m,months[2],9),/fechada/i);
  assert.equal(target(s,u,months[2],'giro'),.6);
  assert.throws(()=>changeCompetence(s,u,m,'Aberta','',conformity),/justificativa/i);
  changeCompetence(s,u,m,'Aberta','Correção',conformity);
  assert.equal(competenceState(s,u,m),'Aberta');
});
test('revisão de componente preserva a descrição anterior e a migração preserva dados editados',()=>{
  const s=demo(),u='CREFES';
  reviseComponent(s,u,'prod-cr-consultas',{from:months[2],to:months[5],name:'Consultas revisadas',measure:'atendimentos',reason:'Teste'});
  assert.equal(activeComponents(s,u,months[1])[0].name,'Consultas ambulatoriais');
  assert.equal(activeComponents(s,u,months[2])[0].name,'Consultas revisadas');
  delete s.fixtureVersion;
  s.entries['CREFES|2027-01|giro'].value=99;
  assert.equal(withInitialQuarter(s).entries['CREFES|2027-01|giro'].value,99);
});
