export const roles={
  admin:{label:'Admin',actions:['launch','config','review','compliance','admin','close']},
  qualidade:{label:'Qualidade',actions:['launch','config','compliance','conference']},
  gestores:{label:'Gestores',actions:[]}
};
const starterAccounts=[
  {id:'admin',name:'Admin',role:'admin',unit:''},
  {id:'qualidade',name:'Qualidade',role:'qualidade',unit:''},
  {id:'diretoria',name:'Diretoria da Sede',role:'gestores',unit:''},
  {id:'gestao',name:'Gestão da unidade',role:'gestores',unit:'CREFES'}
];
export function accounts(s){
  const byId=new Map(starterAccounts.map(a=>[a.id,a]));
  for(const a of s.accounts??[]){
    const role=['diretoria','unidade'].includes(a.role)?'gestores':a.role;
    if(Object.hasOwn(roles,role)&&a.id!=='admin')byId.set(a.id,{...a,role});
  }
  return [...byId.values()];
}
export const allowed=(profile,action)=>roles[profile?.role]?.actions.includes(action)??false;
export function unitScope(profile,units){
  return profile.role==='gestores'&&profile.unit?units.filter(([id])=>id===profile.unit):units;
}
