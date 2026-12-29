import {emptyState,key} from './domain.mjs?v=4';
import {indicators,months,units,conformity} from './catalog.mjs?v=4';
function legacy(){
  const s=emptyState();
  const fixtures={
    CREFES:[['prod-cr-consultas','Consultas ambulatoriais',1200],['prod-cr-sessoes','Sessões de reabilitação',2400]],
    HABF:[['prod-ha-cirurgias','Cirurgias realizadas',200],['prod-ha-sadt','Exames de SADT',1100]]
  };
  for(const [unit,items] of Object.entries(fixtures)){
    s.components[unit]=items.map(([id,name])=>({id,name,measure:'procedimentos',from:months[0],to:months.at(-1)}));
    for(const [index,m] of months.entries()){
      for(const [i,item] of indicators.entries()){
        const k=key(unit,m,item.id);
        s.applicability[k]=true;
        s.targets[k]=[0,100,100,100,2,100,index>=10?.6:.5,30,5,2,3][i];
      }
      for(const [id,,goal] of items){
        s.targets[key(unit,m,id)]=index>=10?Math.round(goal*1.1):goal;
        if(index<11)s.entries[key(unit,m,id)]={value:Math.round(goal*(.88+index*.014)),state:'Pendente',evidence:'Referência fictícia',reason:''};
      }
    }
  }
  return s;
}

const productionFixtures={
  HEC:[['prod-hec-cir','Cirurgias',280],['prod-hec-saidas','Saídas hospitalares',470]],
  HDDS:[['prod-hdds-urg','Atendimentos de urgência',3100],['prod-hdds-cir','Cirurgias',330]],
  HESA:[['prod-hesa-obs','Atendimentos obstétricos',780],['prod-hesa-saidas','Saídas hospitalares',540]]
};
const historyMonths=months.slice(0,10);
export function demo(){
  const s=legacy();
  for(const bucket of ['applicability','targets','entries','compliance']){
    s[bucket]=Object.fromEntries(Object.entries(s[bucket]).filter(([k])=>months.slice(0,3).includes(k.split('|')[1])));
  }
  s.closures={};
  for(const [unitIndex,[unit]] of units.entries()){
    s.components[unit]??=productionFixtures[unit].map(([id,name])=>({id,name,measure:'procedimentos',from:months[0],to:months.at(-1)}));
    for(const [j,m] of historyMonths.entries()){
      const targets=[0,100,100,100,2,100,.5+j*.05,30,5,2,3];
      for(const [i,item] of indicators.entries()){
        const k=key(unit,m,item.id),goal=targets[i];
        const miss=(i*3+unitIndex*5+j*4)%13<(unitIndex+j)%5;
        const shift=goal===0?14000:Math.abs(goal)*.09;
        s.applicability[k]=true;s.targets[k]=goal;
        s.entries[k]={value:item.id==='producao'?null:Math.round((goal+(miss?-1:1)*(item.direction==='ge'?1:-1)*shift)*100)/100,state:'Aprovado',evidence:'Relatório mensal consolidado',reason:''};
      }
      for(const [i,c] of s.components[unit].entries()){
        const k=key(unit,m,c.id),base=s.targets[k]??productionFixtures[unit]?.[i]?.[2]??100;
        const goal=Math.round(base*(1+j*.07));
        s.targets[k]=goal;
        s.entries[k]={value:Math.floor(goal*((unitIndex+j)%3===0&&i===0?.92:1.04)),state:'Aprovado',evidence:'Produção consolidada',reason:''};
      }
      for(const [i,item] of conformity.entries()){
        s.compliance[key(unit,m,item)]={status:i===(unitIndex+j)%3&&(unitIndex+j)%2===1?'Não cumpriu':'Cumpriu',evidence:'Registro de conformidade'};
      }
      if(j<2)s.closures[key(unit,m)]='Fechada';
    }
  }
  s.fixtureVersion=5;
  return s;
}
export function withInitialQuarter(saved){
  if(saved.fixtureVersion>=5)return saved;
  const s=structuredClone(saved),initial=demo(),old=legacy();
  s.closures??={};
  for(const [unit] of units){
    const componentList=s.components[unit];
    if(componentList&&JSON.stringify(componentList)!==JSON.stringify(old.components[unit])&&JSON.stringify(componentList)!==JSON.stringify(initial.components[unit]))continue;
    for(const month of historyMonths.slice(saved.fixtureVersion>=4?3:0)){
      const prefix=key(unit,month)+'|';
      const buckets=['applicability','targets','entries','compliance'];
      const edited=(s.audit??[]).some(e=>e.unit===unit&&e.month===month)||buckets.some(bucket=>
        Object.entries(s[bucket]??{}).some(([k,v])=>k.startsWith(prefix)&&JSON.stringify(v)!==JSON.stringify(old[bucket][k])));
      if(edited)continue;
      s.components[unit]??=initial.components[unit];
      for(const bucket of buckets)for(const [k,v] of Object.entries(initial[bucket])){
        if(k.startsWith(prefix))s[bucket][k]=v;
      }
      if(initial.closures[key(unit,month)])s.closures[key(unit,month)]=initial.closures[key(unit,month)];
    }
  }
  s.fixtureVersion=5;
  return s;
}
