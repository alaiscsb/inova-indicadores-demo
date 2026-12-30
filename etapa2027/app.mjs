import {unitPayload,operationalState,loadOperations,saveOperations} from './operations-storage.mjs?v=1';
import {sharedDictionaryEnabled,loadDictionary,saveDictionaryEntry,signIn} from './dictionary-storage.mjs?v=2';
import {months,axes,conformity,complianceOptions,complianceExceptions,reopenedForAdjustment} from './catalog.mjs?v=2027-r5c';
import {key,entry,target,activeIndicators,activeComponents,configure,addComponent,setEntry,production,evaluation,saveCompliance,totals,competenceState,sendCompetence,wasSent,reviseComponent,getUnits,getIndicators,addUnit,addIndicator,scoreBand,scoreBands,scoreLevel} from './domain.mjs?v=2027-envio1';
import {demo,refreshDemoProduction} from './demo.mjs?v=2027-envio1';
import {accounts,roles,allowed,unitScope} from './access.mjs?v=9';

const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const format=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});
const annualMeanFormat=new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmt=(value,unit='')=>typeof value==='number'
  ?unit==='situação'?(value===1?'Dentro do orçamento':'Fora do orçamento'):(unit==='R$'?'R$ ':'')+format.format(value)+(unit==='%'?'%':unit==='dias'?' dias':'')
  :value==='NA'?'Não aplicável':'—';
const period=value=>new Intl.DateTimeFormat('pt-BR',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'-01T12:00:00Z')).replaceAll('.','');
const option=(value,label,selected)=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(label)+'</option>';
const periodOptions=selected=>months.map(m=>option(m,period(m),selected)).join('');
const views=[['launch','Lançamento mensal'],['config','Configuração de metas'],['history','Apresentação de indicadores'],['matrix','Apresentação resumida'],['dashboard','Dashboard'],['dictionary','Dicionário de indicadores'],['pending','Pendências'],['production','Configurar produção'],['ranking','Ranking'],['admin','Administração']];
const presentationViews=['history','matrix','ranking'];
const axisColors=['#dcebd5','#dce6f5','#fae5d8','#fff0bd'];
const storageKey='inova2027-r3';
let operationalSession=null,operationalWrite=false;
let sharedDictionary = {};
let dictionaryLoadError = false;
async function refreshDictionary(){
  if(!sharedDictionaryEnabled)return;
  try{
    sharedDictionary=await loadDictionary();
    dictionaryLoadError=false;
  }catch{
    dictionaryLoadError=true;
  }
  if(view==='dictionary'&&!$('detail').open)render();
}
const feedback=$('feedback');
let state, storageWarning='';
try {const saved=JSON.parse(localStorage.getItem(storageKey));state=saved?refreshDemoProduction(saved):demo(JSON.parse(localStorage.getItem('inova2027-etapa1')));}
catch {state=demo();storageWarning='Não foi possível recuperar os dados locais. O exemplo foi aberto em memória.';}
let unit='CREFES',month='2027-03',view=({'#ranking':'ranking','#dictionary':'dictionary'})[globalThis.location?.hash]??'history',configId='giro',dashId='',profile=null,projection=false,componentEdit='',editingAccount='',dashMode='all';
try {profile=accounts(state).find(a=>a.id===sessionStorage.getItem('inova2027-session'))??null;} catch {}

const chip=label=>'<span class="chip '+(['Aprovado','Cumpriu','Dentro da meta'].includes(label)?'ok':['Devolvido','Não cumpriu','Fora da meta',reopenedForAdjustment].includes(label)?'bad':'pending')+'">'+esc(label)+'</span>';
const td=value=>'<td>'+value+'</td>';
function table(headers,rows,grouped=false){
  return '<div class="tablewrap" tabindex="0"><table><thead><tr>'+headers.map(t=>'<th scope="col">'+esc(t)+'</th>').join('')+'</tr></thead>'+(grouped?rows:'<tbody>'+rows+'</tbody>')+'</table></div>';
}
const row=cells=>'<tr>'+cells.map(td).join('')+'</tr>';
const columns=(groups,fn)=>groups.map(([label,items,axis])=>'<tr class="axis" style="--axis:'+axisColors[axis]+'"><th colspan="5" scope="rowgroup">'+esc(label)+'</th></tr>'+items.map(fn).join('')).join('');
const refs=()=>[...getIndicators(state,unit),...(state.components[unit]??[]).map(c=>({...c,...state.componentVersions?.[key(unit,month,c.id)]}))];
const itemName=id=>refs().find(x=>x.id===id)?.name??id;
function groups(){
  const active=activeIndicators(state,unit,month);
  return axes.map(([label,weight],i)=>[label+' · '+weight+' pontos',active.filter(x=>x.axis===i),i]).filter(([,items])=>items.length);
}
function message(value,error=false){feedback.className='statusline'+(error?' error':'');feedback.textContent=value;}
async function commit(change,label,reason=''){
  if(operationalSession){
    if(operationalWrite)throw Error('Aguarde a gravação em andamento.');
    const session=operationalSession,selectedUnit=unit;
    const updated=structuredClone(state);
    change(updated);
    operationalWrite=true;
    try{
      const revision=await saveOperations(session.token,selectedUnit,session.revisions.get(selectedUnit)??0,unitPayload(updated,selectedUnit),reason);
      if(operationalSession!==session)return;
      session.revisions.set(selectedUnit,revision);
      state=updated;
      try{
        await reloadOperations(session);
        if(operationalSession===session){render();message('Alterações gravadas no Supabase.');}
      }catch{
        if(operationalSession===session){render();message('Alterações gravadas. Use Atualizar dados para sincronizar o histórico.');}
      }
    }finally{operationalWrite=false;}
    return;
  }
  const updated=structuredClone(state);
  change(updated);
  localStorage.setItem(storageKey,JSON.stringify(updated));
  state=updated;
  render();
  message(label);
}
async function reloadOperations(session){
  const snapshot=await loadOperations(session.token);
  if(operationalSession!==session)return;
  session.revisions=new Map(snapshot.units.map(row=>[row.unit_id,row.revision]));
  state=operationalState(demo(),snapshot);
}
function input(name,value,label,attrs=''){return '<input name="'+esc(name)+'" aria-label="'+esc(label)+'" value="'+esc(value??'')+'" '+attrs+'>';}
function numericInput(name,value,label){return input(name,typeof value==='number'?value:'',label,'type="text" inputmode="decimal" placeholder="Sem lançamento"');}
function action(label,kind,id=''){return '<button type="button" data-action="'+kind+'" data-id="'+esc(id)+'">'+esc(label)+'</button>';}
function configureView(){
  const item=refs().find(x=>x.id===configId)??getIndicators(state,unit)[0];
  const isComponent=item.id.startsWith('prod-');
  const allowed=months.filter(m=>!isComponent||item.from<=m&&m<=item.to);
  const selected=allowed.includes(month)?month:allowed[0];
  const checked=(state.applicability[key(unit,selected,item.id)]??isComponent)?' checked':'';
  const interval=selected=>allowed.map(m=>option(m,period(m),selected)).join('');
  return metaGrid()+`<details class="card"><summary>Configuração por intervalo de competências</summary><h3 class="subhead">Metas e aplicabilidade por competência</h3>
    <form class="form-grid" data-form="config" data-id="${esc(item.id)}">
      <label>Indicador ou componente<select id="config-item">${refs().map(x=>option(x.id,x.name,item.id)).join('')}</select></label>
      <label>Meta (${esc(item.measure)})${numericInput('goal',target(state,unit,selected,item.id),'Nova meta')}</label>
      <label>De<select name="from">${interval(selected)}</select></label><label>Até<select name="to">${interval(selected)}</select></label>
      <label>Justificativa ou referência${input('reason','','Justificativa ou referência','required maxlength="240"')}</label>
      <label class="inline"><input type="checkbox" name="enabled"${checked}> Aplicável no intervalo</label>
      <button class="primary">Salvar configuração</button>
    </form><p class="muted">Use o mesmo mês nos dois campos para revisar apenas uma competência. Campo de meta vazio deixa a meta pendente no intervalo.</p>
    <div class="monthgrid">${months.map(m=>`<div class="month ${m===month?'selected':''}">${period(m)}<b>${fmt(target(state,unit,m,item.id),item.measure)}</b><small>${(isComponent?activeComponents(state,unit,m):activeIndicators(state,unit,m)).some(x=>x.id===item.id)?'Aplicável':'Fora da configuração'}</small></div>`).join('')}</div></details>
    <section class="card"><div class="toolbar"><h3>Produção contratualizada</h3>${action('Configurar produção','view','production')}</div></section>`+auditView();
}
function auditValue(value,measure){
  if(value&&Object.hasOwn(value,'value'))return esc(value.value===null?'Sem lançamento':fmt(value.value,measure));
  if(value&&Object.hasOwn(value,'status'))return esc(value.status);
  if(typeof value==='string')return esc(value);
  if(value===null)return '—';
  if(value&&Object.hasOwn(value,'goal')&&Object.hasOwn(value,'enabled')){
    const goal=value.goal==null?'Sem meta definida':fmt(value.goal,measure);
    return '<strong>Meta:</strong> '+esc(goal)+'<br><strong>Aplicável:</strong> '+(value.enabled?'Sim':'Não');
  }
  return '<pre>'+esc(JSON.stringify(value,null,2))+'</pre>';
}
function auditView(){
  const events=state.audit.filter(item=>item.unit===unit&&item.month===month);
  if(!events.length)return '';
  const measures=new Map(refs().map(item=>[item.id,item.measure]));
  return '<details class="card audit"><summary>Histórico de alterações · '+events.length+'</summary>'+
    table(['Data e hora','Indicador','Ação','Antes','Depois','Justificativa'],events.map(e=>row([
      esc(new Date(e.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})),esc(itemName(e.item)),esc(e.action),
      auditValue(e.before,measures.get(e.item)),auditValue(e.after,measures.get(e.item)),esc(e.reason)
    ])).join(''))+'</details>';
}
function complianceView(edit){
  return '<section class="card"><h3>Itens de conformidade</h3>'+conformity.map(id=>{
    const item=state.compliance[key(unit,month,id)]??{status:'Pendente',evidence:''};
    if(!edit)return '<p>'+esc(id)+' · '+chip(item.status)+'</p>';
    return '<form class="controls subhead" data-form="compliance" data-id="'+esc(id)+'"><div><label>'+esc(id)+'</label><select name="status">'+complianceOptions(id).map(x=>option(x,x,item.status)).join('')+'</select></div>'+((wasSent(state,unit,month)||item.status!=='Pendente')?'<label>Motivo da alteração'+input('reason','','Motivo da alteração','maxlength="240"')+'</label>':'')+'<button>Salvar</button></form>';
  }).join('')+'</section>';
}
function launchView(){
  if(!groups().length)return '<section class="card"><h3>Unidade sem indicadores configurados</h3><p>Defina os indicadores aplicáveis e as metas para esta competência.</p>'+(allowed(profile,'config')?action('Configurar indicadores','config'):'')+'</section>';
  const hasProduction=activeIndicators(state,unit,month).some(x=>x.id==='producao');
  const fields=item=>{
    const id=item.id;
    const e=entry(state,unit,month,id),score=evaluation(state,unit,month,id);
    const resultInput=item.measure==='situação'
      ?'<select name="value-'+esc(id)+'" aria-label="Resultado de '+esc(item.name)+'">'+
        option('','Sem lançamento',String(e.value??''))+option('1','Dentro do orçamento',String(e.value))+option('0','Fora do orçamento',String(e.value))+'</select>'
      :numericInput('value-'+id,e.value,'Resultado de '+item.name);
    return row([esc(item.name)+(item.notes?'<small class="row-note muted" style="display:block">'+esc(item.notes)+'</small>':''),esc(fmt(score.goal,item.measure)),id==='producao'?esc(fmt(score.result,'%')):resultInput,
      '<label class="inline"><input type="checkbox" name="na-'+id+'"'+(e.value==='NA'?' checked':'')+'>Não aplicável</label>',
      e.value==='NA'?chip('Não aplicável'):score.result===null?chip('Sem lançamento'):chip('Lançado')]);
  };
  const components=production(state,unit,month).components;
  const sent=wasSent(state,unit,month);
  const pending=totals(state,unit,month,conformity).pending;
  const status=sent?(competenceState(state,unit,month)==='Fechada'?'Fechada · aceita correções com motivo':'Enviada · aguardando dados para fechar'):'Rascunho · ainda não enviado';
  return '<form class="card result-form" data-form="launch"><div class="toolbar"><h3>Resultados da competência</h3>'+chip(status)+'</div><p class="muted">'+pending+' indicador(es) com pontuação pendente. Informe zero quando o realizado for zero.</p>'+
    table(['Indicador','Meta do mês','Realizado','Aplicabilidade','Lançamento'],columns(groups(),fields))+
    (hasProduction?'<h3 class="subhead">Produção contratualizada · componentes</h3>'+
      (components.length?table(['Componente','Meta do mês','Realizado','Aplicabilidade','Cumprimento'],components.map(c=>{
        const e=entry(state,unit,month,c.id);
        return row([esc(c.name),esc(fmt(c.goal,c.measure)),numericInput('value-'+c.id,c.value,'Realizado de '+c.name),'<label class="inline"><input type="checkbox" name="na-'+esc(c.id)+'"'+(e.value==='NA'?' checked':'')+'>Não aplicável</label>',fmt(c.ratio,'%')]);
      }).join('')):'<p class="muted">Configure os componentes de produção desta unidade para liberar o lançamento.</p>')+
      '<p class="muted">Informe zero quando o realizado for zero. Valores em branco permanecem como sem lançamento.</p>':'')+
    '<div class="controls scroll-actions"><label>Motivo da alteração'+input('reason','','Motivo da alteração','maxlength="240" placeholder="Preencha ao corrigir ou complementar após o envio"')+'</label>'+
    '<button class="primary">'+(sent?'Salvar alterações':'Salvar rascunho')+'</button>'+
    (sent?'':'<button type="submit" name="intent" value="send">Enviar lançamentos</button>')+
    '</div></form>'+complianceView(true)+auditView();
}
function scoreCard(){
  const t=totals(state,unit,month,conformity);
  const metric=(label,value,icon,style='',axis=null)=>'<div class="metric '+style+'"><label><span aria-hidden="true">'+icon+'</span> '+esc(label)+'</label>'+
    (axis===null?'<b>'+esc(value)+'</b>':'<button type="button" data-action="score-detail" data-id="'+axis+'"><b>'+esc(value)+'</b></button>')+'</div>';
  return '<div class="score-strip">'+metric('Nota bruta',fmt(t.base)+' / 100','▤')+metric('Conformidade',t.base===null?'—':String(t.discount?-t.discount:0),'✓')+
    metric(t.ready?'Nota final · '+scoreLevel(t.final):'Nota parcial',fmt(t.final)+' / 100','★','score-primary'+(t.ready?' score-band-'+scoreBand(t.final).id:''),'')+
    axes.map(([label,max],i)=>metric(label,(t.scored?fmt(t.scores[i]):'—')+' / '+max,['◈','✚','▦','◉'][i],'score-axis axis-'+i,i)).join('')+'</div>';
}
function compareResult(item,competence){
  if(!competence||!activeIndicators(state,unit,competence).some(i=>i.id===item.id))return '<span class="muted">—</span>';
  const result=evaluation(state,unit,competence,item.id);
  return compareValue(result,item.measure);
}
function formatContribution(value){
  return value==null?'—':fmt(value)+' p.p.';
}
function compareValue({result,goal,points,met,ratio,contribution},measure){
  const hit=met??(points==null?null:points>0);
  const status=hit===null?'':hit?'met':'missed';
  return '<div class="compare-value '+status+'"><strong><span aria-hidden="true">'+(status==='met'?'✓ ':status==='missed'?'× ':'')+'</span>'+fmt(result,measure)+'</strong>'+
    '<small>Meta '+fmt(goal,measure)+(points==null?'':' · '+fmt(points)+' pts')+'</small>'+
    (ratio===undefined?'':'<small>Cumprimento '+fmt(ratio,'%')+' · Contribuição '+formatContribution(contribution)+'</small>')+'</div>';
}
function resultTrend(item,forMonth=m=>activeIndicators(state,unit,m).some(i=>i.id===item.id)?evaluation(state,unit,m,item.id):{}){
  const periods=months.filter(m=>m<=month);
  const data=periods.map(forMonth);
  const finite=data.flatMap(x=>[x.result,x.goal]).filter(Number.isFinite);
  if(!finite.length)return '<span class="muted">—</span>';
  const low=Math.min(0,...finite),high=Math.max(0,...finite),scale=high-low||1;
  const span=320/periods.length,x=i=>(i+.5)*span,y=v=>47-(v-low)*43/scale;
  const path=data.map((d,i)=>Number.isFinite(d.goal)?(i>0&&Number.isFinite(data[i-1].goal)?'L':'M')+x(i)+','+y(d.goal):'').join(' ');
  const bars=data.map((d,i)=>{
    const detail=period(periods[i])+' · Realizado '+fmt(d.result,item.measure)+' · Meta '+fmt(d.goal,item.measure);
    const hit=d.met??(d.points==null?null:d.points>0);
    const rect=Number.isFinite(d.result)?'<rect x="'+(x(i)-span*.29)+'" y="'+Math.min(y(0),y(d.result))+'" width="'+span*.58+'" height="'+Math.max(1,Math.abs(y(0)-y(d.result)))+'" rx="2" class="'+(hit===null?'neutral':hit?'met':'missed')+'"/>':'';
    const marker=Number.isFinite(d.goal)?'<circle class="compare-goal" cx="'+x(i)+'" cy="'+y(d.goal)+'" r="2"/>':'';
    return '<g><title>'+esc(detail)+'</title>'+rect+marker+'<text x="'+x(i)+'" y="60" class="'+(periods[i]===month?'selected':'')+'">'+esc(period(periods[i]).split(' ')[0])+'</text></g>';
  }).join('');
  return '<svg class="compare-chart" viewBox="0 0 320 64" role="img" aria-label="'+esc('Evolução de '+item.name)+'"><line x1="0" y1="'+y(0)+'" x2="320" y2="'+y(0)+'" class="compare-axis"/>'+bars+'<path d="'+path+'" class="compare-goal-line"/></svg>';
}
function meetingView(){
  const previous=previousMonth();
  const applicable=getIndicators(state,unit).filter(i=>[month,previous].some(m=>m&&activeIndicators(state,unit,m).some(x=>x.id===i.id)));
  const productionMonths=new Map(months.filter(m=>m<=month&&activeIndicators(state,unit,m).some(i=>i.id==='producao'))
    .map(m=>[m,production(state,unit,m).components]));
  const componentById=new Map([...(productionMonths.get(previous)??[]),...(productionMonths.get(month)??[])].map(c=>[c.id,c]));
  function componentData(id,m){
    const c=productionMonths.get(m)?.find(x=>x.id===id);
    return c?{result:c.value,goal:c.goal,ratio:c.ratio,contribution:c.contribution,met:c.ratio===null?null:c.ratio>=100}:null;
  }
  const comparison=axes.map(([label],axis)=>{
    const members=applicable.filter(i=>i.axis===axis);
    if(!members.length)return '';
    return '<tbody><tr class="axis" style="--axis:'+axisColors[axis]+'"><th colspan="4">'+esc(label)+'</th></tr></tbody>'+
      members.map(item=>{
        const hasComponents=item.id==='producao'&&componentById.size>0;
        const label=hasComponents?productionToggle('production-comparison',item.name):
          '<button type="button" class="link compare-indicator" data-action="detail" data-id="'+esc(item.id)+'">'+esc(item.name)+'</button>';
        const parent='<tbody>'+row([label,compareResult(item,month),compareResult(item,previous),resultTrend(item)])+'</tbody>';
        if(!hasComponents)return parent;
        const children=[...componentById.values()].map(component=>{
          const valueFor=m=>componentData(component.id,m);
          const cell=m=>{
            const value=valueFor(m);
            return value?compareValue(value,component.measure):'<span class="muted">—</span>';
          };
          return '<tr class="comparison-component"><th scope="row"><span aria-hidden="true">↳</span> '+esc(component.name)+'</th>'+
            td(cell(month))+td(cell(previous))+td(resultTrend(component,m=>valueFor(m)??{}))+'</tr>';
        }).join('');
        return parent+'<tbody id="production-comparison"'+(expandedProduction.has('production-comparison')?'':' hidden')+'>'+children+'</tbody>';
      }).join('');
  }).join('');
  return scoreCard()+'<section class="card unit-comparison"><div class="toolbar"><h3>Comparativo por categoria</h3><p class="muted">■ Realizado <span class="dash-meta-label">━ Meta</span></p></div>'+
    (comparison?table(['Indicador',period(month),previous?period(previous):'Mês anterior','Evolução'],comparison,true):'<p>Sem indicadores nas competências selecionadas.</p>')+
    '</section><details class="comparison-conformity"><summary>Itens de conformidade</summary>'+complianceView(false)+'</details>';
}
function detail(id){
  const item=getIndicators(state,unit).find(x=>x.id===id);
  if(!item)return;
  let content='<h2>'+esc(item.name)+'</h2><p>'+esc(unit+' · '+period(month))+'</p>'+presentationIndicatorRules(item);
  if(id==='producao'){
    const {components}=production(state,unit,month);
    content+=table(['Componente','Meta','Realizado','Cumprimento','Contribuição'],components.map(c=>row([
      esc(c.name),fmt(c.goal),fmt(c.value),fmt(c.ratio,'%'),formatContribution(c.contribution)
    ])).join(''));
  }
  const series=months.map(m=>activeIndicators(state,unit,m).some(x=>x.id===id)?evaluation(state,unit,m,id):null);
  content+='<h3 class="subhead">Histórico de pontuação</h3><ol class="trend">'+series.map((point,i)=>{
    const value=point?.points;
    const label=period(months[i])+' · '+fmt(value)+' pts · Meta '+fmt(point?.goal,item.measure);
    return '<li class="'+(months[i]===month?'active ':'')+(value==null?'':value?'met':'missed')+'" title="'+esc(label)+'"><div class="trend-slot">'+(value==null?'':'<i style="height:'+Math.max(3,Math.round(value/item.weight*100))+'%"></i>')+'</div>'+esc(period(months[i]).split(' ')[0])+'</li>';
  }).join('')+'</ol>'+table(['Competência','Meta','Resultado','Pontos'],months.map((m,i)=>row([
    esc(period(m)),fmt(series[i]?.goal,item.measure),fmt(series[i]?.result,item.measure),fmt(series[i]?.points)
  ])).join(''));
  $('detail').innerHTML='<button type="button" class="right" data-action="close">Fechar</button>'+content;
  $('detail').showModal();
}
function previousMonth(){return months[months.indexOf(month)-1];}
function metaGrid(){
  return '<section class="card"><div class="toolbar"><h3>Grade de metas · '+esc(period(month))+'</h3>'+
    (previousMonth()?action('Copiar metas de '+period(previousMonth()),'copy-targets'):'')+'</div>'+
    '<p class="muted">A cópia preenche a grade para revisão. Salvar grava apenas '+esc(period(month))+'.</p>'+
    '<form data-form="meta-grid">'+table(['Indicador ou componente','Medida','Aplicável','Meta do mês'],refs().filter(i=>!i.from||i.from<=month&&month<=i.to).map(i=>{
      const enabled=state.applicability[key(unit,month,i.id)]??i.id.startsWith('prod-');
      return row([esc(i.name)+(i.id.startsWith('prod-')?' <small class="muted">Produção</small>':''),esc(i.measure),
        '<input type="checkbox" name="enabled-'+esc(i.id)+'" aria-label="Aplicável '+esc(i.name)+'"'+(enabled?' checked':'')+'>',
        numericInput('goal-'+i.id,target(state,unit,month,i.id),'Meta de '+i.name)]);
    }).join(''))+
    '<div class="controls scroll-actions"><label>Justificativa ou referência'+input('reason','','Justificativa ou referência','required maxlength="240"')+'</label><button class="primary">Salvar metas do mês</button></div></form></section>';
}
function copyTargets(){
  const from=previousMonth(),form=document.querySelector('[data-form="meta-grid"]');
  let count=0;
  for(const item of refs()){
    const field=form.elements.namedItem('goal-'+item.id);
    const check=form.elements.namedItem('enabled-'+item.id);
    if(!field||!check)continue;
    const active=item.id.startsWith('prod-')?activeComponents(state,unit,from):activeIndicators(state,unit,from);
    if(!active.some(i=>i.id===item.id))continue;
    const value=target(state,unit,from,item.id);
    if(value===null)continue;
    field.value=String(value);
    if(state.applicability[key(unit,month,item.id)]===undefined)check.checked=true;
    count++;
  }
  message(count?count+' meta(s) copiadas para a grade. Revise e salve o mês selecionado.':'O mês anterior não tem metas aplicáveis para copiar.');
}
function dashboard(){
  const switcher='<div class="presentation-switch">'+action('Indicadores','dash-all')+action('Produção contratualizada','dash-production')+'</div>';
  const items=refs().filter(i=>(dashMode==='production'?i.id.startsWith('prod-'):!i.id.startsWith('prod-'))&&months.some(m=>(i.id.startsWith('prod-')?activeComponents(state,unit,m):activeIndicators(state,unit,m)).some(x=>x.id===i.id)));
  const item=items.find(i=>i.id===dashId)??items[0];
  if(!item)return switcher+'<section class="card"><h3>Sem indicadores configurados para a unidade</h3></section>';
  const series=months.map(m=>{
    if(!item.id.startsWith('prod-'))return activeIndicators(state,unit,m).some(x=>x.id===item.id)?evaluation(state,unit,m,item.id):{};
    if(!activeComponents(state,unit,m).some(x=>x.id===item.id))return {};
    return {result:entry(state,unit,m,item.id).value,goal:target(state,unit,m,item.id)};
  });
  const data=series.flatMap(x=>[x.result,x.goal]).filter(Number.isFinite);
  const lo=Math.min(0,...data),hi=Math.max(0,...data),range=hi-lo||1;
  const plot=series.map((x,i)=>{
    const bars=[['realizado',x.result],['meta',x.goal]].filter(([,v])=>Number.isFinite(v)).map(([name,v])=>
      '<i class="'+name+'" style="--pos:'+((Math.min(0,v)-lo)/range*100)+'%;--size:'+(Math.abs(v)/range*100)+'%"></i>').join('');
    return '<li title="'+esc(period(months[i])+' · Realizado '+fmt(x.result,item.measure)+' · Meta '+fmt(x.goal,item.measure))+'"><span class="dash-bar">'+bars+'</span><small>'+esc(period(months[i]).split(' ')[0])+'</small></li>';
  }).join('');
  return switcher+'<section class="card"><div class="toolbar"><h3>Evolução mensal dos indicadores</h3><label>Indicador<select id="dashboard-indicator">'+items.map(i=>option(i.id,i.name,item.id)).join('')+'</select></label></div>'+
    '<p class="muted">■ Realizado <span class="dash-meta-label">■ Meta</span></p><div class="tablewrap"><ol class="dash-chart">'+plot+'</ol></div>'+
    table(['Competência','Meta vigente','Realizado','Pontuação'],series.map((x,i)=>row([esc(period(months[i])),fmt(x.goal,item.measure),fmt(x.result,item.measure),fmt(x.points)])).join(''))+'</section>';
}
function monthlyStandings(competence){
  const rows=getUnits(state).map(([id,name])=>({id,name,...totals(state,id,competence,conformity)}))
    .sort((a,b)=>Number(b.ready)-Number(a.ready)||(b.final??-1)-(a.final??-1)||a.id.localeCompare(b.id));
  let position=0,last=null;
  return rows.map(row=>{
    if(row.ready&&row.final!==last){position++;last=row.final;}
    return {...row,position:row.ready?position:null};
  });
}
function scoreMark(value,suffix='',formatValue=fmt,complete=true){
  if(value==null)return '—';
  const band=complete?scoreBand(value):null;
  const cls=band?'score-band-'+band.id:'score-partial';
  return '<strong class="score-mark '+cls+'" title="'+(band?.label??'Nota parcial')+'">'+
    esc(formatValue(value)+suffix)+'<span class="matrix-sr">. '+(band?.label??'Nota parcial')+'</span></strong>';
}
function scoreLegend(){
  const levels=scoreBands.map(({id,label,min},index)=>{
    const range=index===0?'91 a 100':min===0?'Abaixo de 61':min+' a <'+scoreBands[index-1].min;
    return '<li class="score-band-'+id+'"><strong>'+label+'</strong> <span>'+esc(range)+'</span></li>';
  }).join('');
  return '<aside class="score-legend" aria-label="Legenda da nota final"><strong>Faixas da nota final</strong><ul>'+levels+'</ul></aside>';
}
function ranking(){
  const scoped=unitScope(profile,getUnits(state));
  const permitted=new Set(scoped.map(([id])=>id));
  const annual=months.map(monthlyStandings);
  const rows=getUnits(state).map(([id,name])=>{
    const complete=annual.map(rs=>rs.find(r=>r.id===id)).filter(r=>r?.ready);
    const mean=complete.length?complete.reduce((sum,r)=>sum+r.final,0)/complete.length:null;
    return {id,name,mean,count:complete.length};
  }).sort((a,b)=>(b.mean??-1)-(a.mean??-1)||a.id.localeCompare(b.id));
  let position=0,last=null;
  const overall=rows.map(r=>{
    if(r.mean!==null&&r.mean!==last){position++;last=r.mean;}
    return {...r,position:r.mean===null?null:position};
  }).filter(r=>permitted.has(r.id));
  const unitLabel=(id,name)=>'<strong class="rank-unit-code">'+esc(id)+'</strong><span class="rank-unit-name">'+esc(name)+'</span>';
  const cell=r=>r?.ready?'<span class="rank-cell"><span class="rank-place">'+r.position+'º</span>'+scoreMark(r.final,' pts')+'</span>'
    :r?.final!==null&&r?.final!==undefined?'<span class="rank-cell">'+scoreMark(r.final,' pts',fmt,false)+'<small>Parcial</small></span>'
    :'<span class="rank-missing" aria-label="Sem pontuação">—</span>';
  const matrix=overall.map(({id,name,position,mean,count})=>'<tr><th scope="row">'+unitLabel(id,name)+'</th>'+
    '<td class="rank-year-cell">'+(position===null?'—':'<strong>'+position+'º</strong>')+'</td>'+
    '<td class="rank-year-cell">'+scoreMark(mean,'',value=>annualMeanFormat.format(value))+'</td>'+
    '<td class="rank-year-cell">'+count+'</td>'+
    annual.map(rs=>td(cell(rs.find(r=>r.id===id)))).join('')+'</tr>').join('');
  const headings=months.map(m=>'<th scope="col">'+esc(period(m).split(' ')[0])+'</th>').join('');
  return '<section class="card rank-card ranking-combined"><div class="tablewrap" tabindex="0" aria-label="Classificação anual e notas por mês"><table>'+
    '<thead><tr><th class="rank-fixed-unit" rowspan="2" scope="col">Unidade</th><th colspan="3" scope="colgroup">Classificação anual</th>'+
    '<th colspan="'+months.length+'" scope="colgroup">Notas por mês</th></tr>'+
    '<tr><th scope="col">Posição</th><th scope="col">Média</th><th scope="col">Meses avaliados</th>'+headings+'</tr></thead>'+
    '<tbody>'+matrix+'</tbody></table></div>'+
    '<p class="muted ranking-average-note">A média anual considera as competências completas.</p></section>';
}

function adminView(){
  const existing=accounts(state).find(a=>a.id===editingAccount&&a.id!=='admin'&&!a.fixed);
  return '<section class="card"><h3>Usuários e permissões</h3>'+
    table(['Usuário','Perfil','Escopo','Ações'],accounts(state).map(p=>row([esc(p.name),esc(roles[p.role].label),esc(p.unit||'Todas as unidades'),p.id==='admin'||p.fixed?'—':action('Editar permissões','edit-account',p.id)])).join(''))+
    '<h3 class="subhead">'+(existing?'Editar permissões':'Novo usuário')+'</h3><form class="form-grid" data-form="account"><input type="hidden" name="id" value="'+esc(existing?.id??'')+'">'+
    '<label>Nome'+input('name',existing?.name,'Nome do usuário','required maxlength="100"')+'</label><label>Perfil<select name="role">'+Object.entries(roles).map(([id,r])=>option(id,r.label,existing?.role??'gestores')).join('')+'</select></label>'+
    '<label>Escopo para Gestores<select name="unit">'+option('','Todas as unidades',existing?.unit??'')+getUnits(state).map(([id,name])=>option(id,name,existing?.unit)).join('')+'</select></label><button class="primary">Salvar permissões</button>'+
    (existing?action('Cancelar','cancel-account'):'')+'</form></section>'+
    '<section class="card"><h3>Nova unidade avaliada</h3><form class="form-grid" data-form="add-unit"><label>Sigla'+input('code','','Sigla','required maxlength="15"')+'</label><label>Nome'+input('name','','Nome da unidade','required maxlength="120"')+'</label><button class="primary">Cadastrar unidade</button></form></section>'+
    '<section class="card"><h3>Novo indicador institucional</h3><form class="form-grid" data-form="add-indicator"><label>Nome'+input('name','','Nome do indicador','required maxlength="120"')+'</label><label>Medida'+input('measure','','Unidade de medida','required maxlength="30"')+'</label><label>Eixo<select name="axis">'+axes.map(([label],i)=>option(String(i),label,'0')).join('')+'</select></label><label>Peso simulado'+numericInput('weight',null,'Peso simulado')+'</label><label>Critério<select name="direction"><option value="ge">Maior ou igual</option><option value="le">Menor ou igual</option></select></label><button class="primary">Cadastrar indicador</button></form></section>';
}

function contextControls(scoped){
  return '<div class="context-controls"><label>Unidade<select id="unit">'+scoped.map(([id,name])=>option(id,id+' · '+name,unit)).join('')+'</select></label>'+
    '<label>Competência<select id="month">'+periodOptions(month)+'</select></label>'+chip(competenceState(state,unit,month))+'</div>';
}
function pendingView(){
  const data=unitScope(profile,getUnits(state)).map(([id,name])=>{
    const items=activeIndicators(state,id,month);
    return {id,name,targets:items.filter(i=>target(state,id,month,i.id)===null).length,
      entries:items.filter(i=>evaluation(state,id,month,i.id).result===null).length,
      conformity:conformity.filter(i=>{const c=state.compliance[key(id,month,i)];return !['Cumpriu','Não cumpriu',reopenedForAdjustment,...complianceExceptions].includes(c?.status);}).length,
      configured:items.length};
  });
  return '<section class="card"><h3>Pendências por unidade</h3>'+
    table(['Unidade','Sem meta','Sem lançamento','Conformidade','Competência'],data.map(r=>row([
      action(r.id+' · '+r.name,'pending-unit',r.id),r.configured?r.targets:'—',r.configured?r.entries:'—',r.conformity,chip(competenceState(state,r.id,month))
    ])).join(''))+'</section>';
}
const expandedProduction=new Set();
function productionToggle(id,label,iconOnly=false){
  const open=expandedProduction.has(id);
  return '<button class="history-expand" type="button" data-action="toggle-production" aria-expanded="'+open+'" aria-controls="'+id+'"'+(iconOnly?' aria-label="'+esc(label)+'"':'')+'><span aria-hidden="true">'+(open?'▾':'▸')+'</span>'+ (iconOnly?'':' '+esc(label))+'</button>';
}
function historyView(){
  const periods=months.filter(m=>m===month||activeIndicators(state,unit,m).some(i=>evaluation(state,unit,m,i.id).result!==null));
  const indicators=getIndicators(state,unit).filter(i=>periods.some(m=>activeIndicators(state,unit,m).some(x=>x.id===i.id)));
  const components=(state.components[unit]??[]).filter(c=>periods.some(m=>activeComponents(state,unit,m).some(x=>x.id===c.id)));
  if(!indicators.length)return '<section class="card"><h3>Sem indicadores no histórico desta unidade</h3></section>';
  const monthCell=(m,html)=>'<td'+(m===month?' class="history-selected"':'')+'>'+html+'</td>';
  const resultCell=(result,goal,points,measure,met)=>{
    const mark=met===null?'':'<span class="matrix-sr">'+(met?'Meta atingida. ':'Meta não atingida. ')+'</span>';
    return '<span class="history-cell '+(met===null?'':met?'ok':'bad')+'"><strong>'+mark+fmt(result,measure)+'</strong>'+
      '<small>Meta '+fmt(goal,measure)+(points===null?'':' · '+fmt(points)+' pts')+'</small></span>';
  };
  const componentRows=components.map(c=>{
    const display=activeComponents(state,unit,month).find(i=>i.id===c.id)??c;
    return '<tr data-matrix-subrow class="production-component"'+(expandedProduction.has('production-history')?'':' hidden')+'><th class="history-indicator" scope="row"><span aria-hidden="true">↳</span> '+esc(display.name)+'</th>'+periods.map(m=>{
      const active=activeIndicators(state,unit,m).some(i=>i.id==='producao');
      const e=active?production(state,unit,m).components.find(x=>x.id===c.id):null;
      return monthCell(m,e?resultCell(e.value,e.goal,null,e.measure,e.ratio===null?null:e.ratio>=100):'—');
    }).join('')+'</tr>';
  }).join('');
  const rows=axes.map(([label],axis)=>{
    const members=indicators.filter(i=>i.axis===axis);
    if(!members.length)return '';
    const expandable=components.length>0&&members.some(i=>i.id==='producao');
    const count=members.length+(expandable&&expandedProduction.has('production-history')?components.length:0);
    const group=members.map((i,index)=>{
      const expand=expandable&&i.id==='producao';
      const indicatorLabel=['medicamentos-criticos','materiais-criticos'].includes(i.id)
        ?esc(i.name).replace(' - ',' -<br>')
        :esc(i.name);
      const name=expand?productionToggle('production-history',i.name):
        '<button class="link" type="button" data-action="detail" data-id="'+esc(i.id)+'">'+indicatorLabel+'</button>';
      const axisCell=index===0?'<th scope="rowgroup" rowspan="'+count+'" class="matrix-axis matrix-axis-'+axis+'">'+esc(label)+'</th>':'';
      const values=periods.map(m=>{
        if(!activeIndicators(state,unit,m).some(x=>x.id===i.id))return monthCell(m,'—');
        const e=evaluation(state,unit,m,i.id);
        return monthCell(m,resultCell(e.result,e.goal,e.points,i.measure,e.points===null?null:e.points>0));
      }).join('');
      return '<tr>'+axisCell+'<th class="history-indicator" scope="row">'+name+'</th>'+values+'</tr>'+(expand?componentRows:'');
    }).join('');
    return '<tbody'+(expandable?' id="production-history" data-matrix-expandable':'')+'>'+group+'</tbody>';
  }).join('');
  const complianceId='history-compliance';
  const complianceOpen=expandedProduction.has(complianceId);
  const complianceRows=conformity.map(id=>'<tr class="history-compliance-item" data-matrix-subrow'+(complianceOpen?'':' hidden')+'><th class="history-indicator" scope="row">'+esc(id)+'</th>'+
    periods.map(m=>{
      const {label,tone}=complianceResult(m,id);
      return monthCell(m,'<span class="history-cell '+tone+'">'+esc(label)+'</span>');
    }).join('')+'</tr>').join('');
  const complianceGroup='<tbody id="'+complianceId+'" data-matrix-expandable><tr><th class="matrix-axis matrix-axis-4" scope="rowgroup" rowspan="'+(complianceOpen?1+conformity.length:1)+'">Conformidade</th>'+
    '<th class="history-indicator" scope="row">'+productionToggle(complianceId,'Conformidades')+'</th>'+
    periods.map(m=>monthCell(m,complianceDiscount(m))).join('')+'</tr>'+complianceRows+'</tbody>';
  const final=periods.map(m=>{
    const t=totals(state,unit,m,conformity);
    return monthCell(m,scoreMark(t.final,'',fmt,t.ready)+(t.final!==null&&!t.ready?'<small>Parcial</small>':''));
  }).join('');
  return '<section class="card rank-card rank-matrix history-grid" style="--history-months:'+periods.length+'">'+
    '<div class="matrix-scroll matrix-scroll-top" tabindex="0" aria-label="Rolar os meses do histórico" hidden><div aria-hidden="true"></div></div><div class="tablewrap history-scroll matrix-scroll matrix-scroll-table" tabindex="0" aria-label="Histórico mensal"><table><colgroup><col class="history-axis-col"><col class="history-indicator-col"><col class="history-month-col" span="'+periods.length+'"></colgroup><thead><tr><th class="matrix-axis" scope="col">Eixo</th><th class="history-indicator" scope="col">Indicador</th>'+
    periods.map(m=>'<th scope="col"'+(m===month?' class="history-selected" aria-current="date"':'')+'>'+esc(period(m).replace(' de ','/'))+'</th>').join('')+
    '</tr></thead>'+rows+complianceGroup+'<tfoot><tr><td class="matrix-axis"></td><th class="history-indicator" scope="row"><span aria-hidden="true">★</span> Nota final</th>'+final+'</tr></tfoot></table></div></section>';
}
function complianceResult(m,id){
  const status=state.compliance[key(unit,m,id)]?.status;
  const tone=status==='Cumpriu'?'matrix-met':['Não cumpriu',reopenedForAdjustment].includes(status)?'matrix-missed':['Não aplicável',...complianceExceptions].includes(status)?'matrix-exempt':'';
  return {label:status??'—',tone};
}
function complianceDiscount(m){
  if(!conformity.some(id=>state.compliance[key(unit,m,id)]))return '—';
  const discount=totals(state,unit,m,conformity).discount;
  return (discount?'−':'')+fmt(discount)+' pts';
}
function matrixDetails(name,m,goal,measure,score,status){
  const outcome={ 'matrix-met':'Meta atingida','matrix-missed':'Meta não atingida','matrix-exempt':'Não aplicável' };
  return [name,period(m),'Meta: '+(goal==null?'Sem meta definida':fmt(goal,measure)),score,outcome[status]??'Meta não avaliada'].join('\n');
}
function monthlyMatrix(){
  const active=new Map(months.map(m=>[m,new Set(activeIndicators(state,unit,m).map(i=>i.id))]));
  const catalog=getIndicators(state,unit);
  const axisCell=(axis,count)=>'<th scope="rowgroup" rowspan="'+count+'" class="matrix-axis matrix-axis-'+axis+'">'+esc(axes[axis]?.[0]??'Conformidade')+'</th>';
  const indicatorCell=html=>'<th scope="row" class="matrix-indicator">'+html+'</th>';
  const subrow=(id,kind,html)=>'<tr data-matrix-subrow class="'+kind+'"'+(expandedProduction.has(id)?'':' hidden')+'>'+html+'</tr>';
  const header=months.map(m=>'<th scope="col"'+(m===month?' class="matrix-selected" aria-current="date"':'')+'>'+esc(period(m).replace(' de ','/'))+'</th>').join('');
  const cell=(m,value,status='',details='')=>'<td class="'+status+(m===month?' matrix-selected':'')+'"'+
    (details?' tabindex="0" data-matrix-tooltip="'+esc(details)+'"':'')+'>'+value+
    (details?'<span class="matrix-sr">. '+esc(details)+'</span>':'')+'</td>';
  const productionByMonth=matrixProduction();
  const components=new Map([...productionByMonth.values()].flat().map(c=>[c.id,c]));
  const componentRows=[...components.values()].map(c=>{
    const values=months.map(m=>{
      const result=productionByMonth.get(m)?.find(item=>item.id===c.id);
      if(!result)return cell(m,'—');
      const status=result.value==='NA'?'matrix-exempt':result.ratio===null?'':result.ratio>=100?'matrix-met':'matrix-missed';
      const contribution=result.contribution==null?'—':formatContribution(result.contribution);
      return cell(m,esc(fmt(result.value,result.measure)),status,matrixDetails(result.name??c.name,m,result.goal,result.measure,'Contribuição: '+contribution,status));
    }).join('');
    return subrow('matrix-production','matrix-production-component',indicatorCell(action(c.name,'matrix-detail',c.id))+values);
  }).join('');
  function indicatorRow(i,axis){
    const values=months.map(m=>{
      if(!active.get(m).has(i.id))return cell(m,'—');
      const e=evaluation(state,unit,m,i.id);
      const status=e.result==='NA'?'matrix-exempt':e.points===null?'':e.points>0?'matrix-met':'matrix-missed';
      const score=e.points==null?'Sem pontuação':fmt(e.points)+' / '+fmt(i.weight)+' pts';
      return cell(m,esc(fmt(e.result,i.measure)),status,matrixDetails(i.name,m,e.goal,i.measure,'Pontuação: '+score,status));
    }).join('');
    const name=action(i.name,'matrix-detail',i.id);
    if(i.id==='producao'&&components.size){
      const toggle=productionToggle('matrix-production','Componentes de produção',true);
      return '<tr>'+axis+indicatorCell('<div class="matrix-row-controls">'+toggle+name+'</div>')+values+'</tr>'+componentRows;
    }
    return '<tr>'+axis+indicatorCell(name)+values+'</tr>';
  }
  const rows=axes.map((_,axis)=>{
    const indicators=catalog.filter(i=>i.axis===axis&&months.some(m=>active.get(m).has(i.id)));
    if(!indicators.length)return '';
    const id=indicators.some(i=>i.id==='producao')&&components.size?' id="matrix-production" data-matrix-expandable':'';
    const visibleRows=indicators.length+(id&&expandedProduction.has('matrix-production')?components.size:0);
    return '<tbody'+id+'>'+indicators.map((i,index)=>indicatorRow(i,index===0?axisCell(axis,visibleRows):'')).join('')+'</tbody>';
  }).join('');
  const complianceRows=conformity.map(id=>subrow('matrix-compliance','matrix-compliance-item',indicatorCell(esc(id))+months.map(m=>{
    const {label,tone}=complianceResult(m,id);
    return cell(m,esc(label),tone);
  }).join(''))).join('');
  const complianceSummary=months.map(m=>cell(m,complianceDiscount(m))).join('');
  const complianceGroup='<tbody id="matrix-compliance" class="matrix-compliance" data-matrix-expandable><tr>'+axisCell(4,1+(expandedProduction.has('matrix-compliance')?conformity.length:0))+indicatorCell(productionToggle('matrix-compliance','Conformidades'))+
    complianceSummary+'</tr>'+complianceRows+'</tbody>';
  const totalsRow=months.map(m=>{
    const t=totals(state,unit,m,conformity);
    return cell(m,scoreMark(t.final,'',fmt,t.ready)+(t.final!==null&&!t.ready?' <abbr title="Nota parcial">P</abbr>':''));
  }).join('');
  return '<section class="matrix-panel"><div class="matrix-scroll matrix-scroll-top" tabindex="0" aria-label="Rolar os meses da matriz" hidden><div aria-hidden="true"></div></div><div class="matrix-scroll matrix-scroll-table" tabindex="0" aria-label="Resultados mensais por indicador"><table class="monthly-matrix"><colgroup><col class="matrix-axis-column"><col class="matrix-indicator-column"><col class="matrix-month-column" span="12"></colgroup><thead><tr><th scope="col">Eixo</th><th scope="col">Indicador</th>'+
    header+'</tr></thead>'+(rows||'<tbody><tr><td colspan="14">Sem indicadores configurados para a unidade.</td></tr></tbody>')+
    complianceGroup+'<tfoot><tr><td class="matrix-axis"></td><th class="matrix-indicator" scope="row">Nota final</th>'+totalsRow+'</tr></tfoot></table></div>'+
    '<div class="matrix-footer"><div class="matrix-legend"><span class="matrix-met">Atingiu</span><span class="matrix-missed">Não atingiu</span><span class="matrix-exempt">Não aplicável</span><span>— Sem resultado</span><span>P Parcial</span></div></div></section>';
}
let matrixScrollObserver;
function syncMatrixScroll(){
  matrixScrollObserver?.disconnect();
  const top=$('content').querySelector('.matrix-scroll-top');
  if(!top)return;
  const bottom=$('content').querySelector('.matrix-scroll-table');
  const table=bottom.querySelector('table');
  const measure=()=>{
    top.firstElementChild.style.width=bottom.scrollWidth+'px';
    top.hidden=bottom.scrollWidth<=bottom.clientWidth;
    top.scrollLeft=bottom.scrollLeft;
  };
  const sync=(from,to)=>{if(to.scrollLeft!==from.scrollLeft)to.scrollLeft=from.scrollLeft;};
  top.addEventListener('scroll',()=>sync(top,bottom));
  bottom.addEventListener('scroll',()=>sync(bottom,top));
  matrixScrollObserver=new ResizeObserver(measure);
  matrixScrollObserver.observe(bottom);
  matrixScrollObserver.observe(table);
  measure();
}
function matrixProduction(){
  return new Map(months.filter(m=>activeIndicators(state,unit,m).some(i=>i.id==='producao'))
    .map(m=>[m,production(state,unit,m).components]));
}
function matrixDialog(title,content){
  const dialog=$('detail');
  dialog.innerHTML='<button type="button" class="right" data-action="close">Fechar</button><h2 id="matrix-dialog-title">'+esc(title)+'</h2><p>'+esc(unit)+' · 2027</p>'+content;
  dialog.setAttribute('aria-labelledby','matrix-dialog-title');
  if(!dialog.open)dialog.showModal();
}
function matrixDetail(id){
  const indicator=getIndicators(state,unit).find(item=>item.id===id);
  const components=indicator?null:matrixProduction();
  const item=indicator??[...components.values()].flat().find(c=>c.id===id);
  if(!item)return;
  const values=months.map(m=>{
    const configured=indicator
      ?activeIndicators(state,unit,m).some(i=>i.id===id)&&{goal:target(state,unit,m,id),measure:item.measure}
      :components.get(m)?.find(c=>c.id===id);
    return row([esc(period(m)),configured?esc(fmt(configured.goal,configured.measure)):'—']);
  }).join('');
  const weight=indicator?fmt(item.weight)+' pontos':'Sem peso individual';
  const rules=indicator?presentationIndicatorRules(item):'<p><strong>Fonte:</strong> '+esc(dictionarySource(id))+'</p>';
  matrixDialog(item.name,'<p><strong>Peso:</strong> '+weight+'</p>'+rules+table(['Competência','Meta'],values));
}
function productionSetup(){
  const list=state.components[unit]??[];
  const changing=list.find(c=>c.id===componentEdit);
  const active=changing&&(state.componentVersions?.[key(unit,month,changing.id)]??changing);
  return '<section class="card" id="production-setup"><div class="toolbar"><h3>Produção contratualizada · '+esc(unit)+'</h3></div>'+
    (list.length?table(['Componente','Medida','Vigência original','Ações'],list.map(i=>{
      const rowItem=state.componentVersions?.[key(unit,month,i.id)]??i;
      return row([esc(rowItem.name),esc(rowItem.measure),period(i.from)+' – '+period(i.to),action('Revisar vigência','edit-component',i.id)]);
    }).join('')):'<p class="muted">Nenhum componente cadastrado.</p>')+
    '<h3 class="subhead">'+(changing?'Revisar componente a partir de uma competência':'Novo componente')+'</h3>'+
    '<form class="form-grid" data-form="'+(changing?'revise-component':'component')+'" data-id="'+esc(changing?.id??'')+'">'+
    '<label>Nome'+input('name',active?.name,'Nome do componente','required maxlength="100"')+'</label>'+
    '<label>Unidade de medida'+input('measure',active?.measure,'Unidade de medida','required maxlength="45"')+'</label>'+
    '<label>'+ (changing?'Aplicar a partir de':'Início da vigência') +'<select name="from">'+periodOptions(changing&&month<changing.from?changing.from:month)+'</select></label>'+
    '<label>Fim da vigência<select name="to">'+periodOptions(changing?.to??months.at(-1))+'</select></label>'+
    (changing?'<label>Justificativa'+input('reason','','Justificativa','required maxlength="200"')+'</label>':'')+
    '<button class="primary">'+(changing?'Salvar revisão':'Cadastrar componente')+'</button>'+
    (changing?action('Cancelar','cancel-component'):'')+'</form></section>';
}
function scoreExplanation(axis){
  const t=totals(state,unit,month,conformity);
  const scoped=activeIndicators(state,unit,month).filter(i=>axis===''||i.axis===Number(axis));
  $('detail').innerHTML='<button type="button" class="right" data-action="close">Fechar</button><h2>'+esc(axis===''?'Composição da nota':axes[Number(axis)]?.[0])+'</h2>'+
    table(['Indicador','Meta','Realizado','Pontos'],scoped.map(i=>{const e=evaluation(state,unit,month,i.id);return row([esc(i.name),fmt(e.goal,i.measure),fmt(e.result,i.measure),fmt(e.points)]);}).join(''))+
    (axis===''?'<p>Nota bruta '+fmt(t.base)+' · Desconto '+fmt(t.discount)+' · '+(t.ready?'Nota final ':'Nota parcial ')+scoreMark(t.final,'',fmt,t.ready)+'</p>'+complianceView(false):'');
  $('detail').showModal();
}
const dictionarySources={
  operacional:'Sistema financeiro',orcamento:'Sistema financeiro',producao:'Painel / Effettivo',
  mortalidade:'DRG',drg:'DRG',giro:'SISCORE','medicamentos-criticos':'SISCORE',
  'materiais-criticos':'SISCORE','metas-contratualizadas':'Effettivo','metas-qualidade':'Effettivo'
};
const dictionaryFormulas={
  faturamento:'(Produção realizada ÷ produção faturada) × 100.',
  producao:'(Componentes que atingiram a meta ÷ total de componentes aplicáveis) × 100.',
  'medicamentos-criticos':'(Medicamentos padronizados em nível crítico de cobertura ÷ total de medicamentos padronizados ativos) × 100.',
  'materiais-criticos':'(Itens de material hospitalar padronizados em nível crítico de cobertura ÷ total de itens de material hospitalar padronizados ativos) × 100.'
};
function dictionaryGoal(item,value){
  if(value==null)return '—';
  if(item.id==='operacional'&&value===0)return 'Equilíbrio ou superávit (≥ 0%)';
  const operator={ge:'≥ ',le:'≤ '}[item.direction]??'';
  return operator+fmt(value,item.measure);
}
const dictionaryImportedPercentages=new Set(['faturamento','medicamentos-criticos','materiais-criticos']);
function dictionaryCriteria(item,goal){
  if(item.id==='operacional')return '20 pts a partir de 0%; 10 pts de −1% a menos de 0%; 5 pts de −2% a menos de −1% (−2% exatos valem 5 pts); 0 pt abaixo de −2%.';
  if(item.id==='producao'){
    const scoring='A pontuação é '+fmt(item.weight)+' pts se o percentual calculado for igual à meta da competência. Com meta de 100%, todos os componentes aplicáveis precisam atingir suas próprias metas. Fora da meta, 0 pt.';
    return scoring+' Sem componentes configurados, sem meta válida ou com resultado de componente faltando, a pontuação fica pendente.';
  }
  const points=fmt(item.weight)+' pts';
  if(item.id==='orcamento')return points+' quando a situação do orçamento coincide com a meta configurada. Fora da meta, 0 pt.';
  const comparison={ge:'igual ou superior à',le:'igual ou inferior à',eq:'igual à'}[item.direction];
  const goalText=goal==null?'': ' ('+fmt(goal,item.measure)+')';
  return points+' quando o resultado lançado é '+comparison+' meta da competência'+goalText+'. Fora da meta, 0 pt.';
}
function dictionaryMetadata(id){
  return (sharedDictionaryEnabled?sharedDictionary[id]:state.dictionaryMetadata?.[id])??{};
}
function dictionarySource(id){
  return (dictionaryMetadata(id).source??dictionarySources[id])||'Não informada';
}
function dictionaryFields(id,defaultCriteria,{editable=true}={}){
  const saved=dictionaryMetadata(id);
  const formula=saved.formula??dictionaryFormulas[id]??'';
  const legacyOperationalCriteria="20 pts a partir de 0%; 15 pts de −1% a menos de 0%; 5 pts de −2% a menos de −1%; 0 pt abaixo de −3%. De −3% a menos de −2%, a regra aguarda definição.";
  const savedCriteria=id==='operacional'&&saved.criteria?.replace(/\s+/g,' ').trim()===legacyOperationalCriteria?'':saved.criteria;
  const criteria=savedCriteria||defaultCriteria;
  const field=(name,label,value,limit)=>'<label>'+label+'<textarea name="'+name+'" rows="2" maxlength="'+limit+'">'+esc(value)+'</textarea></label>';
  const editor=editable&&allowed(profile,'admin')?'<details class="dictionary-editor"><summary>Editar ficha</summary>'+
    '<form data-form="dictionary-metadata" data-id="'+esc(id)+'">'+
    '<p class="muted">O texto da ficha vale para todas as unidades.</p>'+
    field('source','Fonte',saved.source??dictionarySources[id]??'',150)+
    field('formula','Fórmula',formula,600)+field('criteria','Critério de pontuação',savedCriteria??'',800)+
    '<p class="muted">Se o critério ficar vazio, a ficha exibe a regra de pontuação do sistema.</p>'+
    (sharedDictionaryEnabled?'<label>E-mail do Admin<input name="email" type="email" autocomplete="username" required></label>'+
     '<label>Senha do Admin<input name="password" type="password" autocomplete="current-password" required></label>':'')+
    '<button class="primary">Salvar ficha</button><p role="status" data-dictionary-status></p></form></details>':'';
  const formulaNote=dictionaryImportedPercentages.has(id)
    ?'<p class="muted">O painel recebe o percentual apurado e usa esse valor para avaliar a meta.</p>'
    :id==='producao'?'<p class="muted">Cada componente atinge a meta quando o realizado é igual ou superior à sua meta individual.</p>':'';
  return (formula?'<h3>Fórmula</h3><p>'+esc(formula)+'</p>'+formulaNote:'')+
    '<h3>Critério de pontuação</h3><p>'+esc(criteria)+'</p>'+editor;
}
function presentationIndicatorRules(item){
  const goal=target(state,unit,month,item.id);
  return '<p><strong>Fonte:</strong> '+esc(dictionarySource(item.id))+'</p>'+
    dictionaryFields(item.id,dictionaryCriteria(item,goal),{editable:false});
}
function dictionaryView(){
  const unitItems=new Map(getIndicators(state,unit).map(i=>[i.id,i]));
  const active=new Set(activeIndicators(state,unit,month).map(i=>i.id));
  const catalog=getIndicators(state);
  const components=activeComponents(state,unit,month);
  const productionRows=components.length?components.map(c=>{
    const goal=target(state,unit,month,c.id);
    return '<tr class="dictionary-component"><th scope="row"><span aria-hidden="true">↳</span> '+esc(c.name)+'</th>'+
      [goal==null?'Sem meta definida':esc(fmt(goal,c.measure)),'—','—'].map(td).join('')+'</tr>';
  }).join(''):'<tr class="dictionary-component"><td colspan="4">Sem componentes configurados para a competência.</td></tr>';
  const section=(label,axis,rows)=>'<tbody><tr class="axis" style="--axis:'+axisColors[axis]+'"><th scope="rowgroup" colspan="4">'+esc(label)+'</th></tr>'+rows+'</tbody>';
  const groups=axes.map(([label,weight],axis)=>section(label+' · '+weight+' pts',axis,catalog.filter(i=>i.axis===axis).map(i=>{
    const item=unitItems.get(i.id);
    const enabled=active.has(i.id);
    return row([
      '<button class="link" type="button" data-action="dictionary-detail" data-id="'+esc(i.id)+'">'+esc(i.name)+'</button>',
      esc(!item?'Não se aplica':enabled?dictionaryGoal(item,target(state,unit,month,i.id)):'Fora da configuração'),
      item?fmt(item.weight)+' pts':'—',esc(dictionarySource(i.id))
    ])+(i.id==='producao'?productionRows:'');
  }).join(''))).join('');
  const checks=conformity.map((id,index)=>row([
    '<button class="link" type="button" data-action="dictionary-compliance" data-id="'+index+'">'+esc(id)+'</button>',
    'Cumprir o prazo','−5 pts se descumprido',esc(dictionarySource('compliance:'+index))
  ])).join('');
  return '<section class="card indicator-dictionary"><p class="muted">Clique no indicador para consultar a ficha e as metas por mês.</p>'+
    table(['Indicador','Meta do mês','Peso','Fonte'],
      groups+'<tbody><tr class="axis" style="--axis:#f1e7f4"><th scope="rowgroup" colspan="4">Conformidade</th></tr>'+checks+'</tbody>',true)+'</section>';
}
function dictionaryDetail(id){
  const reference=getIndicators(state).find(i=>i.id===id);
  if(!reference)return;
  const item=getIndicators(state,unit).find(i=>i.id===id);
  const note=reference.notes&&!['faturamento','materiais-criticos'].includes(id)?'<p>'+esc(reference.notes)+'</p>':'';
  const context='<p><strong>Eixo</strong> '+esc(axes[reference.axis][0])+' · <strong>Fonte:</strong> '+esc(dictionarySource(id))+'</p>';
  if(!item){matrixDialog(reference.name,context+'<p>Não se aplica à unidade selecionada.</p>'+dictionaryFields(id,dictionaryCriteria(reference))+note);return;}
  const monthly=months.map(m=>{
    const enabled=activeIndicators(state,unit,m).some(i=>i.id===id);
    return row([esc(period(m)),enabled?esc(dictionaryGoal(item,target(state,unit,m,id))):'Fora da configuração']);
  }).join('');
  const components=id==='producao'?activeComponents(state,unit,month):[];
  const productionDetails=id==='producao'?'<h3>Componentes em '+esc(period(month))+'</h3>'+
    (components.length?table(['Componente','Medida','Meta'],components.map(c=>row([
      esc(c.name),esc(c.measure),esc(fmt(target(state,unit,month,c.id),c.measure))
    ])).join('')):'<p>Sem componentes configurados na competência.</p>'):'';
  matrixDialog(item.name,context+'<p><strong>Peso na unidade</strong> '+fmt(item.weight)+' pts</p>'+dictionaryFields(id,dictionaryCriteria(item,target(state,unit,month,id)))+note+productionDetails+'<h3>Metas por competência</h3>'+table(['Competência','Meta configurada'],monthly));
}
function dictionaryCompliance(index){
  const id=conformity[index];
  if(!id)return;
  const key='compliance:'+index;
  const criteria='Desconto de 5 pontos por item descumprido. Indisponibilidade de sistema e diretriz corporativa são exceções sem desconto.'+
    (Number(index)<2?' A reabertura para ajuste conta como descumprimento.':'');
  matrixDialog(id,'<p><strong>Meta</strong> Cumprir o prazo.</p><p><strong>Fonte:</strong> '+esc(dictionarySource(key))+'</p>'+
    dictionaryFields(key,criteria));
}
function viewAllowed(id){
  if(operationalSession&&id==='admin')return false;
  return [...presentationViews,'dashboard','dictionary'].includes(id)|| (id==='pending'&&allowed(profile,'launch')) || (id==='production'&&allowed(profile,'config'))||
    allowed(profile,id);
}
function render(){
  $('login').hidden=Boolean(profile);
  $('application').hidden=!profile;
  $('login-account').innerHTML=accounts(state).map(p=>option(p.id,p.name,'admin')).join('');
  if(!profile)return;
  if(!operationalSession)profile=accounts(state).find(a=>a.id===profile.id)??profile;
  $('session-role').textContent=roles[profile.role].label;
  const scoped=unitScope(profile,getUnits(state));
  if(!scoped.some(([id])=>id===unit))unit=scoped[0]?.[0]??'';
  const visible=views.filter(([id])=>viewAllowed(id));
  if(!viewAllowed(view))view='history';
  $('layout').classList.toggle('is-ranking',view==='ranking');
  document.body.classList.toggle('is-ranking',view==='ranking');
  document.body.classList.toggle('projection',projection);
  document.body.classList.toggle('is-monthly-matrix',view==='matrix');
  document.body.classList.toggle('is-comparison',view==='meeting');
  document.body.classList.toggle('is-detailed-history',view==='history');
  const modules=[
    ['Operação',[['launch','▤'],['config','⊞'],['pending','◷'],['production','▦']]],
    ['Apresentação',[['history','▤'],['matrix','▦'],['dashboard','▥'],['dictionary','▤'],['ranking','≡']]],
    ['Sistema',[['admin','⚙']]]
  ];
  const nameById=new Map(visible);
  $('nav').innerHTML=modules.map(([group,items])=>{
    const links=items.filter(([id])=>nameById.has(id)).map(([id,icon])=>'<button type="button" data-action="view" data-id="'+id+'" class="'+(id===view?'active':'')+'"'+(id===view?' aria-current="page"':'')+'><span aria-hidden="true">'+icon+'</span>'+esc(nameById.get(id))+'</button>').join('');
    return links?'<div class="nav-group"><p>'+group+'</p>'+links+'</div>':'';
  }).join('');
  const presentation=presentationViews.includes(view);
  const presentationTabs=presentation?'<div class="presentation-switch" aria-label="Apresentação">'+
    presentationViews.map(id=>'<button type="button" data-action="view" data-id="'+id+'" aria-pressed="'+(id===view)+'">'+esc(nameById.get(id))+'</button>').join('')+
    action(projection?'Sair da projeção':'Projetar','project')+'</div>':'';
  const status=competenceState(state,unit,month);
  const showScope=!['ranking','admin'].includes(view);
  const blocked=status==='Fechada'&&['config','production'].includes(view);
  $('content').innerHTML=(operationalSession?'<p class="muted">Dados compartilhados · '+action('Atualizar dados','refresh-operations')+'</p>':'')+presentationTabs+'<div class="page-heading"><h1>'+esc(({meeting:'Comparativo mensal',ranking:'Ranking institucional'})[view]??nameById.get(view))+'</h1>'+
    (showScope?contextControls(scoped):'')+'</div>'+scoreLegend()+
    (blocked?'<section class="card"><h3>Competência '+esc(status.toLowerCase())+'</h3><p>Consulte os resultados da competência na apresentação.</p>'+action('Ver resultados','view','history')+'</section>':
    {launch:launchView,config:configureView,production:productionSetup,meeting:meetingView,history:()=>historyView()+(operationalSession?auditView():''),matrix:monthlyMatrix,dashboard,dictionary:()=>(dictionaryLoadError?'<p role="status">Não foi possível carregar as fichas compartilhadas. Recarregue a página para tentar novamente.</p>':'')+dictionaryView(),ranking,pending:pendingView,admin:adminView}[view]());
  syncMatrixScroll();
  if($('unit'))$('unit').onchange=e=>{unit=e.target.value;componentEdit='';configId='giro';render();};
  if($('month'))$('month').onchange=e=>{month=e.target.value;componentEdit='';render();};
  if(view==='history'){
    const scroll=$('content').querySelector('.history-scroll');
    const selected=scroll?.querySelector('thead .history-selected');
    if(selected&&selected.offsetLeft+selected.offsetWidth>scroll.clientWidth){scroll.scrollLeft=selected.offsetLeft+selected.offsetWidth-scroll.clientWidth+20;}
  }
  const pick=$('config-item');
  if(pick)pick.onchange=()=>{configId=pick.value;render();};
  if($('dashboard-indicator'))$('dashboard-indicator').onchange=e=>{dashId=e.target.value;render();};
}
$('menu-toggle').onclick=()=>{
  const closed=$('sidebar').hidden=!$('sidebar').hidden;
  $('layout').classList.toggle('sidebar-closed',closed);
  $('menu-toggle').setAttribute('aria-expanded',String(!closed));
};
document.addEventListener('submit',async e=>{
  const form=e.target,kind=form.dataset.form;
  if(!kind)return;
  e.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  const id=form.dataset.id;
  try{
    if(kind==='operations-login'){
      const button=form.querySelector('button');
      if(button.disabled)return;
      button.disabled=true;
      try{
        const token=await signIn(data.email,data.password);
        const snapshot=await loadOperations(token);
        const session={token,localState:state,revisions:new Map(snapshot.units.map(row=>[row.unit_id,row.revision]))};
        state=operationalState(demo(),snapshot);
        operationalSession=session;
        profile={id:'operational',role:snapshot.role,unit:snapshot.unit};
        view=allowed(profile,'launch')?'launch':'history';
        render();
      }finally{button.disabled=false;form.elements.password.value='';}
      return;
    }
    if(kind==='login'){
      profile=accounts(state).find(p=>p.id===data.account)??null;
      if(!profile)throw Error('Selecione um acesso.');
      sessionStorage.setItem('inova2027-session',profile.id);render();return;
    }
    if(!profile)throw Error('Entre para continuar.');
    if(operationalSession&&['account','add-unit','add-indicator'].includes(kind))throw Error('Use a administração do ambiente compartilhado.');
    const permission=({ 'revise-component':'config',config:'config','meta-grid':'config',component:'config',launch:'launch',compliance:'compliance',account:'admin','add-unit':'admin','add-indicator':'admin','dictionary-metadata':'admin'})[kind];
    if(!permission||!allowed(profile,permission))throw Error('Perfil sem permissão para esta ação.');
    if(profile.role==='qualidade'&&permission==='config'){
      const from=data.from??month,to=data.to??month;
      if(months.some(m=>m>=from&&m<=to&&competenceState(state,unit,m)!=='Aberta'))throw Error('Qualidade altera metas somente em competências abertas.');
    }
    if(kind==='dictionary-metadata'){
      const compliance=id?.match(/^compliance:([0-2])$/);
      if(!compliance&&!getIndicators(state).some(i=>i.id===id))throw Error('Ficha não encontrada.');
      const source=data.source.trim(),formula=data.formula.trim(),criteria=data.criteria.trim();
      if(source.length>150||formula.length>600||criteria.length>800)throw Error('Revise o tamanho dos textos.');
      if(sharedDictionaryEnabled){
        const button=form.querySelector('button');
        if(button.disabled)return;
        button.disabled=true;
        try{
          await saveDictionaryEntry(id,{source,formula,criteria},data.email,data.password);
          sharedDictionary={...sharedDictionary,[id]:{source,formula,criteria}};
          render();
        }finally{
          button.disabled=false;
          form.elements.password.value='';
        }
        if(!profile||!$('detail').open)return;
      }else{
        await commit(s=>{(s.dictionaryMetadata??={})[id]={source,formula,criteria};},'Ficha atualizada.');
      }
      if(compliance)dictionaryCompliance(compliance[1]);else dictionaryDetail(id);
      $('detail').querySelector('[data-dictionary-status]').textContent='Ficha atualizada.';
      $('detail').querySelector('.dictionary-editor').open=true;
    }
    if(kind==='revise-component'){
      await commit(s=>reviseComponent(s,unit,id,data),'Componente atualizado.');
      componentEdit='';render();
    }
    if(kind==='meta-grid')await commit(s=>{
      for(const item of refs()){
        if(!Object.hasOwn(data,'goal-'+item.id))continue;
        const enabled=data['enabled-'+item.id]==='on';
        if(data['goal-'+item.id]===''&&!enabled&&target(s,unit,month,item.id)===null&&s.applicability[key(unit,month,item.id)]!==true)continue;
        configure(s,unit,item.id,{from:month,to:month,goal:data['goal-'+item.id],enabled,reason:data.reason});
      }
    },'Metas atualizadas somente em '+period(month)+'.');
    if(kind==='add-unit')await commit(s=>addUnit(s,data.code,data.name),'Unidade cadastrada.');
    if(kind==='add-indicator')await commit(s=>addIndicator(s,data),'Indicador cadastrado. Configure a aplicabilidade nas unidades.');
    if(kind==='account')await commit(s=>{
      const name=data.name.trim(),existing=accounts(s).find(p=>p.id===data.id);
      if(data.id==='admin'||!name||!Object.hasOwn(roles,data.role)||accounts(s).some(p=>p.id!==data.id&&p.name.toLowerCase()===name.toLowerCase()))throw Error('Confira o usuário e o perfil.');
      const scope=data.role==='gestores'?data.unit:'';
      if(scope&&!getUnits(s).some(([id])=>id===scope))throw Error('Unidade inválida.');
      const account={id:existing?.id??globalThis.crypto.randomUUID(),name,role:data.role,unit:scope};
      s.accounts=[...(s.accounts??[]).filter(a=>a.id!==account.id),account];
    },'Permissões registradas.');
    if(kind==='config')await commit(s=>configure(s,unit,id,{...data,enabled:data.enabled==='on'}),'Configuração atualizada no período selecionado.');
    if(kind==='component')await commit(s=>addComponent(s,unit,data),'Componente cadastrado para '+unit+'.');
    if(kind==='launch')await commit(s=>{
      const active=activeIndicators(s,unit,month);
      const items=active.some(x=>x.id==='producao')?[...active,...activeComponents(s,unit,month)]:active;
      for(const {id} of items)setEntry(s,unit,month,id,{value:data['value-'+id],reason:data.reason??'',na:data['na-'+id]==='on'});
      if(e.submitter?.value==='send')sendCompetence(s,unit,month);
    },e.submitter?.value==='send'?'Lançamentos enviados neste navegador.':'Lançamentos salvos neste navegador.',data.reason??'');
    if(kind==='compliance')await commit(s=>saveCompliance(s,unit,month,id,data.status,data.reason??''),'Conformidade registrada.',data.reason??'');
  }catch(err){if(kind==='dictionary-metadata'&&form.querySelector('[data-dictionary-status]'))form.querySelector('[data-dictionary-status]').textContent=err.message;else if(kind==='operations-login')$('operations-login-status').textContent=err.message;else if(kind==='login')$('login-status').textContent=err.message;else message(err.message,true);}
});
let matrixTooltip;
function showMatrixTooltip(event){
  const value=event.target.closest('[data-matrix-tooltip]');
  if(!value)return;
  if(!matrixTooltip){
    matrixTooltip=document.createElement('div');
    matrixTooltip.className='matrix-tooltip';
    matrixTooltip.setAttribute('aria-hidden','true');
    document.body.append(matrixTooltip);
  }
  const [title,...details]=value.dataset.matrixTooltip.split('\n');
  const heading=document.createElement('strong');
  heading.textContent=title;
  matrixTooltip.replaceChildren(heading,document.createTextNode('\n'+details.join('\n')));
  matrixTooltip.hidden=false;
  const rect=value.getBoundingClientRect();
  const width=matrixTooltip.offsetWidth,height=matrixTooltip.offsetHeight;
  matrixTooltip.style.left=Math.max(6,Math.min(rect.left,innerWidth-width-6))+'px';
  matrixTooltip.style.top=(rect.top>height+12?rect.top-height-6:rect.bottom+6)+'px';
}
function hideMatrixTooltip(){
  if(matrixTooltip)matrixTooltip.hidden=true;
}
document.addEventListener('pointerover',showMatrixTooltip);
document.addEventListener('focusin',showMatrixTooltip);
document.addEventListener('pointerout',e=>{
  const cell=e.target.closest('[data-matrix-tooltip]');
  if(cell&&!cell.contains(e.relatedTarget))hideMatrixTooltip();
});
document.addEventListener('focusout',e=>{if(e.target.closest('[data-matrix-tooltip]'))hideMatrixTooltip();});
document.addEventListener('scroll',hideMatrixTooltip,true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideMatrixTooltip();});
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-action]');
  if(!b)return;
  const {action:op,id}=b.dataset;
  try{
    if(!profile)return;
    if(op==='logout'){if(operationalSession){state=operationalSession.localState;operationalSession=null;}sessionStorage.removeItem('inova2027-session');profile=null;projection=false;document.body.classList.remove('projection');render();return;}
    if(op==='project'){projection=!projection;render();return;}
    if(op==='toggle-production'){
      const id=b.getAttribute('aria-controls');
      const open=!expandedProduction.has(id);
      if(open)expandedProduction.add(id);else expandedProduction.delete(id);
      const target=$(id);
      if(target.hasAttribute('data-matrix-expandable')){
        target.querySelectorAll('[data-matrix-subrow]').forEach(row=>{row.hidden=!open;});
        target.querySelector('.matrix-axis').rowSpan=target.querySelectorAll('tr:not([hidden])').length;
      }else{
        target.hidden=!open;
      }
      b.setAttribute('aria-expanded',String(open));
      b.firstElementChild.textContent=open?'▾':'▸';
    }
    if(op==='score-detail')scoreExplanation(id);
    if(op==='pending-unit'&&viewAllowed('launch')){unit=id;view='launch';render();}
    if(op==='dash-all'||op==='dash-production'){dashMode=op==='dash-all'?'all':'production';dashId='';render();}
    if(op==='edit-account'&&allowed(profile,'admin')){editingAccount=id;render();}
    if(op==='cancel-account'){editingAccount='';render();}
    if(op==='edit-component'&&allowed(profile,'config')){componentEdit=id;render();}
    if(op==='cancel-component'){componentEdit='';render();}
    if(op==='view'||op==='config'){const targetView=op==='config'?'config':id;if(viewAllowed(targetView)){view=targetView;if(!presentationViews.includes(view))projection=false;message('');render();if(view==='dictionary')void refreshDictionary();}}
    if(op==='refresh-operations'&&operationalSession&&!operationalWrite&&confirm('Atualizar dados? Alterações ainda não salvas serão descartadas.')){await reloadOperations(operationalSession);render();}
    if(op==='copy-targets'&&allowed(profile,'config'))copyTargets();
    if(op==='matrix-detail'&&view==='matrix')matrixDetail(id);
    if(op==='dictionary-detail')dictionaryDetail(id);
    if(op==='dictionary-compliance')dictionaryCompliance(id);
    if(op==='detail')detail(id);
    if(op==='close'){$('detail').close();$('detail').removeAttribute('aria-labelledby');}
  }catch(err){message(err.message,true);}
});
render();
if(storageWarning)message(storageWarning,true);

if(sharedDictionaryEnabled){
  void refreshDictionary();
  window.addEventListener('focus',()=>{if(view==='dictionary')void refreshDictionary();});
}
