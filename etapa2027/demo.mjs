import {emptyState,key,getIndicators} from './domain.mjs?v=r3-labels';
import {months,units,conformity} from './catalog.mjs?v=r3-labels';

const productionFixtures={
  CREFES:[['prod-cr-consultas','Consultas ambulatoriais',1200],['prod-cr-sessoes','Sessões de reabilitação',2400]],
  HABF:[['prod-ha-cirurgias','Cirurgias realizadas',200],['prod-ha-sadt','Exames de SADT',1100]],
  HEC:[['prod-hec-cir','Cirurgias',280],['prod-hec-saidas','Saídas hospitalares',470]],
  HDDS:[['prod-hdds-urg','Atendimentos de urgência',3100],['prod-hdds-cir','Cirurgias',330]],
  HESA:[['prod-hesa-obs','Atendimentos obstétricos',780],['prod-hesa-saidas','Saídas hospitalares',540]]
};
function exampleResult(item,miss,index){
  if(item.id==='producao')return null;
  if(item.id==='operacional')return [1,.3,-.5,-1.5,-3.5][index%5];
  if(item.measure==='situação')return miss?0:1;
  if(item.direction==='eq')return miss?92:100;
  const factor=(miss?-1:1)*(item.direction==='ge'?1:-1);
  return Math.round(item.defaultGoal*(1+factor*.09)*100)/100;
}
export function demo(previous){
  const s=emptyState();
  s.accounts=previous?.accounts??[];
  s.customUnits=previous?.customUnits??[];
  s.closures={};
  for(const [unitIndex,[unit]] of units.entries()){
    const examples=productionFixtures[unit];
    s.components[unit]=examples.map(([id,name])=>({id,name,measure:'procedimentos',from:months[0],to:months.at(-1)}));
    for(const [j,m] of months.slice(0,10).entries()){
      for(const [i,item] of getIndicators(s,unit).entries()){
        const k=key(unit,m,item.id);
        const miss=(i*3+unitIndex*5+j*4)%13<(unitIndex+j)%5;
        s.applicability[k]=true;
        s.targets[k]=item.defaultGoal;
        s.entries[k]={value:exampleResult(item,miss,unitIndex+j),state:'Aprovado',evidence:'Relatório mensal consolidado',reason:''};
      }
      for(const [i,[id,,base]] of examples.entries()){
        const k=key(unit,m,id),goal=Math.round(base*(1+j*.07));
        s.targets[k]=goal;
        s.entries[k]={value:Math.floor(goal*((unitIndex+j)%3===0&&i===0?.92:1.04)),state:'Aprovado',evidence:'Produção consolidada',reason:''};
      }
      for(const [i,item] of conformity.entries()){
        s.compliance[key(unit,m,item)]={status:(i+unitIndex+j)%4===0?'Não cumpriu':'Cumpriu',evidence:'Registro de conformidade'};
      }
      if(j<2)s.closures[key(unit,m)]='Fechada';
    }
  }
  return s;
}
