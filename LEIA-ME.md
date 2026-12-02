# Relatório de Chamados — sistema on-line gratuito

Você envia a planilha **Relatorio_Chamados_-_AAAA.xlsx** e o sistema monta sozinho os painéis do mês: chamados, SLA, tipos de serviço, produtividade e evolução.

**Onde fica cada parte (tudo gratuito):**

| Parte | Serviço | Plano gratuito |
|---|---|---|
| Site (as telas) | **GitHub Pages** ou **Netlify** | ilimitado para sites assim |
| Banco de dados + login | **Supabase** | 500 MB de banco + 1 GB de arquivos |
| Planilhas originais enviadas | Supabase Storage | dentro do 1 GB |

Cada mês ocupa menos de 1 MB no banco, ou seja, o espaço dá para muitos anos.

---

## Formas de enviar (aba ⬆ Importar Planilha)

**📘 Planilha cheia**: um arquivo só, que pode ser:
- a **planilha original** exportada do sistema de chamados ("Chamados criados no intervalo selecionado"). O sistema usa as colunas Tipo, Edifício, Estado, Resolução, SLA e Fechado por. O mês é sugerido pela "Data de reporte" e pode ser corrigido;
- ou o **Relatório de Chamados completo**, com todas as abas.

**🧩 Planilha a planilha**: escolha o mês e envie os arquivos separados, na quantidade que quiser:

| Espaço | Colunas usadas |
|---|---|
| DADOS | Tipo · Edifício · Estado · Resolução |
| DADOS SLA NOT | SLA Cumprido · Tipo · Edifício · Estado · Resolução |
| DADOS - TIPO DE SERVIÇO | Tipo · Edifício · Estado · Resolução |
| PROD. MANUTENÇÃO | Fechado por (conta 1 chamado por nome) ou a aba de produtividade já pronta |

O que já estiver gravado no mês é aproveitado. Por exemplo: se você enviar só a DADOS, o SLA que já estava gravado é mantido.

**Produtividade:** os nomes da lista `EXCLUIR_PRODUTIVIDADE` (em `js/config.js`) não entram na contagem. Hoje são Dherci, Eguimarcio, Marcelo Bruno, José Amaury e Werles.

**Regras de contagem:**
- **ATENDIDO** = Estado "Fechado" · **PENDENTE** = "Em resolução" · **ABERTO** = Atendido + Pendente. Pausado fica fora do ABERTO (o painel mostra quantos são). **"A aguardar aprovação" é eliminado de todos os relatórios**, inclusive o semanal.
- **SLA:** SLA OK = "SLA Cumprido" · SLA NOT = "Não cumprido" · FECHADO = OK + NOT · %(ATENDIDA) = SLA OK ÷ FECHADO.
- **Tipos de serviço:** segundo trecho do campo Tipo (Atendimento, Elétrica…). O "Totem de Autoatendimento" não conta como Atendimento.

**Chamados eliminados** (lista em `js/regras.js` → `FILTROS_EXCLUSAO`), antes de qualquer conta:
- Estado "A aguardar aprovação" (vale também para o Relatório Semanal);
- Área diferente de "INFRAESTRUTURA DE TRANSPORTES" (coluna Área; sem ela, o início do Tipo);
- Tipo "DO - GESTÃO AMBIENTAL - MEDIÇÃO DE RESÍDUOS (LIXO)", "METERING" e "RELACIONAMENTO E INOVAÇÃO";
- Fechado por: Relacionamento e Inovação, Desenvolvimento Organizacional, Edivaldo Marciano dos Santos, Werles José Beirigo e Marcelo Bruno Mendes de Melo (todos os chamados deles);
- Fechados por Dherci ou Eguimarcio cuja "Descrição do estado" tenha: duplicado, já existe (qualquer variação), já havia chamado, chamado genérico, separadamente, SITPASS, equipe de limpeza, facilities, tecnologia, LABTEC, acionar supervisor, direcionar a equipe correta, precisa descrever o motivo, qual local.

A prévia mostra quantos foram eliminados e por qual motivo, com a opção de baixar a lista. Os filtros que dependem de "Fechado por" e de "Descrição do estado" só funcionam com a planilha original (Chamados Geral), porque as abas DADOS não têm essas colunas.

## ➕ Incluir chamado eliminado (somente ADM, aba 🛠 Ajustes)

- Digite o **número do chamado** (ex.: 21027612) e clique em **➕ Incluir** (ou aperte Enter). O sistema procura o chamado entre os eliminados do mês e já o inclui.
- Em **Incluir em**, escolha onde ele entra: **Todos**, ou só **Chamados por Local**, **SLA**, **Tipos de Serviço** e/ou **Produtividade**.
- A lista **"Ver os chamados eliminados deste mês"** mostra todos os eliminados, com o motivo, e tem um botão **Incluir** em cada linha.
- **Retirar** desfaz a inclusão. Se você reenviar a planilha, as inclusões são **reaplicadas automaticamente**.
- **Primeira vez:** rode o `sql/inclusoes.sql` no Supabase, depois do `ajustes.sql`.

## 🛠 Ajustes de SLA (somente ADM)

- Esta aba lista os chamados "Sem SLA" do mês. Para reclassificar, marque os chamados, escolha **SLA Cumprido** ou **Não cumprido** e escreva o motivo (obrigatório).
- O ADM vê o **% SLA real (Infraspeak)** e o **% SLA no relatório**, além do histórico de ajustes (quem, quando, motivo), com a opção de **Desfazer** e de baixar em CSV.
- Quem não é ADM vê só o resultado final: os motivos e o histórico não aparecem.
- Se você reenviar a planilha do mês, os ajustes são **reaplicados automaticamente**.
- **Primeira vez:** rode o `sql/ajustes.sql` no Supabase. Os ADMs ficam na tabela `rel_adms` e na lista `ADMS` do `js/config.js`.
- As abas **Importar Planilha** e **Ajustes de SLA** só aparecem para o ADM.

## 📅 Relatório Semanal

Fica na aba **📅 Relatório Semanal**. Clique em **⬆ Enviar planilha da semana** e escolha a planilha exportada, com as colunas Data de reporte, Tipo, Edifício, Estado e Fechado por.

- O **período** é lido da "Data de reporte" e pode ser ajustado antes de gravar.
- O quadro mostra: Total, ✅ Fechados, 🔄 Em curso, ⏸ Pausados e 📊 % de Chamados Atendidos (fechados ÷ total).
- Botão **📋 Copiar resumo**: copia o texto pronto para colar no WhatsApp ou no e-mail.
- Cada semana fica guardada no histórico, com a comparação com a semana anterior.
- **Primeira vez:** rode o arquivo `sql/semanal.sql` no Supabase (SQL Editor → New query → Run).

## O que o sistema lê da planilha

| Aba | O que vira no sistema |
|---|---|
| **MANUTENÇÂO &lt;MÊS&gt;** (JANEIRO, FEVEREIRO, …) | Histórico de cada mês: chamados, SLA e tipos de serviço por local. A aba do mês atual (a que tem fórmulas) serve para **conferência**. |
| **DADOS** | Lista de chamados do mês atual (Tipo, Edifício, Estado, Resolução). |
| **DADOS SLA NOT** | Situação do SLA de cada chamado (Cumprido / Não cumprido / Sem SLA). |
| **DADOS - TIPO DE SERVIÇO** | Tipo de serviço de cada chamado (Elétrica, Hidráulica, Manutenção Civil…). |
| **PROD. MANUTENÇÃO** | Quantidade de chamados atendidos por colaborador, mês a mês. |

O **mês de referência** é o da aba MANUTENÇÂO que tem as fórmulas (hoje, OUTUBRO). O **ano** vem do nome do arquivo (pode ser corrigido na tela de importação).

Na importação aparece uma **conferência** antes de gravar. Por exemplo: *"✔ confere com a aba MANUTENÇÂO OUTUBRO"* significa que o sistema contou os chamados e chegou exatamente aos mesmos números da planilha.

---

## Passo a passo para colocar no ar (cerca de 20 minutos)

### 1) Supabase (banco de dados)

Dá para usar o mesmo projeto do sistema Central de Chamados, porque as tabelas daqui começam com `rel_` e não se misturam. Se preferir, crie um projeto novo.

1. Acesse **https://supabase.com**, entre e abra o projeto (ou clique em **New project**).
2. No menu lateral, abra **SQL Editor** e clique em **New query**.
3. Abra o arquivo **`sql/schema.sql`**, copie todo o conteúdo, cole no editor e clique em **RUN**. Deve aparecer *Success*.
4. Para criar os usuários, vá em **Authentication → Users → Add user → Create new user** e marque *Auto Confirm User*.
   - O login no sistema é feito **só com o usuário** (ex.: `marcelo.melo`). Por isso, no Supabase cada pessoa deve ser criada como **usuário + `@redemobconsorcio.com.br`**, por exemplo `marcelo.melo@redemobconsorcio.com.br`.
   - Esse domínio é só um "complemento" do login: não precisa ser um e-mail que receba mensagens. Para usar outro domínio, troque `DOMINIO_LOGIN` no `js/config.js` e crie os usuários com esse mesmo domínio.
5. Em **Project Settings → API**, copie dois dados:
   - **Project URL**, por exemplo `https://abcdefgh.supabase.co`;
   - **anon public** (a chave longa).

### 2) Configurar o sistema

Abra **`js/config.js`** num editor de texto (Bloco de Notas serve) e cole os dois dados:

```js
SUPABASE_URL: "https://abcdefgh.supabase.co",
SUPABASE_ANON_KEY: "eyJhbGciOi...",
```

Nesse mesmo arquivo também dá para mudar o nome do sistema e as **metas** (SLA 90% e atendimento 90%).

> A chave *anon public* pode ficar no site, porque ela é pública. Quem protege os dados é o login: sem usuário e senha, nada é exibido.

### 3) Publicar o site, opção A: Netlify (mais fácil)

1. Acesse **https://app.netlify.com/drop** e crie uma conta gratuita.
2. Arraste a **pasta inteira** `relatorio-chamados` para a página.
3. Pronto: o Netlify gera um endereço como `https://nome-aleatorio.netlify.app`. Para mudar o nome, use **Site configuration → Change site name**.
4. Para atualizar o site depois, abra **Deploys** e arraste a pasta de novo.

### 3) Publicar o site, opção B: GitHub Pages

1. No GitHub, crie um repositório (ex.: `relatorio-chamados`) e envie os arquivos desta pasta (**Add file → Upload files**).
2. Vá em **Settings → Pages → Branch: main / (root) → Save**.
3. Em 1 ou 2 minutos o site estará em `https://SEU-USUARIO.github.io/relatorio-chamados/`.

---

## Uso no dia a dia

1. Entre no site com seu usuário (ex.: `marcelo.melo`) e senha. O ícone do olho mostra a senha digitada.
2. Clique em **⬆ Importar Planilha** e arraste o arquivo `.xlsx` do mês.
3. Confira a tabela de prévia, que mostra os meses encontrados, os totais e se o mês já existia, e clique em **✔ Gravar no sistema**.
4. Use as abas: **Painel**, **Chamados por Local**, **SLA**, **Tipos de Serviço**, **Produtividade**, **Evolução** e **Lista de Chamados**.
5. Use o **mês** no topo para navegar. Os botões **Baixar (Excel/CSV)** e **Imprimir** (que também salva em PDF) estão em cada tela.

Reenviar a planilha de um mês **substitui** os dados desse mês, sem duplicar.

Os meses que já foram gravados com a lista completa de chamados (abas DADOS) não são trocados por resumos de planilhas antigas: na prévia, esses meses vêm desmarcados.

---

## Ajustes comuns

**Apareceu um local novo, ou chamados caíram em "OUTROS".**
Abra `js/regras.js` e acrescente uma linha. Por exemplo:
`{ local: "NOVO TERMINAL", contem: ["TERMINAL NOVO"] },`
Depois, publique a pasta de novo e reimporte a planilha do mês.

**Testar sem internet ou sem Supabase.**
Deixe `SUPABASE_URL` em branco e abra o `index.html` (de preferência por um site publicado). O sistema entra em **MODO LOCAL**: os dados ficam só naquele navegador. Serve para testar, não para o uso da equipe.

**O Supabase "pausou" o projeto.**
No plano gratuito, um projeto **sem nenhum acesso por 7 dias** é pausado. Para reativar, entre no painel do Supabase e clique em **Restore**: os dados continuam lá. Se o sistema for usado toda semana, isso não acontece.

---

## Arquivos

```
index.html        telas do sistema
css/style.css     visual (cores da RedeMob Consórcio, letras grandes)
img/logo.png      logo usada no topo e no login
js/config.js      ← suas chaves do Supabase e metas
js/regras.js      ← regras Edifício → Local e lista de tipos de serviço
js/parser.js      leitura da planilha
js/db.js          gravação no Supabase (ou modo local)
js/app.js         painéis, gráficos e tabelas
sql/schema.sql    ← rodar uma vez no Supabase
```
