# Sistema de Indicadores iNOVA 2027

## Revisão vigente R3 DIR

Fonte: aba INDICADORES de Painel de avaliação dos indicadores de 2027 R3 DIR.xlsx. As seções seguintes preservam o histórico do projeto.

- Financeiro (35): Resultado Operacional Recorrente (20), Precisão da projeção orçamentária (5) e Produção faturada (10).
- Assistencial (25): Cumprimento da produção contratualizada (10), Mortalidade institucional a partir de 24 h (8) e DRG (7). No CREFES, produção vale 25 e mortalidade e DRG ficam fora da avaliação.
- Operacional (20): Giro (4), itens críticos de medicamentos (8) e itens críticos de material hospitalar (8).
- Qualidade e Segurança (20): demais metas contratualizadas pontuadas (12) e metas de qualidade contratualizadas não pontuadas (8).
- Produção: a nota do indicador é integral somente se todos os componentes ativos cumprirem suas metas. O percentual exibido representa a proporção de componentes que cumpriram a meta. Cada componente cumprido responde pela mesma parcela desse percentual. Se um componente não puder ser avaliado, o resultado fica pendente.
- Conformidade: desconto de 5 pontos por descumprimento, até 15. Reabertura para ajuste conta como descumprimento para Balancete e KPIH. Indisponibilidade de sistema e diretriz corporativa são situações sem desconto. A conferência final exige evidência.
- Classificação: 90 ou mais Excelente, de 80 a menos de 90 Bom, de 70 a menos de 80 Satisfatório, de 60 a menos de 70 Insatisfatório e abaixo de 60 Crítico. Os limites comuns foram atribuídos à faixa superior.
- Validação necessária: a R3 não define a pontuação do resultado operacional entre −3% e menos de −2%, inclusive −3%. O painel mantém a avaliação pendente nessa faixa. A fórmula de medicamentos menciona ×10. O sistema aceita o percentual validado pela área, sem aplicar o multiplicador automaticamente. A fórmula de Produção faturada e as demais fontes constam nas fichas. Os resultados são lançados a partir dos percentuais validados, sem integração automática.
- Dados locais: a R3 usa nova base com dados demonstrativos compatíveis. Cadastros de acesso e unidades podem ser recuperados da versão anterior. Metas, configurações e lançamentos antigos permanecem acessíveis na versão anterior, no mesmo navegador.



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

## Etapa 2 · grade, perfis e acompanhamento

A grade reúne indicadores e componentes válidos no mês da unidade. Copiar a competência anterior prepara um rascunho no formulário. Ao salvar, apenas a competência atual é gravada, com justificativa, histórico e reabertura quando houver aprovação afetada. Registros históricos das unidades removidas do seletor permanecem no armazenamento local.

O escopo de avaliação começa com os quatro hospitais e o CREFES. AME, CEDlog e Sede saíram da seleção inicial. A Sede permanece representada nos perfis de Qualidade e Diretoria. O administrador pode cadastrar outras unidades avaliadas ou indicadores e configurar sua aplicabilidade.

| Perfil de validação | Permissões propostas |
|---|---|
| Alais · Administração | Configuração, lançamento, aprovação, devolução, usuários, unidades e indicadores |
| Fabrícia · Qualidade da Sede | Lançamento e correção, metas com justificativa, conformidade e organização da reunião. Aprovação final reservada à administração nesta etapa |
| Diretoria da Sede | Leitura das avaliações de todas as unidades |
| Gestão da unidade | A mesma navegação de leitura, limitada à unidade vinculada |

A troca de perfil é uma simulação. O GitHub Pages não autentica pessoas nem bloqueia acesso ao código. Cadastro, escopo e histórico são locais ao navegador. O dashboard exibe realizado e meta ao longo do ano. O ranking simulado posiciona apenas avaliações com indicadores aprovados, soma de pesos por eixo consistente e conformidade preenchida com evidência. Notas parciais ficam sem posição.

### Melhorias para a implantação

- Separar lançamento, revisão de metas e aprovação final por permissões, com delegação temporária e revisão de acessos.
- Criar fila de pendências por unidade e competência, com alertas para metas em branco e prazo de fechamento.
- Guardar versões oficialmente fechadas e permitir reabertura com justificativa e autorização.
- Validar ranking, exceções e comparabilidade entre unidades antes de uso institucional.

## Apresentação institucional

O ranking integra a apresentação e abre na matriz anual com as unidades permitidas pelo perfil e as 12 competências. Cada competência tem sua própria classificação. O recorte mensal detalha nota, desconto e situação. O filtro da unidade e a competência do lançamento não alteram essa visão. Notas parciais ficam visíveis sem posição. Nenhuma média anual é usada para classificar as unidades nesta etapa.

## Etapa 4 · apresentação e permissões

Janeiro a março têm uma carga fictícia completa para as cinco unidades. A atualização só substitui competências iniciais sem alterações locais, comparadas à versão anterior, e não altera as demais competências. Janeiro e fevereiro estão fechados no cenário inicial. Março está aberto para validar alterações. Notas, conformidade, posições e dados de produção publicados são exclusivamente de teste.

A tela de entrada seleciona um cadastro de teste e guarda a sessão no navegador. Os três perfis são **Admin**, **Qualidade** e **Gestores**. Admin atribui perfil e escopo pela tela de permissões. Gestores com unidade vinculada veem essa unidade; sem vínculo, veem a rede. A demonstração de login e os controles de interface não substituem autenticação ou autorização em servidor e não devem receber senhas institucionais.

Qualidade revisa metas somente em competências abertas, registra lançamentos e conformidade e pode encaminhar para conferência. O Admin fecha quando a avaliação está completa e reabre com justificativa. A produção pode ser revista a partir de uma competência, com nome, medida e fim de vigência; períodos fechados ficam protegidos. Resultados, histórico e ranking compartilham o cabeçalho da apresentação e o modo de projeção. O painel de pendências acompanha metas, lançamentos, conferência e conformidade.

## Histórico e projeção

A base de teste cobre janeiro a outubro de 2027. A atualização acrescenta meses sem substituir competências com dados ou configurações editadas. A linha de produção contratualizada expande os componentes vigentes e suas metas. O histórico diferencia cumprimento e ausência de base, destaca a competência selecionada e mostra a nota final no rodapé. O ranking apresenta primeiro a posição e a nota da competência selecionada, com notas inferiores a 70 em vermelho.

## Ranking anual e comparativo

A classificação geral de 2027 usa provisoriamente a média simples das notas finais de competências completas. Cada unidade informa quantas competências entraram na média. Avaliações parciais e meses sem nota ficam fora do cálculo. As posições mensais continuam no histórico abaixo da classificação geral, independentemente da competência selecionada nas demais telas. Notas menores que 70 aparecem em vermelho e, a partir de 70, em verde. A média e o critério de elegibilidade permanecem sujeitos à homologação.

Resultados da unidade compara a competência selecionada com a anterior, agrupada por eixo, e mostra a evolução do realizado e da meta até a competência em análise.
