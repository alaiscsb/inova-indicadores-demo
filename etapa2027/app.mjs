import {months,axes,conformity} from './catalog.mjs?v=2';
import {key,entry,target,activeIndicators,activeComponents,configure,addComponent,setEntry,production,evaluation,review,saveCompliance,totals,getUnits,getIndicators,addUnit,addIndicator} from './domain.mjs?v=2';
import {demo} from './demo.mjs?v=2';
import {accounts,roles,allowed,unitScope} from './access.mjs';

const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const format=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});
const fmt=(value,unit='')=>typeof value==='number'
  ?(unit==='R$'?'R$ ':'')+format.format(value)+(unit==='%'?'%':unit==='dias'?' dias':'')
  :value==='NA'?'Não aplicável':'—';
const period=value=>new Intl.DateTimeFormat('pt-BR',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'-01T12:00:00Z')).replaceAll('.','');
const option=(value,label,selected)=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(label)+'</option>';
const periodOptions=selected=>months.map(m=>option(m,period(m),selected)).join('');
const views=[['launch','Lançamento mensal'],['config','Configuração de metas'],['review','Conferência'],['meeting','Visão para reunião'],['dashboard','Dashboard'],['ranking','Ranking'],['admin','Administração']];
const axisColors=['#dcebd5','#dce6f5','#fae5d8','#fff0bd'];
const storageKey='inova2027-etapa1';
const feedback=$('feedback');
let state, storageWarning='';
try {state=JSON.parse(localStorage.getItem(storageKey))??demo();}
catch {state=demo();storageWarning='Não foi possível recuperar os dados locais. O exemplo foi aberto em memória.';}
let unit='CREFES',month='2027-11',view=globalThis.location?.hash==='#ranking'?'ranking':'launch',configId='giro',dashId='',rankPeriod='all',profile=accounts(state)[0];
const chip=label=>'<span class="chip '+(['Aprovado','Cumpriu','Dentro da meta'].includes(label)?'ok':['Devolvido','Não cumpriu','Fora da meta'].includes(label)?'bad':'pending')+'">'+esc(label)+'</span>';
const td=value=>'<td>'+value+'</td>';
function table(headers,rows){
  return '<div class="tablewrap" tabindex="0"><table><thead><tr>'+headers.map(t=>'<th scope="col">'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
}
const row=cells=>'<tr>'+cells.map(td).join('')+'</tr>';
const columns=(groups,fn)=>groups.map(([label,items,axis])=>'<tr class="axis" style="--axis:'+axisColors[axis]+'"><th colspan="6" scope="rowgroup">'+esc(label)+'</th></tr>'+items.map(fn).join('')).join('');
const refs=()=>[...getIndicators(state),...(state.components[unit]??[])];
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
  const item=refs().find(x=>x.id===configId)??getIndicators(state)[0];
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
  if(!groups().length)return '<section class="card"><h3>Unidade sem indicadores configurados</h3><p>Defina os indicadores aplicáveis e as metas para esta competência.</p>'+(allowed(profile,'config')?action('Configurar indicadores','config'):'')+'</section>';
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
      esc(fmt(score.points)+' / '+item.weight),esc(e.evidence||'Sem evidência'),chip(e.state)+(edit&&allowed(profile,'review')?' '+action('Aprovar','approve',item.id)+' '+action('Devolver','return',item.id):'')+(e.reason?'<div class="muted">'+esc(e.reason)+'</div>':'')]);
  });
  return scoreCard()+'<section class="card"><h3>'+(edit?'Conferência dos indicadores':'Composição da nota')+'</h3>'+
    (rows?table(['Indicador','Meta','Resultado','Pontos / peso simulado','Evidência','Conferência'],rows):'<p>Sem indicadores configurados para a competência.</p>')+
    '</section>'+complianceView(edit&&allowed(profile,'compliance'))+(allowed(profile,'config')?auditView():'');
}
function detail(id){
  const item=getIndicators(state).find(x=>x.id===id);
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
  const items=refs().filter(i=>months.some(m=>(i.id.startsWith('prod-')?activeComponents(state,unit,m):activeIndicators(state,unit,m)).some(x=>x.id===i.id)));
  const item=items.find(i=>i.id===dashId)??items[0];
  if(!item)return '<section class="card"><h3>Sem indicadores configurados para a unidade</h3></section>';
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
  return '<section class="card"><div class="toolbar"><h3>Evolução mensal dos indicadores</h3><label>Indicador<select id="dashboard-indicator">'+items.map(i=>option(i.id,i.name,item.id)).join('')+'</select></label></div>'+
    '<p class="muted">■ Realizado <span class="dash-meta-label">■ Meta</span></p><div class="tablewrap"><ol class="dash-chart">'+plot+'</ol></div>'+
    table(['Competência','Meta vigente','Realizado','Pontos simulados'],series.map((x,i)=>row([esc(period(months[i])),fmt(x.goal,item.measure),fmt(x.result,item.measure),fmt(x.points)])).join(''))+'</section>';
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
function ranking(){
  const scoped=unitScope(profile,getUnits(state));
  const permitted=new Set(scoped.map(([id])=>id));
  const annual=months.map(m=>monthlyStandings(m).filter(r=>permitted.has(r.id)));
  const all=annual.flat();
  const report=rankPeriod==='all'?all:annual[months.indexOf(rankPeriod)];
  const summary=[
    [scoped.length,scoped.length===1?'Unidade no escopo':'Unidades no escopo'],
    [rankPeriod==='all'?months.length:1,rankPeriod==='all'?'Competências de 2027':'Competência selecionada'],
    [report.filter(r=>r.ready).length,'Avaliações classificadas'],
    [report.filter(r=>!r.ready&&r.final!==null).length,'Avaliações parciais']
  ];
  const stats='<div class="rank-summary">'+summary.map(([value,label])=>'<div><span>'+esc(label)+'</span><strong>'+value+'</strong></div>').join('')+'</div>';
  const controls='<div class="rank-intro"><div><h2>Desempenho das unidades</h2><p class="muted">Posições por competência, com notas na escala de 100 pontos.</p></div><label>Recorte do ranking<select id="rank-period">'+option('all','Visão geral · jan–dez de 2027',rankPeriod)+periodOptions(rankPeriod)+'</select></label></div>';
  const unitLabel=(id,name)=>'<strong class="rank-unit-code">'+esc(id)+'</strong><span class="rank-unit-name">'+esc(name)+'</span>';
  const cell=r=>r?.ready?'<span class="rank-cell ranked"><strong>'+r.position+'º</strong><small>'+esc(fmt(r.final))+' pts</small></span>'
    :r?.final!==null&&r?.final!==undefined?'<span class="rank-cell partial"><strong>'+esc(fmt(r.final))+' pts</strong><small>Parcial</small></span>'
    :'<span class="rank-missing" aria-label="Sem pontuação">—</span>';
  const monthRows=()=>report.map(r=>row([r.ready?'<strong class="rank-place">'+r.position+'º</strong>':'—',unitLabel(r.id,r.name),fmt(r.base),r.base===null?'—':fmt(r.discount),fmt(r.final),chip(r.ready?'Classificada':r.base===null?'Sem pontuação':'Parcial')])).join('');
  const matrix=()=>scoped.map(([id,name])=>'<tr><th scope="row">'+unitLabel(id,name)+'</th>'+annual.map(rows=>td(cell(rows.find(r=>r.id===id)))).join('')+'</tr>').join('');
  const content=rankPeriod==='all'
    ?table(['Unidade',...months.map(m=>period(m).split(' ')[0])],matrix())
    :table(['Posição','Unidade','Nota antes do desconto','Desconto','Nota simulada','Situação'],monthRows());
  return '<section class="card rank-card'+(rankPeriod==='all'?' rank-matrix':'')+'">'+controls+stats+content+
    '<p class="rank-note"><span><i class="rank-dot"></i> Classificada</span><span><i class="rank-dot partial"></i> Parcial, sem posição</span><span>— Sem pontuação</span></p></section>';
}
function adminView(){
  return '<section class="card"><h3>Usuários e permissões locais</h3><p class="muted">Perfis demonstrativos para validar a experiência. O login institucional será integrado ao Portal de Soluções.</p>'+
    table(['Nome','Perfil','Escopo'],accounts(state).map(p=>row([esc(p.name),esc(roles[p.role].label),esc(p.unit||'Todas as unidades')])).join(''))+
    '<form class="form-grid subhead" data-form="account"><label>Nome'+input('name','','Nome do usuário','required maxlength="100"')+'</label><label>Perfil<select name="role">'+Object.entries(roles).map(([id,r])=>option(id,r.label,'unidade')).join('')+'</select></label><label>Unidade para gestão local<select name="unit">'+getUnits(state).map(([id,name])=>option(id,name,unit)).join('')+'</select></label><button class="primary">Cadastrar usuário</button></form></section>'+
    '<section class="card"><h3>Nova unidade avaliada</h3><form class="form-grid" data-form="add-unit"><label>Sigla'+input('code','','Sigla','required maxlength="15"')+'</label><label>Nome'+input('name','','Nome da unidade','required maxlength="120"')+'</label><button class="primary">Cadastrar unidade</button></form></section>'+
    '<section class="card"><h3>Novo indicador institucional</h3><form class="form-grid" data-form="add-indicator"><label>Nome'+input('name','','Nome do indicador','required maxlength="120"')+'</label><label>Medida'+input('measure','','Unidade de medida','required maxlength="30"')+'</label><label>Eixo<select name="axis">'+axes.map(([label],i)=>option(String(i),label,'0')).join('')+'</select></label><label>Peso simulado'+numericInput('weight',null,'Peso simulado')+'</label><label>Critério<select name="direction"><option value="ge">Maior ou igual</option><option value="le">Menor ou igual</option></select></label><button class="primary">Cadastrar indicador</button></form></section>';
}

function viewAllowed(id){
  return ['meeting','dashboard','ranking'].includes(id)||
    (id==='review'?allowed(profile,'review')||allowed(profile,'compliance'):allowed(profile,id));
}
function render(){
  const scoped=unitScope(profile,getUnits(state));
  if(!scoped.some(([id])=>id===unit))unit=scoped[0]?.[0]??'';
  const visible=views.filter(([id])=>viewAllowed(id));
  if(!viewAllowed(view))view='meeting';
  $('profile').innerHTML=accounts(state).map(p=>option(p.id,p.name+' · '+roles[p.role].label,profile.id)).join('');
  $('unit').innerHTML=scoped.map(([id,name])=>option(id,id+' · '+name,unit)).join('');
  $('month').innerHTML=periodOptions(month);
  $('view').innerHTML=visible.map(([id,name])=>option(id,name,view)).join('');
  $('layout').classList.toggle('is-ranking',view==='ranking');
  document.body.classList.toggle('is-ranking',view==='ranking');
  const modules=[
    ['Operação',[['launch','▤'],['config','⊞'],['review','✓']]],
    ['Apresentação',[['meeting','◫'],['dashboard','▥'],['ranking','≡']]],
    ['Sistema',[['admin','⚙']]]
  ];
  const nameById=new Map(visible);
  $('nav').innerHTML=modules.map(([group,items])=>{
    const links=items.filter(([id])=>nameById.has(id)).map(([id,icon])=>'<button type="button" data-action="view" data-id="'+id+'" class="'+(id===view?'active':'')+'"'+(id===view?' aria-current="page"':'')+'><span aria-hidden="true">'+icon+'</span>'+esc(nameById.get(id))+'</button>').join('');
    return links?'<div class="nav-group"><p>'+group+'</p>'+links+'</div>':'';
  }).join('');
  const presentation=['meeting','ranking'].includes(view);
  const presentationTabs=presentation?'<div class="presentation-switch" aria-label="Apresentação">'+
    [['meeting','Visão para reunião'],['ranking','Ranking institucional']].map(([id,label])=>'<button type="button" data-action="view" data-id="'+id+'" aria-pressed="'+(id===view)+'">'+label+'</button>').join('')+'</div>':'';
  $('content').innerHTML=presentationTabs+'<div class="page-heading"><div><h1>'+esc(view==='ranking'?'Ranking institucional':views.find(([id])=>id===view)[1])+'</h1><p class="muted">'+esc(view==='ranking'?(profile.role==='unidade'?unit+' · 2027':'Visão da rede · 2027'):unit+' · '+period(month))+'</p></div></div>'+
    '<aside class="notice"><strong>Ambiente de validação · dados de exemplo em CREFES e HABF</strong><details><summary>Critérios de cálculo pendentes de homologação</summary><p>Pesos por indicador, operadores, produção pela média simples limitada a 100% por componente e desconto único de 10 pontos são critérios simulados. Indicadores sem dados ou não aplicáveis ficam sem pontuação e sem redistribuição. Os resultados são locais ao navegador.</p></details></aside>'+
    ({launch:launchView,config:configureView,review:()=>reportView(true),meeting:()=>reportView(false),dashboard,ranking,admin:adminView}[view]());
  if($('rank-period'))$('rank-period').onchange=e=>{rankPeriod=e.target.value;render();};
  const pick=$('config-item');
  if(pick)pick.onchange=()=>{configId=pick.value;render();};
  if($('dashboard-indicator'))$('dashboard-indicator').onchange=e=>{dashId=e.target.value;render();};
}
for(const [id,set] of [['unit',v=>{unit=v;configId='giro';}],['month',v=>{month=v;}],['view',v=>{view=v;}]])
  $(id).onchange=e=>{set(e.target.value);message('');render();};
$('profile').onchange=e=>{profile=accounts(state).find(p=>p.id===e.target.value)??accounts(state)[0];message('');render();};
$('menu-toggle').onclick=()=>{
  const closed=$('sidebar').hidden=!$('sidebar').hidden;
  $('layout').classList.toggle('sidebar-closed',closed);
  $('menu-toggle').setAttribute('aria-expanded',String(!closed));
};
document.addEventListener('submit',e=>{
  const form=e.target,kind=form.dataset.form;
  if(!kind)return;
  e.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  const id=form.dataset.id;
  try{
    const permission=({config:'config','meta-grid':'config',component:'config',launch:'launch',compliance:'compliance',account:'admin','add-unit':'admin','add-indicator':'admin'})[kind];
    if(!permission||!allowed(profile,permission))throw Error('Perfil sem permissão para esta ação.');
    if(kind==='meta-grid')commit(s=>{
      for(const item of refs()){
        if(!Object.hasOwn(data,'goal-'+item.id))continue;
        const enabled=data['enabled-'+item.id]==='on';
        if(data['goal-'+item.id]===''&&!enabled&&target(s,unit,month,item.id)===null&&s.applicability[key(unit,month,item.id)]!==true)continue;
        configure(s,unit,item.id,{from:month,to:month,goal:data['goal-'+item.id],enabled,reason:data.reason});
      }
    },'Metas atualizadas somente em '+period(month)+'.');
    if(kind==='add-unit')commit(s=>addUnit(s,data.code,data.name),'Unidade cadastrada.');
    if(kind==='add-indicator')commit(s=>addIndicator(s,data),'Indicador cadastrado. Configure a aplicabilidade nas unidades.');
    if(kind==='account')commit(s=>{
      const name=data.name.trim();
      if(!name||!Object.hasOwn(roles,data.role)||accounts(s).some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error('Informe um nome inédito e um perfil válido.');
      if(data.role==='unidade'&&!getUnits(s).some(([id])=>id===data.unit))throw Error('Selecione uma unidade válida.');
      (s.accounts??=[]).push({id:globalThis.crypto.randomUUID(),name,role:data.role,unit:data.role==='unidade'?data.unit:''});
    },'Usuário cadastrado no ambiente de validação.');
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
    if(op==='view'||op==='config'){const targetView=op==='config'?'config':id;if(viewAllowed(targetView)){view=targetView;message('');render();}}
    if(op==='copy-targets'&&allowed(profile,'config'))copyTargets();
    if(op==='detail')detail(id);
    if(op==='close')$('detail').close();
    if(op==='approve'&&allowed(profile,'review'))commit(s=>review(s,unit,month,id,'Aprovado'),'Resultado aprovado na simulação.');
    if(op==='return'&&allowed(profile,'review')){
      const reason=prompt('Motivo da devolução');
      if(reason!==null)commit(s=>review(s,unit,month,id,'Devolvido',reason),'Resultado devolvido.');
    }
  }catch(err){message(err.message,true);}
});
render();
if(storageWarning)message(storageWarning,true);
