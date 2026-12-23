import {emptyState,key} from './domain.mjs?v=2';
import {indicators,months} from './catalog.mjs?v=2';
export function demo(){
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
