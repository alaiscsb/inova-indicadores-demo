const roles={
  admin:{label:'Administração',actions:['launch','config','review','compliance','admin']},
  qualidade:{label:'Qualidade da Sede',actions:['launch','config','compliance']},
  diretoria:{label:'Diretoria da Sede',actions:[]},
  unidade:{label:'Gestão da unidade',actions:[]}
};
export {roles};
export const defaultAccounts=[
  {id:'admin',name:'Alais',role:'admin',unit:''},
  {id:'qualidade',name:'Fabrícia',role:'qualidade',unit:''},
  {id:'diretoria',name:'Diretoria da Sede',role:'diretoria',unit:''},
  {id:'gestao',name:'Gestão da unidade',role:'unidade',unit:'CREFES'}
];
export const accounts=s=>[...defaultAccounts,...(s.accounts??[])];
export const allowed=(profile,action)=>roles[profile.role]?.actions.includes(action)??false;
export function unitScope(profile,units){
  return profile.role==='unidade'?units.filter(([id])=>id===profile.unit):units;
}
