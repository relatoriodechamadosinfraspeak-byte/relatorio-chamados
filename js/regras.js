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
