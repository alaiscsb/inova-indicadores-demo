import {emptyState,key,getIndicators} from './domain.mjs?v=2027-envio1';
import {months,units,conformity} from './catalog.mjs?v=2027-r5c';

// Metas mensais de referência: avaliação de outubro de 2026 por unidade.
const previousComponentIds={
  CREFES:['prod-cr-consultas','prod-cr-sessoes'],HABF:['prod-ha-cirurgias','prod-ha-sadt'],
  HEC:['prod-hec-cir','prod-hec-saidas'],HDDS:['prod-hdds-urg','prod-hdds-cir'],
  HESA:['prod-hesa-obs','prod-hesa-saidas']
};
const productionFixtures={
  CREFES:[
    ['prod-cr-consultas','Consultas médicas e não médicas',5581,'consultas'],
    ['prod-cr-reab','Consultas em reabilitação',813,'consultas'],
    ['prod-cr-aparelhos','Concessão de aparelhos auditivos',253,'concessões'],
    ['prod-cr-meios','Concessão de meios auxiliares de locomoção',506,'concessões'],
    ['prod-cr-saidas','Saídas hospitalares',19,'saídas']
  ],
  HABF:[
    ['prod-ha-cirurgias','Cirurgias realizadas',409,'cirurgias'],
    ['prod-ha-consultas','Consultas ambulatoriais',1431,'consultas'],
    ['prod-ha-saidas','Saídas hospitalares',480,'saídas']
  ],
  HEC:[
    ['prod-hec-cir','Cirurgias realizadas',336,'cirurgias'],
    ['prod-hec-consultas','Consultas ambulatoriais',1919,'consultas'],
    ['prod-hec-sadt','SADT Externo',765,'exames'],
    ['prod-hec-saidas','Saídas hospitalares',257,'saídas']
  ],
  HDDS:[
    ['prod-hdds-cir','Cirurgias realizadas',545,'cirurgias'],
    ['prod-hdds-consultas','Consultas ambulatoriais',5495,'consultas'],
    ['prod-hdds-sadt','SADT Externo',810,'exames'],
    ['prod-hdds-saidas','Saídas hospitalares',763,'saídas']
  ],
  HESA:[
    ['prod-hesa-cir','Cirurgias realizadas',468,'cirurgias'],
    ['prod-hesa-consultas','Consultas ambulatoriais',926,'consultas'],
    ['prod-hesa-saidas','Saídas hospitalares',569,'saídas']
  ]
};
const productionRevision=2;
export function refreshDemoProduction(saved){
  if(saved.productionRevision===productionRevision)return saved;
  const current=demo();
  const updated=structuredClone(saved);
  for(const [unit,fixtures] of Object.entries(productionFixtures)){
    const ids=saved.productionRevision===1?fixtures.map(([id])=>id):previousComponentIds[unit];
    const components=saved.components?.[unit]??[];
    const edited=(saved.audit??[]).some(e=>e.unit===unit&&(e.item==='producao'||e.item==='Competência'||e.item?.startsWith('prod-')));
    if(edited||components.length!==ids.length||!ids.every(id=>components.some(c=>c.id===id)))continue;
    updated.components[unit]=current.components[unit];
    for(const month of months){
      for(const id of ids){
        const k=key(unit,month,id);
        delete updated.targets[k];
        delete updated.entries[k];
      }
      for(const {id} of current.components[unit]){
        const k=key(unit,month,id);
        if(Object.hasOwn(current.targets,k))updated.targets[k]=current.targets[k];
        if(Object.hasOwn(current.entries,k))updated.entries[k]=current.entries[k];
      }
    }
  }
  updated.productionRevision=productionRevision;
  return updated;
}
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
    s.components[unit]=examples.map(([id,name,,measure])=>({id,name,measure,from:months[0],to:months.at(-1)}));
    for(const month of months){
      for(const [id,,goal] of examples)s.targets[key(unit,month,id)]=goal;
    }
    for(const [j,m] of months.slice(0,10).entries()){
      for(const [i,item] of getIndicators(s,unit).entries()){
        const k=key(unit,m,item.id);
        const miss=(i*3+unitIndex*5+j*4)%13<(unitIndex+j)%5;
        s.applicability[k]=true;
        s.targets[k]=item.defaultGoal;
        s.entries[k]={value:exampleResult(item,miss,unitIndex+j),state:'Aprovado',evidence:'Relatório mensal consolidado',reason:''};
      }
      for(const [i,[id,,goal]] of examples.entries()){
        const k=key(unit,m,id);
        s.entries[k]={value:Math.floor(goal*((unitIndex+j)%3===0&&i===0?.92:1.04)),state:'Aprovado',evidence:'Produção consolidada',reason:''};
      }
      for(const [i,item] of conformity.entries()){
        s.compliance[key(unit,m,item)]={status:(i+unitIndex+j)%4===0?'Não cumpriu':'Cumpriu',evidence:'Registro de conformidade'};
      }
      if(j<2)s.closures[key(unit,m)]='Fechada';
    }
  }
  s.productionRevision=productionRevision;
  return s;
}
