import test from 'node:test';
import assert from 'node:assert/strict';
import {conformity,units,months} from './catalog.mjs';
import {demo,refreshDemoProduction} from './demo.mjs';
import {activeComponents,activeIndicators,addComponent,configure,emptyState,entry,evaluation,production,setEntry,target,totals,sendCompetence,competenceState,reviseComponent,saveCompliance,scoreLevel,getIndicators} from './domain.mjs';

const change=(s,u,id,from,to,goal,enabled=true)=>configure(s,u,id,{from,to,goal,enabled,reason:'Revisão de teste'});
test('alteração mensal isolada e zero distinto de ausência',()=>{
  const s=demo(),m='2027-03';
  change(s,'CREFES','giro',m,m,'0,72');
  assert.equal(target(s,'CREFES',m,'giro'),.72);
  assert.equal(target(s,'CREFES','2027-02','giro'),.5);
  assert.equal(target(s,'CREFES','2027-11','giro'),null);
  assert.equal(target(s,'HABF',m,'giro'),.5);
  setEntry(s,'CREFES',m,'giro',{value:'0',reason:'Teste'});
  assert.equal(evaluation(s,'CREFES',m,'giro').points,0);
  setEntry(s,'CREFES',m,'giro',{value:'',reason:'Teste'});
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
  assert.equal(evaluation(s,u,m,'producao').points,10);
  const [aboveTarget]=production(s,u,m).components;
  assert.equal(aboveTarget.ratio,120);
  assert.equal(aboveTarget.contribution,100);
  addComponent(s,u,{name:'Segundo componente',measure:'exames',from:m,to:'2027-12'});
  const [,second]=activeComponents(s,u,m);
  change(s,u,second.id,m,'2027-12',200);
  assert.equal(production(s,u,m).components[0].contribution,null);
  setEntry(s,u,m,second.id,{value:'100'});
  const combined=production(s,u,m);
  assert.deepEqual(combined.components.map(c=>c.contribution),[50,0]);
  assert.equal(combined.result,50);
  assert.equal(evaluation(s,u,m,"producao").points,0);
  assert.equal(production(s,u,'2027-12').result,null);
  change(s,u,'producao',m,m,100,false);
  assert.equal(activeIndicators(s,u,m).length,0);
});
test('ajuste de meta recalcula produção sem exigir aprovação',()=>{
  const s=demo(),u='HABF',m='2027-03';
  const [component]=production(s,u,m).components;
  change(s,u,component.id,m,m,component.value+1);
  assert.equal(evaluation(s,u,m,'producao').points,0);
  assert.equal(totals(s,u,m,conformity).ready,true);
});

test('trimestre completo tem posições possíveis e descontos variados',()=>{
  const s=demo();
  for(const m of months.slice(0,3)){
    const results=units.map(([u])=>totals(s,u,m,conformity));
    assert.ok(results.every(r=>r.ready));
    assert.deepEqual(new Set(results.map(r=>r.discount)),new Set([0,5]));
    assert.ok(new Set(results.map(r=>r.final)).size>1);
  }
});
test('fecha ao lançar o dado atrasado e aceita correção posterior com motivo',()=>{
  const s=demo(),u='CREFES',m=months[2];
  setEntry(s,u,m,'faturamento',{value:'',reason:'Aguardando SIA/SIH'});
  sendCompetence(s,u,m);
  assert.equal(competenceState(s,u,m),'Aberta');
  assert.throws(()=>setEntry(s,u,m,'faturamento',{value:100}),/motivo/i);
  setEntry(s,u,m,'faturamento',{value:100,reason:'SIA/SIH publicado'});
  assert.equal(competenceState(s,u,m),'Fechada');
  assert.throws(()=>setEntry(s,u,m,'faturamento',{value:98}),/motivo/i);
  setEntry(s,u,m,'faturamento',{value:98,reason:'Retificação'});
  assert.equal(competenceState(s,u,m),'Fechada');
  assert.equal(s.audit[0].reason,'Retificação');
  assert.equal(s.audit[0].before.value,100);
  assert.equal(s.audit[0].after.value,98);
  assert.ok(Number.isFinite(Date.parse(s.audit[0].at)));
  assert.throws(()=>change(s,u,'giro',m,m,9),/fechada/i);
});
test('revisão de componente preserva a descrição anterior',()=>{
  const s=demo(),u='CREFES';
  reviseComponent(s,u,'prod-cr-consultas',{from:months[2],to:months[5],name:'Consultas revisadas',measure:'atendimentos',reason:'Teste'});
  assert.equal(activeComponents(s,u,months[1])[0].name,'Consultas médicas e não médicas');
  assert.equal(activeComponents(s,u,months[2])[0].name,'Consultas revisadas');
});

test('R5 aplica os pesos e as faixas do Resultado Operacional',()=>{
  const s=demo(),m='2027-03',u='CREFES';
  assert.equal(getIndicators(s,u).find(i=>i.id==='producao').weight,25);
  assert.equal(getIndicators(s,'HEC').find(i=>i.id==='producao').weight,10);
  assert.ok(!activeIndicators(s,u,m).some(i=>['mortalidade','drg'].includes(i.id)));
  for(const [value,points] of [[0,20],[-0.01,10],[-1,10],[-1.01,5],[-2,5],[-2.01,0],[-3,0]]){
    setEntry(s,u,m,'operacional',{value,reason:'Teste'});
    assert.equal(evaluation(s,u,m,'operacional').points,points);
  }
  assert.deepEqual([91,90.5,80,70,60].map(scoreLevel),['Excelente','Bom','Satisfatório','Insatisfatório','Crítico']);
});

test('desconta 5 por item e aceita exceções sem exigir evidência',()=>{
  const s=demo(),m='2027-03',u='CREFES';
  saveCompliance(s,u,m,conformity[0],'Reaberto para ajuste','Referência');
  saveCompliance(s,u,m,conformity[1],'Não cumpriu','Referência');
  saveCompliance(s,u,m,conformity[2],'Diretriz corporativa','Referência');
  assert.equal(totals(s,u,m,conformity).discount,10);
  assert.equal(totals(s,u,m,conformity).ready,true);
  saveCompliance(s,u,m,conformity[2],'Não cumpriu','Referência');
  assert.equal(totals(s,u,m,conformity).discount,15);
  assert.throws(()=>saveCompliance(s,u,m,conformity[2],'Reaberto para ajuste','Referência'));
});

test('atualiza componentes da demonstração e preserva unidade com produção editada',()=>{
  const prior=demo();
  delete prior.productionRevision;
  for(const u of ['CREFES','HABF']){
    const ids=u==='CREFES'?['prod-cr-consultas','prod-cr-sessoes']:['prod-ha-cirurgias','prod-ha-sadt'];
    prior.components[u]=ids.map(id=>({id,name:id,measure:'procedimentos',from:months[0],to:months.at(-1)}));
  }
  prior.audit.push({unit:'HABF',item:'prod-ha-cirurgias'});
  const updated=refreshDemoProduction(prior);
  assert.equal(updated.components.CREFES.length,5);
  assert.deepEqual(updated.components.CREFES.slice(0,2).map(c=>c.name),['Consultas médicas e não médicas','Consultas em reabilitação']);
  assert.deepEqual(updated.components.HABF,prior.components.HABF);
  assert.strictEqual(refreshDemoProduction(updated),updated);
});

test('mantém as metas de produção de outubro de 2026 nas competências de 2027',()=>{
  const saved=demo();
  saved.productionRevision=1;
  saved.targets['CREFES|2027-01|prod-cr-consultas']=5500;
  const s=refreshDemoProduction(saved);
  const expected={CREFES:[5581,813,253,506,19],HABF:[409,1431,480],HEC:[336,1919,765,257],HDDS:[545,5495,810,763],HESA:[468,926,569]};
  for(const [unit,goals] of Object.entries(expected)){
    for(const month of months){
      assert.deepEqual(activeComponents(s,unit,month).map(c=>target(s,unit,month,c.id)),goals);
    }
  }
});
