import {getUnits} from './domain.mjs?v=2027-r5c';

export const roles={
  admin:{label:'Admin',actions:['launch','config','review','compliance','admin','close']},
  qualidade:{label:'Qualidade',actions:['launch','config','compliance','conference']},
  gestores:{label:'Gestores',actions:[]}
};
const starterAccounts=[
  {id:'admin',name:'Admin',role:'admin',unit:''},
  {id:'qualidade',name:'Qualidade',role:'qualidade',unit:''},
  {id:'diretoria',name:'Diretoria da Sede',role:'gestores',unit:''}
];
export function accounts(s){
  const unitAccounts=getUnits(s).map(([unit])=>({
    id: unit==='CREFES'?'gestao':'gestao-'+unit,
    name: 'Gestão '+unit,
    role: 'gestores',
    unit,
    fixed: true
  }));
  const byId=new Map([...starterAccounts,...unitAccounts].map(a=>[a.id,a]));
  for(const a of s.accounts??[]){
    const role=['diretoria','unidade'].includes(a.role)?'gestores':a.role;
    if(Object.hasOwn(roles,role)&&a.id!=='admin'&&!byId.get(a.id)?.fixed)byId.set(a.id,{...a,role});
  }
  return [...byId.values()];
}
export const allowed=(profile,action)=>roles[profile?.role]?.actions.includes(action)??false;
export function unitScope(profile,units){
  return profile.role==='gestores'&&profile.unit?units.filter(([id])=>id===profile.unit):units;
}
