(function (root) {
  const roles = ['Administração', 'Lançamento', 'Verificação', 'Validação', 'Consulta'];
  const rules = {manual:'Pontuação informada',ge:'≥ Meta',le:'≤ Meta',eq:'= Meta',ge0:'≥ Zero',le0:'≤ Zero',eq0:'= Zero',text:'Cumprido / Não Cumprido'};
  const number = value => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    const s = String(value ?? '').trim();
    if (!/^[+-]?(?:\d+(?:[.,]\d+)?|\d{1,3}(?:\.\d{3})+,\d+)%?$/.test(s)) return null;
    return Number(s.replace(/%$/,'').includes(',') ? s.replace(/\./g,'').replace(',','.').replace('%','') : s.replace('%','')) / (s.endsWith('%') ? 100 : 1);
  };
  const round = n => Number(n.toFixed(9));
  const score = (row, value, manual) => {
    const s = String(value ?? '').trim().toLocaleLowerCase('pt-BR');
    if (!s || s === 'não lançado') throw Error('Informe um resultado para enviar.');
    if (row.rule === 'manual') {
      const points = number(manual);
      if (points === null) throw Error('Informe a pontuação para revisão.');
      return {points, status:'Pontuação informada'};
    }
    if (typeof row.weight !== 'number') throw Error('Cadastre o peso antes de lançar.');
    if (s === 'isento') return {points:row.weight,status:'Isento'};
    let met;
    if (row.rule === 'text') {
      if (!['cumprido','não cumprido'].includes(s)) throw Error('Use Cumprido, Não Cumprido ou Isento.');
      met = s === 'cumprido';
    } else {
      const actual = number(value), target = row.rule.endsWith('0') ? 0 : number(row.goal);
      if (actual === null || target === null) throw Error('Informe um número válido e confira a meta.');
      met = {ge:actual>=target,le:actual<=target,eq:actual===target}[row.rule.replace(/0$/,'')];
    }
    return {points:met ? row.weight : 0,status:met ? 'Dentro da Meta' : 'Fora da Meta'};
  };
  function totals(rows, indicators) {
    let base=0, bonus=0, count=0;
    for (const row of rows) {
      if (!['importado','validado'].includes(row.state) || !Number.isFinite(row.points)) continue;
      if (indicators.find(item=>item.id===row.indicator)?.bonus) bonus+=row.points;
      else base+=row.points;
      count++;
    }
    return {base:round(base),bonus:round(bonus),grade:count ? round(base>=10 ? 10 : Math.min(10,base+bonus)) : null,count};
  }
  function rankings(rows, indicators, units) {
    let rank=0, previous;
    return units.map(unit=>({...unit,...totals(rows.filter(r=>r.unit===unit.id),indicators)}))
      .sort((a,b)=>(b.grade??-Infinity)-(a.grade??-Infinity))
      .map(unit=>{
        if (unit.grade===null) return {...unit,rank:null};
        if (previous!==unit.grade) {rank++;previous=unit.grade;}
        return {...unit,rank};
      });
  }
  function initial(catalog, history) {
    return {...structuredClone(catalog),rows:structuredClone(history),plans:[],audit:[],
      users:roles.map((role,i)=>({id:String(i+1),name:role+' Demo',role,unit:'',active:true}))};
  }
  function command(state, actorId, action, p) {
    const actor = state.users.find(u=>u.id===actorId && u.active);
    if (!actor) throw Error('Perfil sem acesso.');
    const admin = actor.role===roles[0];
    const permit = role=>{if (!admin && actor.role!==role) throw Error('Perfil sem permissão para esta ação.');};
    const nonempty = value=>{const s=String(value??'').trim();if(!s||s.length>4000)throw Error('Preencha os campos obrigatórios (até 4.000 caracteres).');return s;};
    const row = state.rows.find(r=>r.id===p.id);
    const scope = unit=>{if(actor.unit && actor.unit!==unit) throw Error('Unidade fora do perfil.');};
    const addAudit = (entity,id,before,after)=>state.audit.unshift({at:new Date().toISOString(),actor:actor.name,unit:after?.unit??'',action,entity,id,before,after:structuredClone(after)});
    if (action==='define') {
      permit(roles[0]); scope(p.unit);
      if (!state.units.some(u=>u.id===p.unit) || !/^20\d\d-(0[1-9]|1[0-2])$/.test(p.month) || !(p.rule in rules)) throw Error('Confira unidade, competência e regra.');
      const weight=number(p.weight); if(weight===null||weight<0)throw Error('Peso inválido.');
      const idInd=p.indicator||'custom-'+Date.now();
      const newIndicator = p.indicator ? null : {id:idInd,name:nonempty(p.name),type:nonempty(p.type),bonus:p.bonus===true};
      if (!newIndicator && !state.indicators.some(i=>i.id===idInd)) throw Error('Indicador inválido.');
      const current=state.rows.find(r=>r.unit===p.unit&&r.indicator===idInd&&r.month===p.month);
      if(current && !['aberto','devolvido'].includes(current.state))throw Error('A configuração está vinculada a um resultado protegido.');
      if(current && current.version!==p.version)throw Error('A configuração mudou. Reabra o cadastro.');
      const before=current?structuredClone(current):null;
      const item={...current,id:current?.id??[p.unit,idInd,p.month].join('_'),unit:p.unit,month:p.month,indicator:idInd,goal:nonempty(p.goal),weight,rule:p.rule,formula:String(p.formula??'').slice(0,4000),state:current?.state??'aberto',version:(current?.version??0)+1};
      if(newIndicator)state.indicators.push(newIndicator);
      if(current)Object.assign(current,item);else state.rows.push(item);
      addAudit('Configuração',item.id,before,item);return;
    }
    if(action==='user'){
      permit(roles[0]);
      const old=state.users.find(u=>u.id===p.id);
      if(!roles.includes(p.role)||(p.unit&&!state.units.some(u=>u.id===p.unit))||old?.id===actor.id)throw Error('Perfil inválido ou alteração do próprio acesso.');
      const subject=old?.subject??(p.subject?nonempty(p.subject):undefined);
      if (subject&&state.users.some(u=>u.id!==old?.id&&u.subject===subject)) throw Error('Identificador institucional já vinculado.');
      const item={id:old?.id??'user-'+Date.now(),name:nonempty(p.name),role:p.role,unit:p.unit||'',active:p.active===true,subject};
      const before=old?structuredClone(old):null;
      if(old)Object.assign(old,item);else state.users.push(item);
      addAudit('Usuário',item.id,before,item);return;
    }
    if(action==='plan'){
      permit(roles[1]);
      if(!row)throw Error('Selecione um resultado.');
      scope(row.unit);
      const old=state.plans.find(i=>i.id===p.planId && i.rowId===row.id);
      const item={id:old?.id??'plan-'+Date.now(),rowId:row.id,unit:row.unit,analysis:nonempty(p.analysis),task:nonempty(p.task),owner:nonempty(p.owner),due:nonempty(p.due),state:p.done===true?'Concluído':'Aberto'};
      if(!/^\d{4}-\d{2}-\d{2}$/.test(item.due))throw Error('Prazo inválido.');
      const before=old?structuredClone(old):null;
      if(old)Object.assign(old,item);else state.plans.push(item);
      addAudit('Plano',item.id,before,item);return;
    }
    if(!row)throw Error('Resultado indisponível.');
    scope(row.unit);
    if(p.version!==row.version)throw Error('O registro mudou. Atualize e tente novamente.');
    const before=structuredClone(row);
    if(action==='submit'){
      permit(roles[1]);
      if(!['aberto','devolvido'].includes(row.state))throw Error('O resultado está bloqueado para lançamento.');
      const value=nonempty(p.value);
      Object.assign(row,score(row,value,p.points),{value,state:'enviado'});
    }else if(action==='verify'){
      permit(roles[2]);
      if(row.state!=='enviado')throw Error('Aguardando envio.');
      row.state='verificado';
    }else if(action==='validate'){
      permit(roles[3]);
      if(row.state!=='verificado')throw Error('Aguardando verificação.');
      row.state='validado';
    }else if(action==='return'){
      if(!admin && !((row.state==='enviado'&&actor.role===roles[2])||(row.state==='verificado'&&actor.role===roles[3])))throw Error('Perfil sem permissão para devolver.');
      if(!['enviado','verificado'].includes(row.state))throw Error('Estado incompatível com devolução.');
      row.reason=nonempty(p.reason);row.state='devolvido';
    }else throw Error('Ação desconhecida.');
    row.version++;
    addAudit('Resultado',row.id,before,row);
  }
  function view(state, id) {
    const actor=state.users.find(u=>u.id===id&&u.active);
    if(!actor)throw Error('Perfil sem acesso.');
    const inScope=item=>!actor.unit||item.unit===actor.unit;
    return {...state,users:actor.role===roles[0]?state.users:[actor],rows:state.rows.filter(inScope),units:state.units.filter(u=>!actor.unit||u.id===actor.unit),plans:state.plans.filter(inScope),audit:actor.role===roles[0]?state.audit.filter(inScope):[]};
  }
  root.Domain={roles,rules,number,score,totals,rankings,initial,command,view};
})(globalThis);
