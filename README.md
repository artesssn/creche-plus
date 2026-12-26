# Creche+

Web app instalável (PWA) que conecta **famílias** e **creches**: a família encontra creches perto de casa, vê as vagas por turma, pede a vaga do filho, acompanha cada etapa e conversa com a direção. A creche recebe os pedidos, responde, controla turmas e vagas e conversa com as famílias.

Feito com **React + TypeScript + Vite** no front e **Supabase** (PostgreSQL, login, tempo real) no back-end.

---

## O que o app faz

**Família**
- Conta com e-mail e senha (ou Google) e cadastro do responsável
- Cadastro dos filhos: nome, data de nascimento, CPF opcional e um campo opcional de **cuidados importantes** (alergias, alimentação, medicação, apoio). Não há pergunta de diagnóstico nem rótulo; só a creche com pedido ativo vê esse campo.
- Início com busca, favoritos e "creches por perto" (ordenadas pela distância quando a localização é permitida)
- Mapa com as creches
- Detalhes da creche: horários, direção, turmas com vagas calculadas e ocupação
- Pedido de vaga com a turma indicada pela idade da criança e o turno preferido
- Acompanhamento: etapas, posição na lista de espera, recados da creche e histórico
- Chat com a creche e avisos quando algo muda

**Creche (direção)**
- Painel com os números (aguardando resposta, em andamento, lista de espera, vagas livres) e os pedidos por aba
- Ficha do pedido: idade, cuidados, recado da família, contato do responsável
- Responder: começar análise → oferecer vaga → confirmar matrícula, ou lista de espera / não atender, sempre com mensagem para a família
- Turmas: capacidade, faixa de idade, turno. **Vagas = capacidade − matriculados**, calculadas sozinhas.
- Chat com as famílias e edição das informações da creche

## Regras de negócio (garantidas no banco)

| Regra | Onde |
|---|---|
| Pedir vaga **não** é matrícula: só a creche muda o status | `atualizar_solicitacao()` |
| Etapas permitidas: enviada → em análise → vaga ofertada → matriculada (ou lista de espera / recusada) | `atualizar_solicitacao()` |
| Matrícula bloqueada quando a turma está cheia (com trava contra duas matrículas ao mesmo tempo) | `atualizar_solicitacao()` |
| Um pedido ativo por criança em cada creche | índice `solicitacao_ativa_unica` |
| A família só vê os próprios filhos, pedidos e conversas | RLS |
| A direção só vê os pedidos da própria creche; o CPF da criança só aparece quando a vaga é ofertada | RLS + `pedidos_da_creche()` |
| Ninguém consegue se promover a diretor pelo app | permissões de coluna em `perfis` |
| Cada mudança gera histórico e aviso para o outro lado | gatilhos e funções |

---

## Rodar no computador

Precisa do **Node.js 20+**.

```bash
npm install
npm run dev
```

Abra http://localhost:5173. Sem o arquivo `.env`, o app abre em **modo demonstração**: os dados ficam só no navegador e já vêm com as 40 escolas reais de Araxá/MG que têm turma de creche (Censo Escolar/INEP) e uma creche fictícia de exemplo. Nas escolas reais, nome, endereço, telefone e etapas são do INEP; turmas e vagas são ilustrativas.
- Lado da família: toque em "Família" (entra como `familia@demo.com`, sem senha, já com filhos, pedido e conversa) ou crie uma conta com qualquer e-mail.
- Lado da creche: entre com `creche@demo.com` (sem senha). É a direção da "Creche Exemplo (demonstração)", que é fictícia.

## Ligar o back-end de verdade (Supabase)

1. Crie uma conta e um projeto grátis em https://supabase.com.
2. No projeto, abra **SQL Editor**, cole e rode `supabase/schema.sql`. Depois rode `supabase/seed.sql`, que cadastra as 40 escolas de Araxá com creche (dados públicos do INEP) e as turmas de cada uma com capacidade 0. Cada creche ajusta a capacidade no painel "Turmas" quando entrar.
3. Em **Project Settings → API**, copie a *Project URL* e a *anon public key*.
4. Copie `.env.example` para `.env` e preencha:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
5. Em **Authentication → URL Configuration**, coloque o endereço do site (por exemplo `http://localhost:5173` e, depois, o da Vercel) em *Site URL* e *Redirect URLs*.
6. (Opcional) Login com Google: **Authentication → Providers → Google**. Lá você informa o Client ID e o Secret criados no Google Cloud Console.
7. **Criar um diretor de creche:** a pessoa cria a conta normalmente pelo app. Depois, no SQL Editor:
   ```sql
   select definir_diretor('email.da.diretora@exemplo.com', '33333333-0000-4000-8000-000031166120');
   ```
   O segundo valor é o `id` da creche (veja na tabela `creches`; nas escolas de Araxá ele termina com o código INEP — o exemplo acima é a Dom Pixote). Ao entrar de novo, a pessoa cai no painel da creche.

## Fotos das creches

- **Fotos no Google Maps:** a foto de cada creche tem o botão "Ver fotos reais no Google Maps", que busca a escola pelo nome e endereço (lá aparecem as fotos publicadas no Google). Também há "Como chegar" e "Street View" (o Street View pode ficar preto em navegadores embutidos; no celular e no Chrome funciona). Nada disso precisa de chave.
- **Street View dentro do app (opcional):** crie uma chave grátis da **Maps Embed API** no Google Cloud Console (APIs e serviços → Credenciais → Criar chave; restrinja ao seu domínio). Coloque em `VITE_GOOGLE_MAPS_KEY` no `.env` ou nos *Secrets* do GitHub (Settings → Secrets and variables → Actions). A página da creche passa a mostrar a fachada ali mesmo.
- **Foto própria:** a direção envia a foto no painel (aba **Creche → Foto da creche**). No Supabase ela vai para o bucket público `fotos`, criado pelo `schema.sql`, e cada direção só grava na pasta da própria creche. O app reduz a foto para 1200 px antes de enviar.
- Não copiamos fotos de sites, redes sociais ou do Google para dentro do app: elas têm dono.

## Publicar (Vercel)

1. Suba a pasta para um repositório no GitHub.
2. Em https://vercel.com: **Add New → Project** e escolha o repositório. O framework (Vite) é detectado sozinho.
3. Em **Environment Variables**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. Se não adicionar, o site publicado fica em modo demonstração, o que serve como vitrine.
4. Deploy. O `vercel.json` já cuida das rotas do app.

No celular, abra o site e use **"Adicionar à tela inicial"** para instalar como app.

---

## Estrutura

```
supabase/
  schema.sql      tabelas, regras de acesso (RLS), funções e gatilhos
  seed.sql        creches e turmas de exemplo
src/
  lib/
    types.ts        tipos e o contrato da API
    supabaseApi.ts  implementação real (Supabase)
    demoApi.ts      implementação de demonstração (localStorage), com as mesmas regras
    api.ts          escolhe uma das duas pelo .env
    sessao.tsx      usuário logado, contadores e atualização em tempo real
    format.ts       rótulos de status, idade, distância, máscaras e validação de CPF
  components/     ui.tsx (ícones, topo, navegação, status…), Mapa.tsx (Leaflet/OpenStreetMap)
  pages/          telas da família
  pages/creche/   telas da direção
public/           logo, mascote e ícones do app
```

## Próximos passos possíveis

- Fotos reais das creches (Supabase Storage) no lugar das ilustrações
- Notificação push no celular (Web Push) além dos avisos dentro do app
- Envio de documentos da matrícula
- Painel da secretaria/rede com demanda por bairro
