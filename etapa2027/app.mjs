import {units,months,axes,indicators,conformity} from './catalog.mjs';
import {key,entry,target,activeIndicators,activeComponents,configure,addComponent,setEntry,production,evaluation,review,saveCompliance,totals} from './domain.mjs';
import {demo} from './demo.mjs';

const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const format=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});
const fmt=(value,unit='')=>typeof value==='number'
  ?(unit==='R$'?'R$ ':'')+format.format(value)+(unit==='%'?'%':unit==='dias'?' dias':'')
  :value==='NA'?'Não aplicável':'—';
const period=value=>new Intl.DateTimeFormat('pt-BR',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'-01T12:00:00Z')).replaceAll('.','');
const option=(value,label,selected)=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(label)+'</option>';
const periodOptions=selected=>months.map(m=>option(m,period(m),selected)).join('');
const views=[['launch','Lançamento mensal'],['config','Configuração de metas'],['review','Conferência'],['meeting','Visão para reunião']];
const axisColors=['#dcebd5','#dce6f5','#fae5d8','#fff0bd'];
const storageKey='inova2027-etapa1';
const feedback=$('feedback');
let state, storageWarning='';
try {state=JSON.parse(localStorage.getItem(storageKey))??demo();}
catch {state=demo();storageWarning='Não foi possível recuperar os dados locais. O exemplo foi aberto em memória.';}
let unit='CREFES',month='2027-11',view='launch',configId='giro';
const chip=label=>'<span class="chip '+(['Aprovado','Cumpriu','Dentro da meta'].includes(label)?'ok':['Devolvido','Não cumpriu','Fora da meta'].includes(label)?'bad':'pending')+'">'+esc(label)+'</span>';
const td=value=>'<td>'+value+'</td>';
function table(headers,rows){
  return '<div class="tablewrap" tabindex="0"><table><thead><tr>'+headers.map(t=>'<th scope="col">'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
}
const row=cells=>'<tr>'+cells.map(td).join('')+'</tr>';
const columns=(groups,fn)=>groups.map(([label,items,axis])=>'<tr class="axis" style="--axis:'+axisColors[axis]+'"><th colspan="6" scope="rowgroup">'+esc(label)+'</th></tr>'+items.map(fn).join('')).join('');
const refs=()=>[...indicators,...(state.components[unit]??[])];
const itemName=id=>refs().find(x=>x.id===id)?.name??id;
function groups(){
  const active=activeIndicators(state,unit,month);
  return axes.map(([label,weight],i)=>[label+' · '+weight+' pontos',active.filter(x=>x.axis===i),i]).filter(([,items])=>items.length);
}
function message(value,error=false){feedback.className='statusline'+(error?' error':'');feedback.textContent=value;}
function commit(change,label){
  const updated=structuredClone(state);
  change(updated);
  localStorage.setItem(storageKey,JSON.stringify(updated));
  state=updated;
  render();
  message(label);
}
function input(name,value,label,attrs=''){return '<input name="'+esc(name)+'" aria-label="'+esc(label)+'" value="'+esc(value??'')+'" '+attrs+'>';}
function numericInput(name,value,label){return input(name,typeof value==='number'?value:'',label,'type="text" inputmode="decimal" placeholder="Sem lançamento"');}
function action(label,kind,id=''){return '<button type="button" data-action="'+kind+'" data-id="'+esc(id)+'">'+esc(label)+'</button>';}
function configureView(){
  const item=refs().find(x=>x.id===configId)??indicators[0];
  const isComponent=item.id.startsWith('prod-');
  const allowed=months.filter(m=>!isComponent||item.from<=m&&m<=item.to);
  const selected=allowed.includes(month)?month:allowed[0];
  const checked=(state.applicability[key(unit,selected,item.id)]??isComponent)?' checked':'';
  const interval=selected=>allowed.map(m=>option(m,period(m),selected)).join('');
  return `<section class="card"><h3>Metas e aplicabilidade por competência</h3>
    <form class="form-grid" data-form="config" data-id="${esc(item.id)}">
      <label>Indicador ou componente<select id="config-item">${refs().map(x=>option(x.id,x.name,item.id)).join('')}</select></label>
      <label>Meta (${esc(item.measure)})${numericInput('goal',target(state,unit,selected,item.id),'Nova meta')}</label>
      <label>De<select name="from">${interval(selected)}</select></label><label>Até<select name="to">${interval(selected)}</select></label>
      <label>Justificativa ou referência${input('reason','','Justificativa ou referência','required maxlength="240"')}</label>
      <label class="inline"><input type="checkbox" name="enabled"${checked}> Aplicável no intervalo</label>
      <button class="primary">Salvar configuração</button>
    </form><p class="muted">Use o mesmo mês nos dois campos para revisar apenas uma competência. Campo de meta vazio deixa a meta pendente no intervalo.</p>
    <div class="monthgrid">${months.map(m=>`<div class="month ${m===month?'selected':''}">${period(m)}<b>${fmt(target(state,unit,m,item.id),item.measure)}</b><small>${(isComponent?activeComponents(state,unit,m):activeIndicators(state,unit,m)).some(x=>x.id===item.id)?'Aplicável':'Fora da configuração'}</small></div>`).join('')}</div></section>
    <section class="card"><h3>Componentes de produção da unidade</h3>
    <form class="form-grid" data-form="component"><label>Nome do componente${input('name','','Nome do componente','required maxlength="100"')}</label>
    <label>Unidade de medida${input('measure','','Unidade de medida','required maxlength="45"')}</label>
    <label>Vigência inicial<select name="from">${periodOptions(month)}</select></label>
    <label>Vigência final<select name="to">${periodOptions(months.at(-1))}</select></label><button class="primary">Cadastrar componente</button></form>
    ${state.components[unit]?.length?'<ul>'+state.components[unit].map(c=>'<li>'+esc(c.name)+' · '+esc(c.measure)+' · '+period(c.from)+' a '+period(c.to)+'</li>').join('')+'</ul>':'<p class="muted">Nenhum componente cadastrado para esta unidade.</p>'}
    </section>`+auditView();
}
function auditView(){
  const events=state.audit.filter(item=>item.unit===unit&&item.month===month);
  if(!events.length)return '';
  return '<details class="card audit"><summary>Histórico de alterações · '+events.length+'</summary>'+
    table(['Data e hora','Indicador','Ação','Antes','Depois','Justificativa'],events.map(e=>row([
      esc(new Date(e.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})),esc(itemName(e.item)),esc(e.action),
      '<pre>'+esc(JSON.stringify(e.before,null,2))+'</pre>','<pre>'+esc(JSON.stringify(e.after,null,2))+'</pre>',esc(e.reason)
    ])).join(''))+'</details>';
}
function complianceView(edit){
  return '<section class="card"><h3>Itens de conformidade</h3>'+conformity.map(id=>{
    const item=state.compliance[key(unit,month,id)]??{status:'Pendente',evidence:''};
    if(!edit)return '<p>'+esc(id)+' · '+chip(item.status)+' <small>'+esc(item.evidence)+'</small></p>';
    return '<form class="controls subhead" data-form="compliance" data-id="'+esc(id)+'"><div><label>'+esc(id)+'</label><select name="status">'+['Pendente','Cumpriu','Não cumpriu','Não aplicável'].map(x=>option(x,x,item.status)).join('')+'</select></div><label>Referência da evidência'+input('evidence',item.evidence,'Referência da evidência','maxlength="240"')+'</label><button>Salvar</button></form>';
  }).join('')+'</section>';
}
function launchView(){
  if(!groups().length)return '<section class="card"><h3>Unidade sem indicadores configurados</h3><p>Defina os indicadores aplicáveis e as metas para esta competência.</p>'+action('Configurar indicadores','config')+'</section>';
  const hasProduction=activeIndicators(state,unit,month).some(x=>x.id==='producao');
  const fields=item=>{
    const id=item.id;
    const e=entry(state,unit,month,id),score=evaluation(state,unit,month,id);
    return row([esc(item.name),esc(fmt(score.goal,item.measure)),id==='producao'?esc(fmt(score.result,'%')):numericInput('value-'+id,e.value,'Resultado de '+item.name),
      input('evidence-'+id,e.evidence,'Referência da evidência de '+item.name,'maxlength="240"'),
      '<label class="inline"><input type="checkbox" name="na-'+id+'"'+(e.value==='NA'?' checked':'')+'>Não aplicável</label>',
      chip(e.state)+(e.reason?'<div class="row-note muted">'+esc(e.reason)+'</div>':'')]);
  };
  const components=production(state,unit,month).components;
  return '<form class="card result-form" data-form="launch"><div class="toolbar"><h3>Resultados da competência</h3><button class="primary">Salvar lançamentos</button></div>'+
    table(['Indicador','Meta do mês','Realizado','Referência da evidência','Aplicabilidade','Conferência'],columns(groups(),fields))+
    (hasProduction?'<h3 class="subhead">Produção contratualizada · componentes</h3>'+
      (components.length?table(['Componente','Meta do mês','Realizado','Referência da evidência','Aplicabilidade','Cumprimento'],components.map(c=>{
        const e=entry(state,unit,month,c.id);
        return row([esc(c.name),esc(fmt(c.goal,c.measure)),numericInput('value-'+c.id,c.value,'Realizado de '+c.name),input('evidence-'+c.id,e.evidence,'Referência de '+c.name,'maxlength="240"'),'<label class="inline"><input type="checkbox" name="na-'+esc(c.id)+'"'+(e.value==='NA'?' checked':'')+'>Não aplicável</label>',fmt(c.ratio,'%')]);
      }).join('')):'<p class="muted">Configure os componentes de produção desta unidade para liberar o lançamento.</p>')+
      '<p class="muted">Informe zero quando o realizado for zero. Valores em branco permanecem como sem lançamento.</p>':'')+
    '<div class="scroll-actions"><button class="primary">Salvar lançamentos</button></div></form>'+auditView();
}
function scoreCard(){
  const t=totals(state,unit,month,conformity);
  const metric=(label,value,detail='')=>'<div class="metric"><label>'+esc(label)+'</label><b>'+esc(value)+'</b><small class="muted">'+esc(detail)+'</small></div>';
  return '<div class="grid">'+metric('Antes da conformidade',fmt(t.base)+' / 100')+metric('Desconto de conformidade',t.base===null?'—':'−'+t.discount)+metric(t.ready?'Nota simulada':'Nota simulada parcial',fmt(t.final)+' / 100',t.pending+' indicador(es) ativo(s) sem pontuação')+'</div>'+
    '<div class="grid subhead">'+axes.map(([label,max],i)=>metric(label,(t.scored?fmt(t.scores[i]):'—')+' / '+max)).join('')+'</div>';
}
function reportView(edit){
  const rows=columns(groups(),item=>{
    const score=evaluation(state,unit,month,item.id),e=entry(state,unit,month,item.id);
    return row([action(item.name,'detail',item.id),esc(fmt(score.goal,item.measure)),esc(fmt(score.result,item.measure)),
      esc(fmt(score.points)+' / '+item.weight),esc(e.evidence||'Sem evidência'),chip(e.state)+(edit?' '+action('Aprovar','approve',item.id)+' '+action('Devolver','return',item.id):'')+(e.reason?'<div class="muted">'+esc(e.reason)+'</div>':'')]);
  });
  return scoreCard()+'<section class="card"><h3>'+(edit?'Conferência dos indicadores':'Composição da nota')+'</h3>'+
    (rows?table(['Indicador','Meta','Resultado','Pontos / peso simulado','Evidência','Conferência'],rows):'<p>Sem indicadores configurados para a competência.</p>')+
    '</section>'+complianceView(edit)+auditView();
}
function detail(id){
  const item=indicators.find(x=>x.id===id);
  if(!item)return;
  let content='<h2>'+esc(item.name)+'</h2><p>'+esc(unit+' · '+period(month))+'</p>';
  if(id==='producao'){
    const {components}=production(state,unit,month);
    content+=table(['Componente','Meta','Realizado','Cumprimento','Contribuição simulada'],components.map(c=>row([
      esc(c.name),fmt(c.goal),fmt(c.value),fmt(c.ratio,'%'),c.ratio===null?'—':fmt(Math.min(100,c.ratio)/components.length)+' p.p.'
    ])).join(''));
  }
  const series=months.map(m=>activeIndicators(state,unit,m).some(x=>x.id===id)?evaluation(state,unit,m,id):null);
  content+='<h3 class="subhead">Histórico de pontuação simulada</h3><ol class="trend">'+series.map((point,i)=>{
    const value=point?.points;
    const label=period(months[i])+' · '+fmt(value)+' pts · Meta '+fmt(point?.goal,item.measure);
    return '<li class="'+(months[i]===month?'active ':'')+(value==null?'':value?'met':'missed')+'" title="'+esc(label)+'"><div class="trend-slot">'+(value==null?'':'<i style="height:'+Math.max(3,Math.round(value/item.weight*100))+'%"></i>')+'</div>'+esc(period(months[i]).split(' ')[0])+'</li>';
  }).join('')+'</ol>'+table(['Competência','Meta','Resultado','Pontos'],months.map((m,i)=>row([
    esc(period(m)),fmt(series[i]?.goal,item.measure),fmt(series[i]?.result,item.measure),fmt(series[i]?.points)
  ])).join(''));
  $('detail').innerHTML='<button type="button" class="right" data-action="close">Fechar</button>'+content;
  $('detail').showModal();
}
function render(){
  $('unit').innerHTML=units.map(([id,name])=>option(id,id+' · '+name,unit)).join('');
  $('month').innerHTML=periodOptions(month);
  $('view').innerHTML=views.map(([id,name])=>option(id,name,view)).join('');
  $('nav').innerHTML=views.map(([id,name])=>'<button type="button" data-action="view" data-id="'+id+'" class="'+(id===view?'active':'')+'"'+(id===view?' aria-current="page"':'')+'>'+esc(name)+'</button>').join('');
  $('content').innerHTML='<h1>'+esc(views.find(([id])=>id===view)[1])+'</h1><p class="muted">'+esc(unit+' · '+period(month))+'</p>'+
    '<aside class="notice"><strong>Ambiente de validação · dados de exemplo em CREFES e HABF</strong><details><summary>Critérios de cálculo pendentes de homologação</summary><p>Pesos por indicador, operadores, produção pela média simples limitada a 100% por componente e desconto único de 10 pontos são critérios simulados. Indicadores sem dados ou não aplicáveis ficam sem pontuação e sem redistribuição. Os resultados são locais ao navegador.</p></details></aside>'+
    (view==='launch'?launchView():view==='config'?configureView():reportView(view==='review'));
  const pick=$('config-item');
  if(pick)pick.onchange=()=>{configId=pick.value;render();};
}
for(const [id,set] of [['unit',v=>{unit=v;configId='giro';}],['month',v=>{month=v;}],['view',v=>{view=v;}]])
  $(id).onchange=e=>{set(e.target.value);message('');render();};
document.addEventListener('submit',e=>{
  const form=e.target,kind=form.dataset.form;
  if(!kind)return;
  e.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  const id=form.dataset.id;
  try{
    if(kind==='config')commit(s=>configure(s,unit,id,{...data,enabled:data.enabled==='on'}),'Configuração atualizada no período selecionado.');
    if(kind==='component')commit(s=>addComponent(s,unit,data),'Componente cadastrado para '+unit+'.');
    if(kind==='launch')commit(s=>{
      const active=activeIndicators(s,unit,month);
      const items=active.some(x=>x.id==='producao')?[...active,...activeComponents(s,unit,month)]:active;
      for(const {id} of items)setEntry(s,unit,month,id,{value:data['value-'+id],evidence:data['evidence-'+id],na:data['na-'+id]==='on'});
    },'Lançamentos salvos neste navegador.');
    if(kind==='compliance')commit(s=>saveCompliance(s,unit,month,id,data.status,data.evidence.trim()),'Conformidade registrada.');
  }catch(err){message(err.message,true);}
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');
  if(!b)return;
  const {action:op,id}=b.dataset;
  try{
    if(op==='view'||op==='config'){view=op==='config'?'config':id;message('');render();}
    if(op==='detail')detail(id);
    if(op==='close')$('detail').close();
    if(op==='approve')commit(s=>review(s,unit,month,id,'Aprovado'),'Resultado aprovado na simulação.');
    if(op==='return'){
      const reason=prompt('Motivo da devolução');
      if(reason!==null)commit(s=>review(s,unit,month,id,'Devolvido',reason),'Resultado devolvido.');
    }
  }catch(err){message(err.message,true);}
});
render();
if(storageWarning)message(storageWarning,true);
