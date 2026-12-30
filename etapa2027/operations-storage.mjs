import {operationsRpc} from './dictionary-storage.mjs?v=2';

const monthlyMaps=['targets','applicability','componentVersions','entries','compliance','closures'];

export function unitPayload(state,unit){
  const payload=Object.fromEntries(monthlyMaps.map(map=>[
    map,Object.fromEntries(Object.entries(state[map]??{}).filter(([key])=>key.startsWith(unit+'|')))
  ]));
  payload.entries=Object.fromEntries(Object.entries(payload.entries).map(([id,{value}])=>[id,{value}]));
  payload.compliance=Object.fromEntries(Object.entries(payload.compliance).map(([id,{status}])=>[id,{status}]));
  payload.components=state.components[unit]??[];
  return payload;
}

export function operationalState(reference,{units,audit}){
  // Start with the configured indicators and targets. Shared mode starts with empty results.
  const state={...reference,entries:{},compliance:{},closures:{},audit};
  for(const {unit_id,payload} of units){
    for(const map of monthlyMaps){
      state[map]={
        ...Object.fromEntries(Object.entries(state[map]??{}).filter(([key])=>!key.startsWith(unit_id+'|'))),
        ...payload[map]
      };
    }
    state.components[unit_id]=payload.components;
  }
  return state;
}

export const loadOperations=token=>operationsRpc('inova_load_operations',{},token);
export const saveOperations=(token,unit,revision,payload,reason)=>operationsRpc('inova_save_operations',{
  p_unit:unit,p_revision:revision,p_payload:payload,p_reason:reason
},token);
