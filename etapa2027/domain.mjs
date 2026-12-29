import {axes,indicators,months,units,complianceExceptions,complianceOptions,reopenedForAdjustment} from './catalog.mjs?v=r3-labels';
export const emptyState=()=>({components:{},targets:{},applicability:{},entries:{},compliance:{},audit:[],customUnits:[],customIndicators:[],accounts:[]});
export const key=(...parts)=>parts.join('|');
export function number(input){
  const value=String(input??'').trim();
  if(value==='')return null;
  if(!/^[+-]?\d+(?:[.,]\d+)?$/.test(value))throw Error('Informe um número válido.');
  const n=Number(value.replace(',','.'));
  if(!Number.isFinite(n))throw Error('Informe um número válido.');
  return n;
}
export const getUnits=s=>[...units,...(s.customUnits??[])];
export function getIndicators(s,u){
  const applicable=u==='CREFES'
    ?indicators.filter(i=>!['mortalidade','drg'].includes(i.id)).map(i=>i.id==='producao'?{...i,weight:25}:i)
    :indicators;
  return [...applicable,...(s.customIndicators??[])];
}
function scope(s,unit,month){
  if(!getUnits(s).some(([id])=>id===unit)||!months.includes(month))throw Error('Unidade ou competência inválida.');
}
function audit(s,unit,month,item,action,before,after,reason=''){
  s.audit.unshift({at:new Date().toISOString(),unit,month,item,action,before,after,reason});
}
export const entry=(s,u,m,id)=>s.entries[key(u,m,id)]??{value:null,state:'Pendente',evidence:'',reason:''};
export const target=(s,u,m,id)=>s.targets[key(u,m,id)]??null;
export const activeIndicators=(s,u,m)=>getIndicators(s,u).filter(x=>s.applicability[key(u,m,x.id)]===true);
export const activeComponents=(s,u,m)=>(s.components[u]??[]).filter(c=>c.from<=m&&m<=c.to&&s.applicability[key(u,m,c.id)]!==false).map(c=>({...c,...(s.componentVersions?.[key(u,m,c.id)]??{})}));
const findItem=(s,u,id)=>getIndicators(s,u).find(x=>x.id===id)??s.components[u]?.find(x=>x.id===id);
function invalidate(s,u,m,id){
  for(const affected of id.startsWith('prod-')?[id,'producao']:[id]){
    const previous=s.entries[key(u,m,affected)];
    if(previous?.state==='Aprovado'){
      const next={...previous,state:'Pendente',reason:'Revisão necessária após a alteração.'};
      s.entries[key(u,m,affected)]=next;
      audit(s,u,m,affected,'Reabertura para conferência',previous,next);
    }
  }
}
export function addComponent(s,u,{name,measure,from,to}){
  scope(s,u,from);scope(s,u,to);
  name=String(name??'').trim();measure=String(measure??'').trim();
  if(!name||!measure||from>to)throw Error('Preencha nome, unidade de medida e vigência válida.');
  for(const m of months.filter(m=>from<=m&&m<=to)) ensureOpen(s,u,m);
  const list=s.components[u]??[];
  if(list.some(c=>c.name.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR')))throw Error('Já existe um componente com esse nome nesta unidade.');
  const item={id:'prod-'+globalThis.crypto.randomUUID(),name,measure,from,to};
  s.components[u]=[...list,item];
  for(const m of months.filter(m=>from<=m&&m<=to))invalidate(s,u,m,item.id);
  audit(s,u,from,item.id,'Cadastro de componente',null,item);
}
export function configure(s,u,id,{from,to,goal,enabled,reason}){
  scope(s,u,from);scope(s,u,to);
  const item=findItem(s,u,id);
  const value=number(goal);
  if(!item||from>to||!String(reason??'').trim())throw Error('Confira o intervalo e informe a justificativa.');
  if((id==='operacional'||id==='producao'||item.measure==='situação')&&value!==null&&value!==item.defaultGoal)
    throw Error('Use a meta padrão da R3 para este indicador.');
  if(id.startsWith('prod-')&&(from<item.from||to>item.to||value!==null&&value<0))throw Error('Use a vigência do componente e uma meta de produção não negativa.');
  for(const m of months.filter(m=>from<=m&&m<=to))ensureOpen(s,u,m);
  for(const m of months.filter(m=>from<=m&&m<=to)){
    const k=key(u,m,id),before={goal:target(s,u,m,id),enabled:s.applicability[k]??id.startsWith('prod-')};
    const after={goal:value,enabled};
    if(before.goal===after.goal&&before.enabled===after.enabled)continue;
    s.targets[k]=value;s.applicability[k]=enabled;
    invalidate(s,u,m,id);
    audit(s,u,m,id,'Configuração mensal',before,after,reason.trim());
  }
}
export function setEntry(s,u,m,id,{value,evidence='',na=false}){
  scope(s,u,m);
  ensureOpen(s,u,m);
  const active=id.startsWith('prod-')?activeComponents(s,u,m):activeIndicators(s,u,m);
  if(!active.some(x=>x.id===id))throw Error('Indicador fora da configuração da competência.');
  const n=na?'NA':id==='producao'?null:number(value);
  if(id==='orcamento'&&typeof n==='number'&&n!==0&&n!==1)throw Error('Informe se o resultado ficou dentro do orçamento.');
  if(id.startsWith('prod-')&&typeof n==='number'&&n<0)throw Error('A produção realizada deve ser não negativa.');
  const before=entry(s,u,m,id);
  if(before.value===n&&before.evidence===evidence.trim())return;
  const after={value:n,evidence:evidence.trim(),state:'Pendente',reason:''};
  s.entries[key(u,m,id)]=after;
  invalidate(s,u,m,id);
  audit(s,u,m,id,'Lançamento ou correção',before,after);
}
export function production(s,u,m){
  const components=activeComponents(s,u,m).map(({id,name,measure})=>{
    const goal=target(s,u,m,id),value=entry(s,u,m,id).value;
    return {id,name,measure,goal,value,ratio:typeof value==='number'&&goal>0?100*value/goal:null};
  });
  const result=components.length&&components.every(c=>c.ratio!==null)
    ?100*components.filter(c=>c.ratio>=100).length/components.length:null;
  return {components:components.map(c=>({
    ...c,contribution:result===null?null:(c.ratio>=100?100/components.length:0)
  })),result};
}
export function evaluation(s,u,m,id){
  const item=getIndicators(s,u).find(x=>x.id===id), row=entry(s,u,m,id),goal=target(s,u,m,id);
  const result=id==='producao'&&row.value!=='NA'?production(s,u,m).result:row.value;
  let points=null;
  if(typeof result==='number'&&goal!==null){
    if(id==='operacional'){
      if(result>=0)points=20;
      else if(result>=-1)points=15;
      else if(result>=-2)points=5;
      else if(result< -3)points=0;
    }else{
      const met=item.direction==='eq'?result===goal:item.direction==='ge'?result>=goal:result<=goal;
      points=met?item.weight:0;
    }
  }
  return {result,goal,points};
}
export function review(s,u,m,id,state,reason=''){
  scope(s,u,m);
  ensureOpen(s,u,m);
  if(!activeIndicators(s,u,m).some(x=>x.id===id))throw Error('Indicador fora da configuração da competência.');
  const before=entry(s,u,m,id);
  if(state==='Aprovado'&&(!before.evidence||evaluation(s,u,m,id).points===null))throw Error('A aprovação exige resultado calculável e referência da evidência.');
  if(state==='Devolvido'&&!reason.trim())throw Error('Informe o motivo da devolução.');
  if(!['Aprovado','Devolvido'].includes(state))throw Error('Estado de conferência inválido.');
  const after={...before,state,reason:reason.trim()};
  s.entries[key(u,m,id)]=after;
  audit(s,u,m,id,'Conferência',before,after,reason.trim());
}
export function saveCompliance(s,u,m,id,status,evidence){
  scope(s,u,m);
  ensureOpen(s,u,m);
  if(!complianceOptions(id).includes(status))throw Error('Situação inválida.');
  const k=key(u,m,id),before=s.compliance[k]??null,after={status,evidence};
  s.compliance[k]=after;
  audit(s,u,m,id,'Conformidade',before,after);
}
export const scoreBands=[
  {min:90,id:'excellent',label:'Excelente'},
  {min:80,id:'good',label:'Bom'},
  {min:70,id:'satisfactory',label:'Satisfatório'},
  {min:60,id:'unsatisfactory',label:'Insatisfatório'},
  {min:0,id:'critical',label:'Crítico'}
];
export function scoreBand(value){
  return value==null?undefined:scoreBands.find(band=>value>=band.min);
}
export function scoreLevel(value){
  return scoreBand(value)?.label??'';
}
export function totals(s,u,m,conformity){
  const scores=axes.map(()=>0);
  const active=activeIndicators(s,u,m);
  const scored=active.filter(i=>evaluation(s,u,m,i.id).points!==null);
  for(const i of scored)scores[i.axis]+=evaluation(s,u,m,i.id).points;
  const pending=active.length-scored.length;
  const checks=conformity.map(id=>s.compliance[key(u,m,id)]??{status:'Pendente',evidence:''});
  const base=scored.length?scores.reduce((a,b)=>a+b,0):null;
  const discount=5*checks.filter(c=>['Não cumpriu',reopenedForAdjustment].includes(c.status)).length;
  const ready=active.length>0&&!pending&&axes.every(([,max],axis)=>active.filter(i=>i.axis===axis).reduce((sum,i)=>sum+i.weight,0)===max)&&active.every(i=>entry(s,u,m,i.id).state==='Aprovado')&&checks.every(c=>['Cumpriu','Não cumpriu',reopenedForAdjustment,...complianceExceptions].includes(c.status)&&c.evidence);
  return {scores,base,discount,final:base===null?null:Math.max(0,base-discount),pending,ready,scored:scored.length};
}
export function addUnit(s,code,name){
  code=String(code??'').trim().toUpperCase();name=String(name??'').trim();
  if(!/^[A-Z0-9-]{2,15}$/.test(code)||!name||getUnits(s).some(([id])=>id===code))throw Error('Informe sigla inédita e nome da unidade.');
  (s.customUnits??=[]).push([code,name]);
}
export function addIndicator(s,{name,measure,axis,weight,direction}){
  name=String(name??'').trim();measure=String(measure??'').trim();
  const points=number(weight),group=Number(axis);
  if(!name||!measure||!axes[group]||points===null||points<=0||points>axes[group][1]||!['ge','le'].includes(direction)||getIndicators(s).some(i=>i.name.toLowerCase()===name.toLowerCase()))
    throw Error('Confira nome inédito, eixo, medida, critério e peso.');
  const id='ind-'+globalThis.crypto.randomUUID();
  (s.customIndicators??=[]).push({id,name,measure,axis:group,weight:points,direction});
}

export const competenceState=(s,u,m)=>s.closures?.[key(u,m)]??'Aberta';
function ensureOpen(s,u,m){
  if(competenceState(s,u,m)==='Fechada')throw Error('Competência fechada. Solicite a reabertura ao Admin.');
}
export function changeCompetence(s,u,m,next,reason,conformity){
  scope(s,u,m);
  const before=competenceState(s,u,m);
  if(!['Aberta','Em conferência','Fechada'].includes(next)||before===next)throw Error('Transição inválida.');
  if(before==='Fechada'&&(next!=='Aberta'||!String(reason??'').trim()))throw Error('Informe a justificativa da reabertura.');
  if(next==='Fechada'&&!totals(s,u,m,conformity).ready)throw Error('Conclua a conferência e a conformidade antes de fechar.');
  (s.closures??={})[key(u,m)]=next;
  audit(s,u,m,'Competência','Mudança de estado',before,next,String(reason??'').trim());
}
export function reviseComponent(s,u,id,{from,name,measure,to,reason}){
  scope(s,u,from);scope(s,u,to);
  const item=s.components[u]?.find(c=>c.id===id),note=String(reason??'').trim();
  name=String(name??'').trim();measure=String(measure??'').trim();
  if(!item||!name||!measure||!note||from<item.from||from>item.to||to<from)throw Error('Confira os dados, a vigência e a justificativa.');
  const touched=months.filter(m=>m>=from&&m<=(item.to>to?item.to:to));
  for(const m of touched)ensureOpen(s,u,m);
  for(const m of touched){
    const k=key(u,m,id),before=s.componentVersions?.[k]??{name:item.name,measure:item.measure};
    const after={name,measure};
    (s.componentVersions??={})[k]=after;
    invalidate(s,u,m,id);
    audit(s,u,m,id,'Revisão de componente',{...before,to:item.to},{...after,to},note);
  }
  item.to=to;
}
