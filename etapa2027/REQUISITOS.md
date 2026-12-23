# Sistema de Indicadores iNOVA 2027

## Etapa 1 · configuração por unidade e lançamento mensal

O painel principal anterior e seu conjunto de arquivos permanecem no endereço original. A página de 2027 anterior está arquivada em `inova2027-anterior.html` e na branch `arquivo/inova2027-antes-da-etapa-1`. O novo fluxo tem armazenamento separado. Os registros locais da versão antiga continuam acessíveis ao abrir o arquivo arquivado no mesmo navegador.

O seletor segue o [cadastro público de unidades da iNOVA](https://inovacapixaba.es.gov.br/unidades) e inclui a Sede Corporativa para configuração. HESA e HMSA se referem à mesma unidade neste cadastro. A composição de indicadores dos exemplos do CREFES e do HABF é fictícia. As demais unidades começam sem avaliação configurada. A presença de uma unidade no seletor não confirma que ela participa da avaliação institucional.

| Requisito | Entrega desta etapa |
|---|---|
| Unidade e competência | Cadastro independente por unidade, competência e indicador |
| Metas mensais | Aplicabilidade e meta por competência, edição de um mês ou intervalo e justificativa obrigatória |
| Produção contratualizada | Componentes próprios por unidade com vigência, medida, meta, realizado, evidência e percentual |
| Lançamento | Grade mensal com gravação explícita em lote e distinção entre zero, sem lançamento e não aplicável |
| Conferência | Resultado e meta usados, pontos simulados, aprovação e devolução com motivo. Mudanças reabrem resultados aprovados afetados |
| Reunião | Composição por eixo, desconto, nota simulada e histórico por indicador |
| Rastreio | Eventos locais por unidade e mês com antes/depois, horário e justificativa de metas ou devoluções |

`catalog.mjs` contém unidades, competências e estrutura da avaliação. `domain.mjs` concentra regras, cálculo e transições. `demo.mjs` cria somente os exemplos fictícios. `app.mjs` e `style.css` tratam a interface. A versão pública usa armazenamento local e não compartilha dados entre pessoas ou navegadores.

## Modelo e pendências

Eixos da referência de 2027: Sustentabilidade Financeira (35), Desempenho Assistencial (25), Gestão Operacional (20), Qualidade e Segurança do Paciente (20). A nota anterior à conformidade tem teto de 100 pontos pela distribuição dos eixos.

- Homologar quais indicadores são aplicáveis a cada unidade, seus pesos e vigências, fórmulas, operadores e fonte de dados. Os pesos individuais e operadores presentes no simulador são exemplos.
- Homologar o catálogo de produção de cada unidade, pesos dos componentes, compensação, metas iguais a zero e tratamento de ausência de base. A simulação usa média simples, truncada em 100% por componente, e fica pendente se uma linha ativa não puder ser calculada.
- Aprovar redistribuição em caso de não aplicabilidade, critérios de arredondamento e regras de fechamento, correção e reabertura. Nesta etapa, indicadores ausentes ficam sem pontos e a nota é parcial, sem redistribuição.
- Aprovar a regra de conformidade aplicável ao Balancete, KPIH e Ouvidoria no Prazo. A simulação considera desconto único de 10 pontos se houver descumprimento com evidência, com piso zero.
- Definir metas e fichas técnicas oficiais por unidade, ranking, faixas de avaliação e revisão operacional antes de usar os resultados para decisões institucionais.
- Para o Portal de Soluções: substituir persistência local por API, banco e auditoria central, integrar identidade institucional com permissões por função/unidade, versionar configurações e evidências, e implementar fechamento protegido da competência.

## Roteiro de validação

1. Alterne entre CREFES e HABF e compare os componentes de produção.
2. No módulo de metas, cadastre um componente em uma unidade, configure a meta para um intervalo e altere somente novembro. Confira outubro e dezembro.
3. Abra Lançamento mensal, informe realizado zero ou deixe em branco e salve. Valide a diferença. Abra Conferência e devolva com motivo.
4. Configure um resultado calculável com evidência, aprove e corrija a meta em uma competência. Confira o retorno a Pendente e o registro da revisão.
