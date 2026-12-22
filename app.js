'use strict';
const $ = id => document.getElementById(id);
const nav = [
  ['overview','◫','Visão geral'],['catalog','▤','Indicadores'],['entry','＋','Lançamentos'],
  ['review','✓','Verificação e validação'],['rank','▥','Resultados e ranking'],
  ['plans','▱','Análises e ações'],['audit','◷','Auditoria'],['access','♙','Usuários e acesso']
];
const serverMode=globalThis.RUNTIME==='institutional';
const storageKey='inova-indicadores-public-historico-v1';
function readStorage(kind,key){
  try{return window[kind].getItem(key);}catch{return null;}
}
function savePreference(kind,key,value){
  try{window[kind].setItem(key,value);}catch{}
}
const h = value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});
const numeric = value=>value===null||value===undefined?'—':nf.format(value);
const labels={importado:'Histórico importado',aberto:'Aberto',enviado:'Enviado',verificado:'Verificado',validado:'Validado',devolvido:'Devolvido'};
const weeks=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const period=m=>weeks[Number(m.slice(5))-1]+'/'+m.slice(0,4);
const byId=(list,id)=>list.find(r=>r.id===id);
const opt=(value,label,selected)=>'<option value="'+h(value)+'"'+(value===selected?' selected':'')+'>'+h(label)+'</option>';
const initialHistory=globalThis.HISTORY??[];
let raw, data, active, month=initialHistory.length?'2026-10':'2027-01', unit='', query='', tab=0, compareMonth='';
try{raw=JSON.parse(readStorage('localStorage',storageKey))||Domain.initial(CATALOG,initialHistory);}
catch{raw=Domain.initial(CATALOG,initialHistory);}
let actorId=readStorage('sessionStorage','inova-demo-profile')||'1';
function sync(){
  active=byId(raw.users,actorId);
  if(!active?.active){actorId='1';active=byId(raw.users,'1');}
  data=Domain.view(raw,actorId);
  if(unit&&!byId(data.units,unit))unit='';
}
const isAdmin=()=>active.role===Domain.roles[0];
const can=role=>isAdmin()||active.role===role;
sync();
let theme=readStorage('localStorage','inova-theme')||'light';
function applyTheme(){document.documentElement.dataset.theme=theme;$('theme').setAttribute('aria-pressed',String(theme==='dark'));}
applyTheme();
$('theme').onclick=()=>{theme=theme==='light'?'dark':'light';savePreference('localStorage','inova-theme',theme);applyTheme();};
$('profile').onchange=e=>{actorId=e.target.value;savePreference('sessionStorage','inova-demo-profile',actorId);sync();render();};
function notice(msg){$('notice').textContent=msg;clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('notice').textContent='',3600);}
async function act(action, values) {
  if(serverMode){await loadServer({action,values});render();notice('Alteração registrada.');return;}
  const next=structuredClone(raw);
  Domain.command(next, actorId, action, values);
  const json=JSON.stringify(next);
  let saved=true;
  try{localStorage.setItem(storageKey,json);}catch{saved=false;}
  raw=next;sync();render();notice(saved?'Alteração registrada.':'Alteração registrada nesta sessão.');
}
const currentRows=(useUnit=true)=>data.rows.filter(r=>r.month===month&&(!useUnit||!unit||r.unit===unit));
const name=r=>byId(data.indicators,r.indicator)?.name??r.indicator;
const display=(r,value,key)=>{
  if(value===null||value===undefined||value==='')return '—';
  const kind=byId(data.indicators,r.indicator)?.type;
  if(typeof value!=='number')return String(value);
  if(kind==='PERCENTUAL')return new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:2}).format(value);
  if(kind==='VALOR'&&key!=='goal')return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value);
  return numeric(value);
};
const button=(label,attrs='',primary=false)=>'<button type="button" '+attrs+(primary?' class="primary"':'')+'>'+h(label)+'</button>';
const tag=(label,cls='')=>'<span class="tag '+cls+'">'+h(label)+'</span>';
function table(title,columns,rows,empty='Nenhum registro para os filtros selecionados.',footer=[],focus=-1,variant='',toolbar=''){
  const column=(i)=>i===focus?' class="meeting-column"':'';
  const grid=rows.length?'<div class="table-scroll" tabindex="0" role="region" aria-label="'+h(title)+'"><table><thead><tr>'+columns.map((c,i)=>'<th scope="col"'+column(i)+'>'+h(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((c,i)=>'<td'+column(i)+'>'+c+'</td>').join('')+'</tr>').join('')+'</tbody>'+(footer.length?'<tfoot><tr><th scope="row">'+footer[0]+'</th>'+footer.slice(1).map((c,i)=>'<td'+column(i+1)+'>'+c+'</td>').join('')+'</tr></tfoot>':'')+'</table></div>':'<p class="empty">'+h(empty)+'</p>';
  const scrollControl=rows.length&&focus>=0?'<div class="horizontal-control" hidden><label>Rolar colunas <input type="range" min="0" max="0" value="0" aria-label="Rolagem horizontal de '+h(title)+'"></label></div>':'';
  return '<section class="table-box'+(focus>=0?' presentation-table':'')+variant+'">'+(toolbar||'<h2 class="table-title">'+h(title)+'</h2>')+(focus>=0?'<p class="table-count">'+rows.length+' indicadores · — sem registro na competência</p>':'')+scrollControl+grid+'</section>';
}
const metaStatus={
  'Dentro da Meta':{tone:'met',icon:'✓',label:'Meta atingida'},
  'Fora da Meta':{tone:'missed',icon:'×',label:'Meta não atingida'}
};
function statusMarker(status){
  const entry=metaStatus[status];
  return entry?'<span class="status-marker '+entry.tone+'" title="'+entry.label+'"><span aria-hidden="true">'+entry.icon+'</span><span class="sr">'+entry.label+'</span></span>':'';
}
function statusLabel(status){
  return metaStatus[status]?'<span class="status-label">'+statusMarker(status)+'<span aria-hidden="true">'+metaStatus[status].label+'</span></span>':h(status||'—');
}
function statusLegend(){
  return '<div class="status-legend" aria-label="Legenda">'+Object.keys(metaStatus).map(statusLabel).join('')+'</div>';
}
function head(title,desc,actions=''){return '<div class="heading"><div><h1>'+h(title)+'</h1><p class="sub">'+h(desc)+'</p></div><div class="actions">'+actions+'</div></div>';}
function filters(search=false){
  return '<div class="filters"><label>Competência<input id="month" type="month" value="'+h(month)+'"></label><label>Unidade<select id="unit">'+opt('','Todas as unidades',unit)+data.units.map(u=>opt(u.id,u.city?u.id+' · '+u.city:u.name,unit)).join('')+'</select></label>'+
    (search?'<label>Indicador<input id="query" type="search" value="'+h(query)+'" placeholder="Buscar pelo nome"></label>':'')+
    tag(month.startsWith('2026')?'Histórico de 2026 · unidades com nomes genéricos':'Ambiente de protótipo')+'</div>';
}
function rankRows(m=month){return Domain.rankings(data.rows.filter(r=>r.month===m),data.indicators,data.units);}
function rankPanel(rows){
  return '<div class="card"><div class="panel-head"><h2>Ranking mensal</h2><p class="muted">Nota final por unidade · '+h(period(month))+'</p></div>'+rows.map(r=>
    '<div class="rank-row"><span>'+h(r.rank===null?'—':r.rank+'º')+'</span><strong>'+h(r.id)+'</strong><progress max="10" value="'+Math.max(0,r.grade??0)+'" aria-label="Nota de '+h(r.id)+'"></progress><span>'+h(numeric(r.grade))+'</span></div>').join('')+'</div>';
}
function chart(){
  const months=[...new Set(data.rows.map(r=>r.month).filter(m=>m.slice(0,4)===month.slice(0,4)))].sort();
  const averages=months.map(m=>{
    const ranks=rankRows(m).filter(r=>(!unit||r.id===unit)&&r.grade!==null);
    return ranks.length?ranks.reduce((s,r)=>s+r.grade,0)/ranks.length:null;
  });
  return '<section class="card"><div class="panel-head"><h2>Evolução da nota</h2><p class="muted">'+(unit?h(unit):'Média das unidades com nota')+' · Selecione um mês no gráfico</p></div>'+
    (months.length?'<div class="plot" style="--columns:'+months.length+'">'+months.map((m,i)=>'<button type="button" class="'+(m===month?'active ':'')+(averages[i]===null?'unscored':Number(averages[i].toFixed(2))>=7?'pass':'fail')+'" data-month="'+m+'" style="--height:'+Math.max(0,(averages[i]??0)*16.4)+'px" title="'+h(period(m)+' · '+numeric(averages[i]))+'" aria-label="'+h(period(m)+' · '+numeric(averages[i]))+'"><span aria-hidden="true"></span><span>'+h(period(m).split('/')[0])+'</span></button>').join('')+'</div>':'<p class="empty">Cadastre e valide resultados para exibir a série.</p>')+
    '<p class="muted">Escala de 0 a 10 · Linha de referência em 7</p></section>';
}
function resultsTable(rows,title='Resultados por indicador'){
  return table(title,['Unidade / indicador','Meta','Resultado','Pontos','Situação','Fluxo'],rows.map(r=>[
    '<strong>'+h(name(r))+'</strong><small>'+h(r.unit)+'</small>',h(display(r,r.goal,'goal')),h(display(r,r.value)),h(numeric(r.points)),statusLabel(r.status),tag(labels[r.state]??r.state,r.state==='validado'?'good':'')]));
}
function unitHistory(){
  return data.rows.filter(r=>r.unit===unit&&['importado','validado'].includes(r.state));
}
let cellDetails=[],activeCell,hideDetailTimer;
function hideCellDetail(){
  clearTimeout(hideDetailTimer);
  const tooltip=$('indicator-detail');
  if(tooltip)tooltip.hidden=true;
  activeCell?.removeAttribute('aria-describedby');
  activeCell=null;
}
function indicatorTrend(detail,showLegend=true){
  const {record,indicator,months,byPeriod,configurations}=detail;
  const usePoints=indicator.type==='TEXTO';
  const values=months.map(m=>{
    const row=byPeriod.get(m+'|'+indicator.id);
    const value=usePoints?row?.points:row?.value;
    return Domain.number(value);
  });
  const goals=months.map(m=>{
    const config=configurations.get(m+'|'+indicator.id);
    if(usePoints||!config)return null;
    return ['ge0','le0','eq0'].includes(config.rule)?0:Domain.number(config.goal);
  });
  const finite=[...values,...goals].filter(v=>v!==null);
  const hasGoal=goals.some(v=>v!==null);
  const low=Math.min(0,...finite),high=Math.max(0,...finite);
  const scale=high-low||1;
  // Keep markers at the extrema inside the chart border.
  const bottom=v=>5+(v-low)*90/scale;
  const x=i=>(i+.5)*100/months.length;
  const y=v=>100-bottom(v);
  const bars=months.map((m,i)=>{
    const v=values[i],row=byPeriod.get(m+'|'+indicator.id),goal=goals[i];
    const goalRow=configurations.get(m+'|'+indicator.id);
    const value=v===null?'Sem registro':usePoints?numeric(v)+' pts':display(row,v);
    const status=metaStatus[row?.status];
    const caption=period(m)+' · '+value+(goal===null?'':' · Meta '+display(goalRow,goal,'goal'))+(status?' · '+status.label:'');
    const mark=v===null?'': '<i style="--start:'+bottom(Math.min(0,v))+'%;--bar:'+Math.abs(v)*90/scale+'%"></i>';
    const marker=goal===null?'':'<b class="trend-goal-mark" style="--goal:'+bottom(goal)+'%"></b>';
    return '<li class="'+(m===record.month?'current':'')+(v===null?' absent':'')+(status?' '+status.tone:'')+'" title="'+h(caption)+'"><span class="sr">'+h(caption)+'</span><div class="trend-track" aria-hidden="true">'+mark+marker+'</div><small aria-hidden="true">'+h(period(m).slice(0,3))+'</small></li>';
  }).join('');
  const segments=goals.map((goal,i)=>goal!==null&&i>0&&goals[i-1]!==null
    ?'M'+x(i-1)+','+y(goals[i-1])+' L'+x(i)+','+y(goal):'').join(' ');
  const line=hasGoal?'<svg class="trend-goal-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="'+segments+'" vector-effect="non-scaling-stroke"/></svg>':'';
  return '<p class="trend-label">'+(usePoints?'Evolução dos pontos':'Evolução do resultado')+'</p>'+
    (finite.length?'<div class="trend-chart"><ol class="trend-bars" style="--baseline:'+bottom(0)+'%">'+bars+'</ol>'+line+'</div>'+
      (showLegend?'<div class="trend-key"><span class="met"><i class="key-bar" aria-hidden="true"></i> Meta atingida</span><span class="missed"><i class="key-bar" aria-hidden="true"></i> Meta não atingida</span>'+
        (hasGoal?'<span><i class="key-goal" aria-hidden="true"></i> Meta do mês</span>':'')+'</div>':'')
      :'<p class="muted">Sem valores disponíveis para o gráfico.</p>');
}
function showCellDetail(anchor){
  const detail=cellDetails[Number(anchor.dataset.indicatorDetail)];
  const tooltip=$('indicator-detail');
  if(!detail||!tooltip)return;
  hideCellDetail();
  const {record,indicator}=detail;
  tooltip.innerHTML='<strong>'+h(indicator.name)+'</strong><div class="indicator-detail-summary"><span>'+h(period(record.month))+'</span><span>Meta <b>'+h(display(record,record.goal,'goal'))+'</b></span><span>Resultado <b>'+h(display(record,record.value))+'</b></span>'+(record.points==null?'':'<span>Pontos <b>'+h(numeric(record.points))+'</b></span>')+'</div>'+indicatorTrend(detail);
  tooltip.hidden=false;
  activeCell=anchor;
  anchor.setAttribute('aria-describedby','indicator-detail');
  const rect=anchor.getBoundingClientRect();
  const width=tooltip.offsetWidth,height=tooltip.offsetHeight;
  tooltip.style.left=Math.max(8,Math.min(rect.left,window.innerWidth-width-8))+'px';
  const above=rect.top-height-8;
  tooltip.style.top=(above>=8?above:Math.max(8,Math.min(rect.bottom+8,window.innerHeight-height-8)))+'px';
}
function connectIndicatorDetails(){
  const main=$('main');
  const tooltip=$('indicator-detail');
  if(!tooltip)return;
  const hideSoon=()=>{clearTimeout(hideDetailTimer);hideDetailTimer=setTimeout(hideCellDetail,140);};
  main.querySelectorAll('[data-indicator-detail]').forEach(anchor=>{
    anchor.addEventListener('pointerenter',()=>showCellDetail(anchor));
    anchor.addEventListener('pointerleave',hideSoon);
    anchor.addEventListener('focus',()=>showCellDetail(anchor));
    anchor.addEventListener('blur',hideSoon);
    anchor.addEventListener('click',()=>showCellDetail(anchor));
  });
  tooltip.addEventListener('pointerenter',()=>clearTimeout(hideDetailTimer));
  tooltip.addEventListener('pointerleave',hideSoon);
  main.querySelector('.table-scroll')?.addEventListener('scroll',hideCellDetail,{passive:true});
  window.addEventListener('scroll',hideCellDetail,{passive:true,signal:tableScrollAbort.signal});
  window.addEventListener('resize',hideCellDetail,{signal:tableScrollAbort.signal});
}
const presentationLogo='<img class="brand-light" src="assets/logo-inova-cor.webp" alt="Fundação iNOVA Capixaba"><img class="brand-dark" src="assets/logo-inova-branco.webp" alt="Fundação iNOVA Capixaba">';
const presentationViews=['Visão da unidade','Comparativo de resultados','Histórico por indicador','Comparativo com gráfico'];
function presentation(){
  if(!unit)unit=data.units.find(u=>currentRows(false).some(r=>r.unit===u.id))?.id??data.units[0]?.id??'';
  const history=unitHistory();
  const months=[...new Set(history.map(r=>r.month))].sort();
  const earlier=months.filter(m=>m<month).reverse();
  const reference=earlier.includes(compareMonth)?compareMonth:earlier[0];
  const current=history.filter(r=>r.month===month);
  const previous=history.filter(r=>r.month===reference);
  const indicatorIds=data.indicators.map(indicator=>indicator.id);
  const periods=[...new Set([month,...earlier])];
  const byPeriod=new Map(history.map(r=>[r.month+'|'+r.indicator,r]));
  const configurations=new Map(data.rows.filter(r=>r.unit===unit).map(r=>[r.month+'|'+r.indicator,r]));
  const indicatorsForPeriods=selectedPeriods=>indicatorIds.filter(id=>selectedPeriods.some(m=>configurations.has(m+'|'+id)));
  const tooltip='<aside id="indicator-detail" class="indicator-detail" role="tooltip" hidden></aside>';
  const displayRecord=(id,m)=>{
    const key=m+'|'+id;
    const result=byPeriod.get(key);
    const config=configurations.get(key);
    if(!config)return '<span class="muted">—</span>';
    const record=result??{...config,value:null,points:null,status:''};
    const indicator=byId(data.indicators,id);
    const tone=metaStatus[record.status]?.tone??'neutral';
    const index=cellDetails.push({record,indicator,months:[...periods].reverse(),byPeriod,configurations})-1;
    return '<button type="button" class="result-cell '+tone+'" data-indicator-detail="'+index+'"><span class="result-value">'+statusMarker(record.status)+'<strong>'+h(display(record,record.value))+'</strong></span>'+
      '<small class="cell-goal">Meta '+h(display(record,record.goal,'goal'))+'</small>'+
      (record.points==null?'':'<small>'+h(numeric(record.points))+' pts</small>')+'</button>';
  };
  const grade=m=>{
    const value=Domain.totals(history.filter(r=>r.month===m),data.indicators).grade;
    if(value===null)return '<span class="muted">—</span>';
    const met=Number(value.toFixed(2))>=7;
    return '<strong class="final-grade '+(met?'met':'missed')+'" aria-label="'+h(numeric(value)+(met?', nota igual ou superior a 7':', nota abaixo de 7'))+'">'+h(numeric(value))+'</strong>';
  };
  const selectedUnit=byId(data.units,unit);
  const filters='<div class="filters"><label>Unidade<select id="unit">'+data.units.map(u=>opt(u.id,u.id===u.name?u.name:u.id+' · '+u.name,unit)).join('')+'</select></label>'+
    '<label>Competência da reunião<input id="month" type="month" value="'+h(month)+'"></label></div>';
  const titles=presentationViews;
  const tabs='<nav class="presentation-tabs actions" aria-label="Telas da apresentação">'+titles.map((title,i)=>button(title,'data-tab="'+i+'" aria-pressed="'+(tab===i)+'"',tab===i)).join('')+'</nav>';
  const compactToolbar=title=>'<header class="comparison-toolbar"><div class="comparison-brand">'+presentationLogo+'<div><h1>'+h(title)+'</h1><p class="muted">'+h((selectedUnit?.name??'Unidade indisponível')+' · '+period(month))+'</p></div></div>'+
      '<div class="comparison-controls"><label>Unidade<select id="unit">'+data.units.map(u=>opt(u.id,u.name,unit)).join('')+'</select></label>'+
      '<label>Competência<input id="month" type="month" value="'+h(month)+'"></label>'+
      (tab===1?'<label>Mês de comparação<select id="compare-month"'+(earlier.length?'':' disabled')+'>'+(earlier.length?earlier.map(m=>opt(m,period(m),reference)).join(''):opt('','Sem mês anterior',''))+'</select></label>':'')+
      '<label>Visualização<select id="presentation-view">'+titles.map((label,i)=>opt(String(i),label,String(tab))).join('')+'</select></label>'+
      button(theme==='dark'?'Tema claro':'Tema escuro','data-presentation-theme')+button('Sair','data-exit')+'</div>'+
      '<div class="comparison-legend">'+statusLegend()+(tab===1?'':'<span><i aria-hidden="true"></i> Meta do mês</span>')+'</div></header>';
  if(tab===3){
    const priorDate=new Date(month+'-01T00:00:00Z');
    priorDate.setUTCMonth(priorDate.getUTCMonth()-1);
    const priorMonth=priorDate.toISOString().slice(0,7);
    const title='Comparativo com gráfico';
    const unitIndicators=indicatorsForPeriods([month,priorMonth]).map(id=>byId(data.indicators,id));
    return table(title,['Indicador','Mês selecionado · '+period(month),'Mês anterior · '+period(priorMonth),'Evolução do indicador'],
      unitIndicators.map(indicator=>[
        '<strong class="comparison-indicator">'+h(indicator.name)+'</strong>',
        displayRecord(indicator.id,month),
        displayRecord(indicator.id,priorMonth),
        '<div class="comparison-trend">'+indicatorTrend({record:{month},indicator,months:[...periods].reverse(),byPeriod,configurations},false)+'</div>'
      ]), 'Nenhum indicador configurado para esta unidade nas competências exibidas.', ['Nota final',grade(month),grade(priorMonth),''],1,' comparison-table',compactToolbar(title))+tooltip;
  }
  const heading='<div class="presentation-heading-brand">'+presentationLogo+head(titles[tab],(selectedUnit?.name??'Unidade indisponível')+' · '+period(month),button('Anterior','data-slide="-1"')+button('Próximo','data-slide="1"')+button(theme==='dark'?'Tema claro':'Tema escuro','data-presentation-theme')+button('Sair','data-exit'))+'</div>';
  if(tab===0){
    const score=Domain.totals(current,data.indicators);
    const prior=Domain.totals(previous,data.indicators);
    const delta=score.grade===null||prior.grade===null?null:score.grade-prior.grade;
    const applied=score.grade===null?null:Math.max(0,Math.min(score.bonus,score.grade-score.base));
    const outside=current.filter(r=>r.status==='Fora da Meta');
    const noResult=current.filter(r=>r.value===undefined||r.value===null||r.value==='');
    const metrics=[
      ['Nota final',grade(month),'Referência de avaliação · 7,0'],
      ['Pontos normais',h(numeric(score.count?score.base:null)),'Subtotal de indicadores sem bônus'],
      ['Bônus aplicado',h(numeric(applied)),score.count?h(numeric(score.bonus)+' pts de bônus apurados'):'Sem pontuação'],
      ['Variação da nota',delta===null?'—':h((delta>0?'+':'')+numeric(delta))+' pts',reference?'Em relação a '+period(reference):'Sem competência anterior']
    ];
    const cards='<div class="cards">'+metrics.map(([label,value,detail])=>'<section class="card metric"><div>'+h(label)+'</div><div class="value">'+value+'</div><small class="muted">'+h(detail)+'</small></section>').join('')+'</div>';
    const followup='<div class="card"><h2>Acompanhamento da competência</h2><p class="muted">'+outside.length+' fora da meta · '+noResult.length+' sem resultado cadastrado</p>'+
      (outside.length?'<ul class="follow-up">'+[...outside].sort((a,b)=>(b.weight??0)-(a.weight??0)).map(r=>'<li>'+statusMarker(r.status)+'<span>'+h(name(r))+'</span><strong>'+h(numeric(r.weight))+' peso</strong></li>').join('')+'</ul>':'<p class="muted">Sem indicadores registrados fora da meta.</p>')+
      '</div>';
    return heading+filters+tabs+cards+'<div class="panels">'+chart()+followup+'</div>';
  }
  if(tab===1)return table('Comparativo de resultados',
    ['Indicador','Resultado · '+period(month),reference?'Resultado · '+period(reference):'Competência anterior'],
    indicatorsForPeriods([month,reference]).map(id=>['<strong>'+h(byId(data.indicators,id)?.name??id)+'</strong>',displayRecord(id,month),displayRecord(id,reference)]),
    'Nenhum indicador configurado para esta unidade nas competências exibidas.',['Nota final',grade(month),grade(reference)],1,' comparison-results-table',compactToolbar('Comparativo de resultados'))+tooltip;
  const unitHistoryIds=indicatorsForPeriods(periods);
  return table('Histórico por indicador',
    ['Indicador',...periods.map(period)],
    unitHistoryIds.map(id=>['<strong>'+h(byId(data.indicators,id)?.name??id)+'</strong>',...periods.map(m=>displayRecord(id,m))]),
    'Nenhum indicador configurado para esta unidade nas competências exibidas.',
    ['Nota final',...periods.map(grade)],1,' history-table',compactToolbar('Histórico por indicador'))+tooltip;
}
function overview(presenting=false){
  const rows=presenting?unitHistory().filter(r=>r.month===month):currentRows(), ranks=rankRows(), included=ranks.filter(r=>(!unit||r.id===unit)&&r.grade!==null);
  const average=included.length?included.reduce((s,r)=>s+r.grade,0)/included.length:null;
  const cards=[
    ['Nota '+(unit?'da unidade':'média'),numeric(average),'Nota calculada para a competência'],
    ['Resultados com pontuação',rows.filter(r=>['importado','validado'].includes(r.state)&&r.points!==null&&r.points!==undefined).length,'Registros importados ou validados'],
    ['Dentro da meta',rows.filter(r=>['importado','validado'].includes(r.state)&&r.status==='Dentro da Meta').length,'Conforme situação registrada'],
    presenting?['Nota anterior',numeric(Domain.totals(unitHistory().filter(r=>r.month===[...new Set(unitHistory().map(item=>item.month))].filter(m=>m<month).sort().at(-1)),data.indicators).grade),'Última competência anterior disponível']:['Em revisão',rows.filter(r=>['enviado','verificado'].includes(r.state)).length,'Aguardam verificação ou validação']
  ];
  return '<div class="cards">'+cards.map(([label,v,detail])=>'<section class="card metric"><div class="label">'+h(label)+'</div><div class="value">'+h(v)+'</div><small class="muted">'+h(detail)+'</small></section>').join('')+'</div><div class="panels">'+chart()+(presenting?rankPanel(ranks.filter(r=>r.id===unit)):rankPanel(ranks))+'</div>';
}
const match=r=>name(r).toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'));
let tableResize, tableScrollAbort;
function connectTableScroll(){
  tableResize?.disconnect();
  tableScrollAbort?.abort();
  tableScrollAbort=new AbortController();
  const control=$('main').querySelector('.horizontal-control');
  if(!control)return;
  const scroller=control.nextElementSibling;
  const slider=control.querySelector('input');
  const refresh=()=>{
    if(!document.body.classList.contains('presentation-compact')){
      const available=window.innerHeight-scroller.getBoundingClientRect().top-16;
      scroller.style.maxHeight=Math.max(210,Math.floor(available))+'px';
    }
    slider.max=Math.max(0,scroller.scrollWidth-scroller.clientWidth);
    slider.value=scroller.scrollLeft;
    control.hidden=Number(slider.max)===0;
  };
  scroller.addEventListener('scroll',()=>{slider.value=scroller.scrollLeft;},{passive:true});
  slider.addEventListener('input',()=>{scroller.scrollLeft=Number(slider.value);});
  refresh();
  tableResize=new ResizeObserver(refresh);
  tableResize.observe(scroller);
  tableResize.observe(scroller.querySelector('table'));
  window.addEventListener('resize',refresh,{signal:tableScrollAbort.signal});
}
function render(){
  hideCellDetail();
  cellDetails=[];
  const view=location.hash.slice(1)||'overview';
  document.body.classList.toggle('presentation',view==='present');
  document.body.classList.toggle('presentation-compact',view==='present'&&tab!==0);
  document.title='iNOVA Indicadores · '+(nav.find(r=>r[0]===view)?.[2]??'Apresentação');
  $('crumb').textContent=nav.find(r=>r[0]===view)?.[2]??'Visão geral';
  $('profile').innerHTML=(serverMode?[active]:raw.users.filter(u=>u.active)).map(u=>opt(u.id,u.name,actorId)).join('');
  $('profile').disabled=serverMode;
  $('nav').innerHTML=nav.filter(([id])=>id!=='audit'||isAdmin()).map(([id,icon,title])=>'<a href="#'+id+'"'+(view===id?' aria-current="page"':'')+'><i aria-hidden="true">'+icon+'</i>'+h(title)+'</a>').join('');
  const rows=currentRows().filter(match);
  let html;
  switch(view){
    case 'catalog':
      html=head('Indicadores','Cadastro do catálogo e configuração mensal por unidade.',isAdmin()?button('Nova configuração','data-new="define"',true):'')+filters(true)+table('Configurações',['Indicador','Unidade','Meta','Peso','Regra','Ação'],rows.map(r=>[
        '<strong>'+h(name(r))+'</strong><small>'+h(byId(data.indicators,r.indicator)?.type)+(byId(data.indicators,r.indicator)?.bonus?' · Bônus':'')+'</small>',h(r.unit),h(display(r,r.goal,'goal')),h(numeric(r.weight)),h(Domain.rules[r.rule]),button(isAdmin()&&['aberto','devolvido'].includes(r.state)?'Editar':'Ver fórmula','data-detail="'+h(r.id)+'"')]));
      break;
    case 'entry':
      html=head('Lançamento mensal','Registre o resultado por indicador e encaminhe para verificação.')+filters(true)+table('Registros da competência',['Indicador','Unidade','Meta','Resultado','Fluxo','Ação'],rows.map(r=>[
        h(name(r)),h(r.unit),h(display(r,r.goal,'goal')),h(display(r,r.value)),tag(labels[r.state]),can(Domain.roles[1])&&['aberto','devolvido'].includes(r.state)?button('Lançar','data-submit="'+h(r.id)+'"'):'—']));
      break;
    case 'review':
      html=head('Verificação e validação','Confira os resultados enviados, registre devoluções e valide a competência.')+filters(true)+table('Fila de revisão',['Indicador','Unidade','Resultado','Pontos','Estado','Ações'],rows.filter(r=>['enviado','verificado','validado','devolvido'].includes(r.state)).map(r=>{
        const allowed=(r.state==='enviado'&&can(Domain.roles[2]))||(r.state==='verificado'&&can(Domain.roles[3]));
        const action=r.state==='enviado'?'verify':'validate';
        return [h(name(r)),h(r.unit),h(display(r,r.value)),h(numeric(r.points)),tag(labels[r.state])+(r.reason?'<small>'+h(r.reason)+'</small>':''),allowed?'<div class="actions">'+button(action==='verify'?'Verificar':'Validar','data-change="'+action+'" data-id="'+h(r.id)+'"',true)+button('Devolver','data-return="'+h(r.id)+'"')+'</div>':'—'];
      }));
      break;
    case 'rank':
      html=head('Resultados e ranking','Pontuação normal, bônus e nota consolidada da competência.',button('Apresentar','data-present',true))+filters()+table('Classificação mensal',['Posição','Unidade','Pontos normais','Bônus','Nota final','Resultados com pontos'],rankRows().map(r=>[h(r.rank===null?'—':r.rank+'º'),'<strong>'+h(r.id)+'</strong><small>'+h(r.name)+'</small>',h(r.count?numeric(r.base):'—'),h(r.count?numeric(r.bonus):'—'),h(numeric(r.grade)),h(r.count)]))+resultsTable(currentRows());
      break;
    case 'plans':
      html=head('Análises e planos de ação','Associe a análise crítica e a ação corretiva a um resultado mensal.',can(Domain.roles[1])?button('Novo plano','data-new="plan"',true):'')+filters()+table('Acompanhamento',['Indicador / unidade','Análise crítica','Ação','Responsável','Prazo','Estado','Ação'],data.plans.filter(p=>currentRows().some(r=>r.id===p.rowId)).map(p=>[
        '<strong>'+h(name(byId(data.rows,p.rowId)))+'</strong><small>'+h(p.unit)+'</small>',h(p.analysis),h(p.task),h(p.owner),h(p.due.split('-').reverse().join('/')),tag(p.state),can(Domain.roles[1])?button('Editar','data-plan="'+h(p.id)+'"'):'—']));
      break;
    case 'audit':
      html=head('Histórico e auditoria','Consulte o autor e os valores anterior e posterior de cada alteração.')+
        table('Eventos recentes',['Data e hora','Autor','Entidade','Ação','Detalhes'],data.audit.map((a,i)=>[
          h(new Date(a.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})),h(a.actor),h(a.entity)+'<small>'+h(a.id)+'</small>',h(({define:'Configuração',submit:'Envio',verify:'Verificação',validate:'Validação',return:'Devolução',plan:'Plano de ação',user:'Permissão'})[a.action]),button('Comparar','data-audit="'+i+'"')]));
      break;
    case 'access':
      html=head('Usuários e acesso',''+(serverMode?'Perfis institucionais e escopo por unidade.':'Perfis demonstrativos com escopo por unidade. Integração institucional pendente de homologação da GTIC.'),isAdmin()?button('Novo usuário','data-new="user"',true):'')+
        table('Perfis do ambiente',['Nome','Permissão','Unidade','Acesso','Ação'],(isAdmin()?data.users:[active]).map(u=>[h(u.name),h(u.role),h(u.unit||'Todas'),tag(u.active?'Ativo':'Inativo',u.active?'good':''),isAdmin()&&u.id!==active.id?button('Editar','data-user="'+h(u.id)+'"'):'—']));
      break;
    case 'present':
      html=presentation();break;
    default:
      html=head('Monitoramento de indicadores','Acompanhe resultados, metas e desempenho das unidades avaliadas.',button('Modo apresentação','data-present',true))+filters()+overview()+resultsTable(currentRows(),'Resultados da competência');
  }
  $('main').innerHTML=html;
  connectTableScroll();
  connectIndicatorDetails();
  if($('month'))$('month').onchange=e=>{if(e.target.value){month=e.target.value;render();}};
  if($('unit'))$('unit').onchange=e=>{unit=e.target.value;compareMonth='';render();};
  if($('presentation-view'))$('presentation-view').onchange=e=>{tab=Number(e.target.value);render();};
  if($('compare-month'))$('compare-month').onchange=e=>{compareMonth=e.target.value;render();};
  if($('query'))$('query').oninput=e=>{query=e.target.value;const caret=e.target.selectionStart;render();$('query').focus();$('query').setSelectionRange(caret,caret);};
}
function field(label,key,value='',type='text',required=true){
  return '<label>'+h(label)+'<input name="'+key+'" type="'+type+'" value="'+h(value)+'"'+(required?' required':'')+' maxlength="4000"></label>';
}
function select(label,key,options){return '<label>'+h(label)+'<select name="'+key+'">'+options+'</select></label>';}
function area(label,key,val='',required=true){return '<label>'+h(label)+'<textarea name="'+key+'" maxlength="4000"'+(required?' required':'')+'>'+h(val)+'</textarea></label>';}
function checkbox(label,key,checked){return '<label>'+h(label)+'<input type="checkbox" name="'+key+'"'+(checked?' checked':'')+'></label>';}
function dialog(title,body,onSave){
  const form=$('dialogForm');
  form.innerHTML='<h2>'+h(title)+'</h2>'+body+'<p class="error" role="alert"></p><div class="dialog-foot">'+button(onSave?'Cancelar':'Fechar','data-close')+(onSave?'<button class="primary">Salvar</button>':'')+'</div>';
  form.onsubmit=async e=>{
    e.preventDefault(); if(!onSave)return;
    try{await onSave(Object.fromEntries(new FormData(form)));$('dialog').close();}
    catch(err){form.querySelector('.error').textContent=err.message;}
  };
  $('dialog').showModal();
}
function define(r){
  const ind=byId(data.indicators,r?.indicator);
  dialog(r?'Editar configuração':'Nova configuração',
    select('Indicador existente','indicator',opt('','Cadastrar indicador',r?.indicator)+data.indicators.map(i=>opt(i.id,i.name,r?.indicator)).join(''))+
    field('Nome do novo indicador','name','', 'text',false)+
    select('Tipo do novo indicador','type',['INTEIRO','NUMERO','PERCENTUAL','VALOR','TEXTO'].map(v=>opt(v,v,ind?.type)).join(''))+
    checkbox('Novo indicador de bônus','bonus',false)+
    select('Unidade','unit',data.units.map(u=>opt(u.id,u.id,r?.unit||unit)).join(''))+
    field('Competência','month',r?.month||month,'month')+
    field('Meta','goal',r?.goal??'')+field('Peso','weight',r?.weight??'')+
    select('Regra de pontuação','rule',Object.entries(Domain.rules).map(([k,v])=>opt(k,v,r?.rule)).join(''))+
    area('Fórmula ou referência metodológica','formula',r?.formula??'',false),p=>{
      if(r&&(p.unit!==r.unit||p.month!==r.month||p.indicator!==r.indicator))throw Error('Para outra unidade, competência ou indicador, use Nova configuração.');
      return act('define',{...p,bonus:p.bonus==='on',version:r?.version});
    });
}
function plan(old){
  const rows=currentRows().filter(r=>r.value!==''&&r.value!==undefined);
  if(!rows.length&&!old){notice('Registre um resultado antes de criar o plano.');return;}
  dialog(old?'Editar plano':'Nova análise e plano',
    select('Resultado','id',rows.map(r=>opt(r.id,r.unit+' · '+name(r),old?.rowId)).join(''))+
    area('Análise crítica','analysis',old?.analysis)+area('Ação','task',old?.task)+field('Responsável','owner',old?.owner)+field('Prazo','due',old?.due,'date')+checkbox('Concluído','done',old?.state==='Concluído'),p=>{
      if(old&&p.id!==old.rowId)throw Error('O resultado vinculado deve permanecer o mesmo.');
      return act('plan',{...p,planId:old?.id,done:p.done==='on'});
    });
}
function user(old){
  dialog(old?'Editar usuário':'Novo usuário demonstrativo',field('Nome','name',old?.name)+(serverMode&& !old ? field('Identificador institucional','subject'):'')+
    select('Perfil','role',Domain.roles.map(r=>opt(r,r,old?.role??'Consulta')).join(''))+
    select('Escopo','unit',opt('','Todas as unidades',old?.unit)+data.units.map(u=>opt(u.id,u.id,old?.unit)).join(''))+
    checkbox('Ativo','active',old?.active??true),p=>act('user',{...p,id:old?.id,active:p.active==='on'}));
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  const row=id=>byId(data.rows,id);
  try{
    if('close' in d)$('dialog').close();
    if(d.month){month=d.month;render();}
    if('present' in d){tab=0;location.hash='present';}
    if('presentationTheme' in d){$('theme').onclick();render();}
    if('exit' in d)location.hash='overview';
    if(d.slide){tab=(tab+Number(d.slide)+presentationViews.length)%presentationViews.length;render();}
    if(d.tab!==undefined){tab=Number(d.tab);render();}
    if(d.new==='define')define();
    if(d.new==='plan')plan();
    if(d.new==='user')user();
    if(d.plan)plan(byId(data.plans,d.plan));
    if(d.user)user(byId(data.users,d.user));
    if(d.detail){
      const r=row(d.detail);
      if(isAdmin()&&['aberto','devolvido'].includes(r.state))define(r);
      else dialog(name(r),'<p>'+h(r.unit+' · '+period(r.month))+'</p><p>'+h(Domain.rules[r.rule])+'</p><p>'+h(r.formula||'Sem fórmula textual disponível.')+'</p>'+(r.source?'<p class="muted">'+h(r.source+' · linha '+r.line)+'</p>':''));
    }
    if(d.audit!==undefined){
      const a=data.audit[Number(d.audit)];
      dialog('Detalhes da alteração','<label>Antes<textarea rows="6" readonly>'+h(JSON.stringify(a.before,null,2))+'</textarea></label><label>Depois<textarea rows="8" readonly>'+h(JSON.stringify(a.after,null,2))+'</textarea></label>');
    }
    if(d.submit){
      const r=row(d.submit);
      dialog('Lançar '+name(r),'<p>'+h(r.unit+' · '+period(r.month)+' · '+Domain.rules[r.rule])+'</p>'+
        (r.reason?'<p class="warn">'+h(r.reason)+'</p>':'')+field('Resultado','value',r.value)+(r.rule==='manual'?field('Pontuação','points',r.points):''),p=>act('submit',{...p,id:r.id,version:r.version}));
    }
    if(d.change){const r=row(d.id);await act(d.change,{id:r.id,version:r.version});}
    if(d.return){const r=row(d.return);dialog('Devolver resultado',area('Motivo da devolução','reason'),p=>act('return',{...p,id:r.id,version:r.version}));}
  }catch(err){notice(err.message);}
});
document.addEventListener('keydown',e=>{
  if(location.hash!=='#present'||$('dialog').open)return;
  if(e.key==='Escape'){if(activeCell){hideCellDetail();return;}location.hash='overview';}
  if(e.target?.closest?.('input,select,textarea,.table-scroll'))return;
  if(['ArrowRight','ArrowLeft'].includes(e.key)){tab=(tab+(e.key==='ArrowRight'?1:presentationViews.length-1))%presentationViews.length;render();}
});
window.addEventListener('hashchange',()=>{query='';render();});
window.addEventListener('storage',e=>{
  if(!serverMode&&e.key===storageKey&&e.newValue){raw=JSON.parse(e.newValue);sync();render();}
});
async function loadServer(payload) {
  const response=await fetch('/api/state',payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{});
  const result=await response.json();
  if(!response.ok)throw Error(result.error);
  actorId=result.actor.id;active=result.actor;data=result.data;
  raw=data;
}
if(serverMode){
  $('profile').disabled=true;
  loadServer().then(()=>{month=data.rows.map(r=>r.month).sort().at(-1)??'2027-01';render();})
    .catch(err=>{$('main').innerHTML=head('Acesso institucional',err.message);});
}else render();
