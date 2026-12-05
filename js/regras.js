/* ============================================================
   REGRAS DE AGRUPAMENTO DOS LOCAIS (Edifício -> Local)
   ------------------------------------------------------------
   Cada chamado da aba DADOS tem um "Edifício". O sistema usa
   estas regras para saber a qual LOCAL (terminal, estações BRT,
   PA's etc.) ele pertence — igual às fórmulas da aba
   "MANUTENÇÂO <MÊS>".

   • As regras são lidas DE CIMA PARA BAIXO: vale a primeira
     que combinar. Por isso PA's e estações BRT vêm primeiro.
   • "comeca": o nome do edifício COMEÇA com o texto.
   • "contem": o nome do edifício CONTÉM o texto.
   • Escreva em MAIÚSCULAS e SEM ACENTO (o sistema remove os
     acentos antes de comparar).
   • Se surgir um local novo, basta acrescentar uma linha.
     Chamados que não combinarem com nenhuma regra aparecem
     como "OUTROS" e o sistema avisa na importação.
   ============================================================ */
window.REGRAS_LOCAIS = [
  { local: "PA'S",          comeca: ["PA."],  contem: ["PA EXTERNO", "PA  EXTERNO"] },
  { local: "EST. BRT LO",   comeca: ["LO."] },
  { local: "EST. BRT NS",   comeca: ["NS."] },
  { local: "LOJA SITPASS",  contem: ["SITPASS"] },
  { local: "SEDE",          contem: ["SEDE"] },
  { local: "GALPÃO",        contem: ["CONTROLADORIA", "GALPAO"] },
  { local: "SET",           comeca: ["SET "], contem: [" SET "] },
  { local: "BANDEIRAS",     contem: ["BANDEIRAS"] },
  { local: "GARAVELO",      contem: ["GARAVELO"] },
  { local: "MARANATA",      contem: ["MARANATA"] },
  { local: "ARAGUAIA",      contem: ["TERMINAL ARAGUAIA"] },
  { local: "V.BRASILIA",    contem: ["BRASILIA"] },
  { local: "P.OESTE",       contem: ["PARQUE OESTE"] },
  { local: "GYN VIVA",      contem: ["GOIANIA VIVA"] },
  { local: "V.CRUZ",        contem: ["TERMINAL VERA CRUZ"] },
  { local: "NEROPOLIS",     contem: ["TERMINAL NEROPOLIS"] },
  { local: "GOIANIRA",      contem: ["GOIANIRA"] },
  { local: "P.PELAGIO",     contem: ["PELAGIO"] },
  { local: "DERGO",         contem: ["TERMINAL DERGO"] },
  { local: "PRAÇA A",       contem: ["TERMINAL PRACA A"] },
  { local: "BIBLIA",        contem: ["BIBLIA"] },
  { local: "N.MUNDO",       contem: ["NOVO MUNDO"] },
  { local: "S.CANEDO",      contem: ["CANEDO"] },
  { local: "TRINDADE",      contem: ["TERMINAL TRINDADE"] },
  { local: "ISIDORIA",      contem: ["ISIDORIA"] },
  { local: "CRUZEIRO",      contem: ["TERMINAL CRUZEIRO"] },
  { local: "V.JARDIM",      contem: ["VEIGA"] },
  { local: "R.BOSQUE",      contem: ["RECANTO"] },
  { local: "P.GARCIA",      contem: ["PAULO GARCIA"] },
  { local: "H.PINHEIRO",    contem: ["PINHEIRO"] },
];

/* Nomes alternativos usados nas abas de resumo -> nome padrão */
window.APELIDOS_LOCAIS = {
  "VILA BRASILIA": "V.BRASILIA", "V. BRASILIA": "V.BRASILIA",
  "PARQUE OESTE": "P.OESTE", "P. OESTE": "P.OESTE",
  "GOIANIA VIVA": "GYN VIVA",
  "V. CRUZ": "V.CRUZ", "VERA CRUZ": "V.CRUZ",
  "P. PELAGIO": "P.PELAGIO", "PADRE PELAGIO": "P.PELAGIO",
  "PRACA A": "PRAÇA A", "PRAÇA BIBLIA": "BIBLIA", "PRACA BIBLIA": "BIBLIA",
  "N. MUNDO": "N.MUNDO", "NOVO MUNDO": "N.MUNDO",
  "S. CANEDO": "S.CANEDO", "SENADOR CANEDO": "S.CANEDO",
  "V. JARDIM": "V.JARDIM", "VEIGA JARDIM": "V.JARDIM",
  "R. BOSQUE": "R.BOSQUE", "RECANTO DO BOSQUE": "R.BOSQUE",
  "P. GARCIA": "P.GARCIA", "PAULO GARCIA": "P.GARCIA",
  "H. PINHEIRO": "H.PINHEIRO", "HAILE PINHEIRO": "H.PINHEIRO",
  "PAS": "PA'S", "PA S": "PA'S",
  "ESTACOES BRT L-O": "EST. BRT LO", "ESTACOES BRT LO": "EST. BRT LO", "EST BRT LO": "EST. BRT LO", "EST. BRT L-O": "EST. BRT LO", "EST. BRT LT": "EST. BRT LO", "EST BRT LT": "EST. BRT LO",
  "ESTACOES BRT N-S": "EST. BRT NS", "ESTACOES BRT NS": "EST. BRT NS", "EST BRT NS": "EST. BRT NS", "EST. BRT N-S": "EST. BRT NS",
  "SEDE REDEMOB": "SEDE",
  "GALPAO": "GALPÃO",
  "ISIDÓRIA": "ISIDORIA",
};

/* Tipos de serviço (2º trecho do campo "Tipo") na ordem do relatório */
window.TIPOS_SERVICO = ["Atendimento", "Eletrodoméstico", "Elétrica", "Equipamento", "Hidráulica", "Manutenção Civil", "Vandalismo"];

/* ============================================================
   CHAMADOS QUE NÃO ENTRAM NO RELATÓRIO (são eliminados antes
   de qualquer conta). Escreva sem acento; maiúsculas tanto faz.
   Basta um pedaço do texto.
   ============================================================ */
window.FILTROS_EXCLUSAO = {
  // Área: só ficam os chamados destas áreas (coluna "Área"; se a planilha não
  // tiver essa coluna, vale o início do campo "Tipo"). Só no relatório mensal.
  areaPermitida: ["INFRAESTRUTURA DE TRANSPORTES"],
  // 0) coluna "Estado" — eliminados de TODOS os relatórios (mensal e semanal):
  estado: ["AGUARDAR APROVACAO", "AGUARDANDO APROVACAO"],
  // 1) coluna "Tipo" contendo:
  tipo: [
    "DO - GESTAO AMBIENTAL - MEDICAO DE RESIDUOS (LIXO)",
    "METERING",
    "RELACIONAMENTO E INOVACAO",
  ],
  // 2) coluna "Fechado por" — elimina TODOS os chamados destas pessoas/equipes:
  fechadoPor: [
    "DESENVOLVIMENTO ORGANIZACIONAL",
    "EDIVALDO MARCIANO DOS SANTOS",
    "WERLES JOSE BEIRIGO",
    "MARCELO BRUNO MENDES DE MELO",
    "RELACIONAMENTO E INOVACAO",
  ],
  // 3) chamados com Estado "Fechado", fechados por estas pessoas, SÓ são
  //    eliminados quando a "Descrição do estado" tiver algum dos termos abaixo:
  descricao: {
    fechadoPor: ["DHERCI GOMES DOS SANTOS", "EGUIMARCIO ALVES DE CARVALHO"],
    termos: [
      // chamado repetido / já existente (qualquer variação: "já existe chamado…", "já existem…", "já havia chamado…")
      "DUPLICADO", "DUPLICOU", "JA EXISTE", "JA HAVIA CHAMADO", "CHAMADO JA EXISTENTE", "CHAMADO GENERICO",
      // abrir em outro chamado ("abrir separadamente", "abrir por local separadamente")
      "SEPARADAMENTE", "SITPASS", "EQUIPE DE LIMPEZA", "FACILITIES", "TECNOLOGIA LABTEC",
      "TECNOLOGIA", "LABTEC", "ACIONAR SUPERVISOR DA AREA", "DIRECIONAR A EQUIPE CORRETA",
      "PRECISA DESCREVER O MOTIVO", "QUAL LOCAL",
    ],
  },
};

/* Situação dos chamados (coluna "Estado"):
   ATENDIDO = Fechado · PENDENTE = Em resolução · ABERTO = Atendido + Pendente
   (Pausado fica fora do ABERTO; "A aguardar aprovação" é eliminado — ver FILTROS_EXCLUSAO) */
window.ESTADOS = { atendido: ["FECHADO"], pendente: ["EM RESOLUCAO"] };

/* ============================================================
   EQUIPES (produtividade separada por equipe)
   Quem não estiver em nenhuma lista aparece em "Outros".
   ============================================================ */
window.EQUIPES = {
  "Manutencionistas": [
    "Cassio Cortez de Souza", "Davson Rocha Silva", "Gonçalo José do Amarante Neto", "Jailton dos Santos Lima",
    "Jairo Pereira da Silva", "Joaquim Cordeiro de Jesus", "Liosmar Ferreira de Souza", "Lucas Adyell da Silva Souza",
    "Luiz Fernando Souza Santos", "Marcelo da Silva Lima", "Marcos Campos Ferreira", "Matheus Serpa de Borba",
    "Michael Loterio da Silva", "Miguel da Silva Araujo", "Mikael Souza Barbosa", "Romilton Rodrigues Fernandes",
    "Silvio Jose dos Santos", "Valdemir dos Santos Oliveira", "Welbes Pimentel de Morais", "Wender Marques da Silva",
    "Zaqueu Galvão Farias",
  ],
  "Pintores": ["Luciano Gomes da Silva", "Pedro Augusto da Silva Oliveira", "Valdivino Alves"],
  "Jardineiros": [
    "Cristiano Pereira dos Santos", "Douglas Vieira da Silva", "Franciene Sousa Rezende", "Geovane da Silva Farias",
    "Geraldo Rodrigues de Moraes", "Josafá Moreno Prado", "José Augusto Araujo da Luz", "Josenias Batista Barbosa",
    "Josivaldo dos Santos Targino", "Junior Jacinto Nascimento", "Pericles Pereira de Almeida", "Roselito Lemez da Cruz",
    "Samuel Vieira da Silva",
  ],
};

/* "Descrição do estado" com quem executou: quando um chamado FECHADO tiver
   "Realizado ...", "Feito ...", "Concluído ...", "Executado ..." seguido do nome de
   alguém das EQUIPES (ex.: "Realizado Welbes", "Realizada pintor Luciano"),
   o chamado conta na produtividade dessa pessoa. */
window.PALAVRAS_EXECUCAO = ["REALIZAD", "FEIT", "CONCLUID", "EXECUTAD"];

/* ============================================================
   CHAMADOS POR ESTAÇÃO BRT — estações e terminais de cada eixo.
   • A ordem da lista é a ordem dos quadros na tela e nos relatórios.
   • "busca": pedaços do nome do Edifício que identificam o local
     (sem acento; maiúsculas tanto faz; números sem zero à esquerda:
     "RUA 08" casa com "RUA 8"). Basta um deles aparecer como
     palavra inteira. Os mesmos nomes servem para ler as planilhas
     antigas (Estação Rua 8, Terminal Praça A…).
   • Conta só chamados com estado "Fechado" (já depois das
     eliminações e com as inclusões feitas na aba Ajustes).
   ============================================================ */
window.ESTACOES_BRT = {
  // { grupo: "..." } abre um grupo sem terminal (ex.: estações que não estão em nenhum grupo).
  // terminal: true abre o grupo do terminal; as estações abaixo dele ficam no mesmo grupo.
  LO: {
    nome: "BRT Leste - Oeste",
    locais: [

      { nome: "Terminal Padre Pelágio", busca: ["PADRE PELAGIO"], terminal: true },
      { nome: "Estação Iquego", busca: ["IQUEGO"] },
      { nome: "Estação Capuava", busca: ["CAPUAVA"] },
      { nome: "Estação Anicuns", busca: ["ANICUNS"] },

      { nome: "Terminal Dergo", busca: ["DERGO"], terminal: true },
      { nome: "Estação Cascavel", busca: ["CASCAVEL"] },
      { nome: "Estação José Hermano", busca: ["JOSE HERMANO"] },
      { nome: "Estação Campinas", busca: ["ESTACAO CAMPINAS"] },

      { nome: "Terminal Praça A", busca: ["TERMINAL PRACA A"], terminal: true },
      { nome: "Estação Hemocentro", busca: ["HEMOCENTRO"] },
      { nome: "Estação Lago das Rosas", busca: ["LAGO DAS ROSAS"] },
      { nome: "Estação HGG", busca: ["HGG"] },
      { nome: "Estação Jóquei", busca: ["JOQUEI"] },

      { nome: "Terminal Praça Bíblia", busca: ["PRACA BIBLIA", "TERMINAL BIBLIA"], terminal: true },
      { nome: "Estação Rua 8", busca: ["ESTACAO RUA 8"] },
      { nome: "Estação Rua 7", busca: ["ESTACAO RUA 7"] },
      { nome: "Estação Rua 20", busca: ["ESTACAO RUA 20"] },
      { nome: "Estação Botafogo", busca: ["BOTAFOGO"] },
      { nome: "Estação Universitário", busca: ["UNIVERSITARIO"] },

      { nome: "Terminal Novo Mundo", busca: ["NOVO MUNDO"], terminal: true },
      { nome: "Estação Bandeirante", busca: ["BANDEIRANTE"] },
      { nome: "Estação Vila Morais", busca: ["VILA MORAIS", "VILA MORAES"] },
      { nome: "Estação Palmito", busca: ["PALMITO"] },
      { nome: "Estação Anhanguera", busca: ["ESTACAO ANHANGUERA"] },

      { nome: "Terminal Senador Canedo", busca: ["SENADOR CANEDO"], terminal: true },
      { grupo: "Outras estações" },
      { nome: "Estação Mercado Central", busca: ["MERCADO CENTRAL"] },
    ],
  },
  NS: {
    nome: "BRT Norte - Sul",
    locais: [

      { nome: "Terminal Isidória", busca: ["ISIDORIA"], terminal: true },
      { nome: "Estação Hugo", busca: ["ESTACAO HUGO"] },
      { nome: "Estação Tamboril", busca: ["TAMBORIL"] },
      { nome: "Estação Sucupira", busca: ["SUCUPIRA"] },
      { nome: "Estação Pequi", busca: ["PEQUI"] },
      { nome: "Estação Cruzeiro / Rua 87", busca: ["RUA 87"] },
      { nome: "Estação Cruzeiro / Rua 86", busca: ["RUA 86"] },
      { nome: "Estação Rua 84", busca: ["RUA 84"] },

      { nome: "Terminal Paulo Garcia", busca: ["PAULO GARCIA"], terminal: true },
      { nome: "Estação Cívica Rua 83", busca: ["RUA 83"] },
      { nome: "Estação Cívica Rua 85", busca: ["RUA 85"] },
      { nome: "Estação Cívica Av. Araguaia", busca: ["CIVICA AV ARAGUAIA", "CIVICA AVENIDA ARAGUAIA"] },
      { nome: "Estação Cívica Av. Tocantins", busca: ["TOCANTINS"] },
      { nome: "Estação Pitanga", busca: ["PITANGA"] },
      { nome: "Estação Murici", busca: ["MURICI"] },
      { nome: "Estação Mangaba", busca: ["MANGABA"] },

      { nome: "Terminal Hailé Pinheiro", busca: ["HAILE PINHEIRO"], terminal: true },
      { nome: "Estação Jenipapo", busca: ["JENIPAPO"] },
      { nome: "Estação Jatobá", busca: ["JATOBA"] },
      { nome: "Estação Jacarandá", busca: ["JACARANDA"] },
      { nome: "Estação Praça do Violeiro", busca: ["VIOLEIRO"] },
      { nome: "Estação Ipê", busca: ["ESTACAO IPE"] },
      { nome: "Estação Ingá", busca: ["ESTACAO INGA"] },
      { nome: "Estação Gabiroba", busca: ["GABIROBA"] },

      { nome: "Terminal Recanto do Bosque", busca: ["RECANTO DO BOSQUE"], terminal: true },
      { nome: "Estação Cajá", busca: ["ESTACAO CAJA"] },
      { nome: "Estação Buriti", busca: ["BURITI"] },
      { nome: "Estação Baru", busca: ["ESTACAO BARU"] },
      { nome: "Estação Babaçu", busca: ["BABACU"] },
      { nome: "Estação Aroeira", busca: ["AROEIRA"] },
      { nome: "Estação Angico", busca: ["ANGICO"] },
      { nome: "Estação Angelin", busca: ["ANGELIN", "ANGELIM"] },
    ],
  },
};

/* ============================================================
   TIPOS DE SERVIÇO ANTIGOS (planilhas de janeiro e fevereiro)
   • Nos meses com a classificação antiga, a tela e os relatórios
     mostram estes tipos, com estes nomes e nesta ordem — igual
     ao PDF/planilha enviado.
   • "soma": no GERAL do ano, o tipo antigo é somado no tipo atual
     indicado. Sem "soma", ele aparece no Geral com o nome antigo.
   ============================================================ */
window.TIPOS_ANTIGOS = [
  { nome: "Civil", soma: "Manutenção Civil" },
  { nome: "Hidraulica", soma: "Hidráulica" },
  { nome: "Metalurgica" },
  { nome: "Utensilio" },
  { nome: "Vidraçaria" },
  { nome: "Mobiliario" },
  { nome: "Epi / Epc - Infra" },
  { nome: "Eletrodomesticos", soma: "Eletrodoméstico" },
  { nome: "Equipamentos", soma: "Equipamento" },
  { nome: "Eletronicos" },
  { nome: "Limpeza" },
  { nome: "Jardinagem" },
  { nome: "Logística" },
  { nome: "Marcenaria" },
  { nome: "Pintura" },
  { nome: "Sinalização" },
  { nome: "Vandalismo", soma: "Vandalismo" },
  { nome: "Eletrica", soma: "Elétrica" },
];

// Consolidados do modelo antigo (como no PDF): o principal, com a linha "Outros",
// e o CONSOLIDADO "Outros" com o detalhe desses tipos. O total final soma os dois.
window.CONSOLIDADO_ANTIGO = {
  principal: ["Civil", "Hidraulica", "Eletrica", "Metalurgica", "Marcenaria", "Pintura", "Logística", "Jardinagem", "Vandalismo"],
  outros: ["Utensilio", "Vidraçaria", "Mobiliario", "Epi / Epc - Infra", "Eletrodomesticos", "Equipamentos", "Eletronicos", "Limpeza", "Sinalização"],
};
