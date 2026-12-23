export const units = [
  ['HABF','Hospital Antônio Bezerra de Faria'],
  ['HEC','Hospital Estadual Central'],
  ['HDDS','Hospital Estadual Dr. Dório Silva'],
  ['HESA','Hospital Estadual Silvio Avidos'],
  ['CREFES','Centro de Reabilitação Física do Espírito Santo'],
  ['AME','Ambulatório Médico de Especialidades'],
  ['CEDLOG','Centro de Distribuição Logística'],
  ['SEDE','Sede Corporativa']
];
export const months=Array.from({length:12},(_,i)=>'2027-'+String(i+1).padStart(2,'0'));
export const axes=[['Sustentabilidade Financeira',35],['Desempenho Assistencial',25],['Gestão Operacional',20],['Qualidade e Segurança do Paciente',20]];
export const indicators=[
  ['operacional','Resultado Operacional',0,'R$',15,'ge'],
  ['orcamento','Orçamento Projetado',0,'%',10,'le'],
  ['faturamento','Faturamento',0,'%',10,'ge'],
  ['producao','Produção Contratualizada',1,'%',15,'ge'],
  ['mortalidade','Taxa de Mortalidade (> 24 h)',1,'%',5,'le'],
  ['drg','DRG',1,'%',5,'le'],
  ['giro','Giro de Estoque',2,'índice',10,'ge'],
  ['cobertura','Cobertura de Estoque',2,'dias',10,'le'],
  ['reinternacao','Taxa de Reinternação',3,'%',7,'le'],
  ['lesao','Taxa de Lesão por Pressão',3,'%',7,'le'],
  ['eventos','Taxa de Eventos Adversos',3,'%',6,'le']
].map(([id,name,axis,measure,weight,direction])=>({id,name,axis,measure,weight,direction}));
export const conformity=['Balancete','KPIH','Respostas da Ouvidoria no Prazo'];
