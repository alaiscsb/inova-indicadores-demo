export const units = [
  ['HABF','Hospital Antônio Bezerra de Faria'],
  ['HEC','Hospital Estadual Central'],
  ['HDDS','Hospital Estadual Dr. Dório Silva'],
  ['HESA','Hospital Estadual Silvio Avidos'],
  ['CREFES','Centro de Reabilitação Física do Espírito Santo']
];
export const months=Array.from({length:12},(_,i)=>'2027-'+String(i+1).padStart(2,'0'));
export const axes=[['Sustentabilidade Financeira',35],['Desempenho Assistencial',25],['Gestão Operacional',20],['Qualidade e Segurança do Paciente',20]];
export const indicators=[
  ['operacional','Resultado Operacional Recorrente',0,'%',20,'ge',0,'Sistema financeiro. A DIRGF definirá as receitas e despesas extraordinárias. A faixa de −3% a menos de −2% aguarda definição.'],
  ['orcamento','Precisão da projeção orçamentária',0,'situação',5,'eq',1,'Sistema financeiro. Verificar se o resultado está dentro do orçamento aprovado.'],
  ['faturamento','Produção faturada',0,'%',10,'eq',100,'Fórmula informada na R3: produção realizada ÷ produção faturada × 100.'],
  ['producao','Cumprimento da produção contratualizada',1,'%',10,'eq',100,'Painel / Effettivo. Todos os componentes aplicáveis precisam cumprir a meta.'],
  ['mortalidade','Taxa de mortalidade institucional (≥ 24h)',1,'%',8,'le',4,'DRG. Não se aplica ao CREFES.'],
  ['drg','DRG',1,'%',7,'le',100,'DRG. Não se aplica ao CREFES.'],
  ['giro','Giro de Estoque',2,'índice',4,'ge',0.5,'SISCORE.'],
  ['medicamentos-criticos','Percentual de itens em nível crítico (15 dias) - Medicamentos',2,'%',8,'le',20,'SISCORE. A fórmula da R3 informa multiplicador ×10, pendente de confirmação. Lançar o percentual validado pela área responsável.'],
  ['materiais-criticos','Percentual de itens em nível crítico (15 dias) - Material Hospitalar',2,'%',8,'le',10,'SISCORE. Itens padronizados com cobertura crítica ÷ total de itens padronizados ativos × 100.'],
  ['metas-contratualizadas','Cumprimento das demais metas contratualizadas pontuadas',3,'%',12,'eq',100,'Effettivo.'],
  ['metas-qualidade','Cumprimento das metas de qualidade contratualizadas não pontuadas',3,'%',8,'eq',100,'Effettivo.']
].map(([id,name,axis,measure,weight,direction,defaultGoal,notes])=>({id,name,axis,measure,weight,direction,defaultGoal,notes}));

export const conformity=['Balancete fechado no prazo','KPIH fechado no prazo','Respostas da ouvidoria no prazo'];
export const complianceExceptions=['Indisponibilidade de sistema','Diretriz corporativa'];
export const reopenedForAdjustment='Reaberto para ajuste';
export function complianceOptions(id){
  return ['Pendente','Cumpriu','Não cumpriu','Não aplicável',...complianceExceptions,
    ...(conformity.slice(0,2).includes(id)?[reopenedForAdjustment]:[])];
}
