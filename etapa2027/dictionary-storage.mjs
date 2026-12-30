// Set only the project URL and its publishable key when the test database is ready.
const projectUrl = 'https://hhxvvfvsejmaliibheue.supabase.co';
const publishableKey = 'sb_publishable_Rz6j3xt11WC91RQYPUnD8g_tD4Lo13o';
export const sharedDictionaryEnabled = Boolean(projectUrl && publishableKey);

async function request(path, options={}, accessToken){
  const result=await fetch(new URL(path,projectUrl),{
    ...options,
    cache:'no-store',
    headers:{
      apikey:publishableKey,
      ...(accessToken?{Authorization:'Bearer '+accessToken}:{}),
      ...options.headers
    }
  });
  return result;
}

export async function loadDictionary(){
  const result=await request('/rest/v1/inova_dictionary?select=indicator_id,source,formula,criteria');
  if(!result.ok)throw Error('Não foi possível carregar as fichas compartilhadas.');
  return Object.fromEntries((await result.json()).map(({indicator_id,...fields})=>[indicator_id,fields]));
}

export async function saveDictionaryEntry(id,fields,email,password){
  const login=await request('/auth/v1/token?grant_type=password',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})
  });
  if(!login.ok)throw Error('Não foi possível confirmar seu acesso de Admin. Confira o e-mail e a senha.');
  const {access_token}=await login.json();
  if(!access_token)throw Error('Não foi possível confirmar seu acesso de Admin.');
  const result=await request('/rest/v1/inova_dictionary?on_conflict=indicator_id',{
    method:'POST',
    headers:{'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},
    body:JSON.stringify({indicator_id:id,...fields})
  },access_token);
  if(result.status===401||result.status===403)throw Error('Esta conta não tem permissão para editar fichas.');
  if(!result.ok)throw Error('Não foi possível salvar a ficha na base compartilhada. Tente novamente.');
}
