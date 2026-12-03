# ASM Coach Platform (`asm-app`)

Plataforma privada do André (treinador), separada do site público (`asm-treinador`/repo `ASM`). Login, registo por convite, e dados do clube atual via API-Football. Sem landing page própria — o site público já faz esse papel.

Arquitetura completa e decisões em `C:\Users\danyo\.claude\plans\elegant-bubbling-russell.md` (plano aprovado antes de construir isto).

## Stack

Next.js 16 (App Router, Turbopack) + TypeScript + Tailwind v4 + next-intl (pt/es/en/fr) — mesma stack e mesmo design system do `asm-treinador` (tokens de cor, `ThemeToggle`, `FlagIcon`, `LocaleSwitcher`, `Logo` copiados de lá). Novo: `@supabase/ssr` + `@supabase/supabase-js` para auth/DB, e um wrapper próprio para a API-Football.

### ⚠️ API-Football: acesso direto (api-sports.io), não RapidAPI marketplace

`API_FOOTBALL_KEY` liga-se diretamente a `https://v3.football.api-sports.io` com o header `x-apisports-key` — **não** à gateway do RapidAPI (`api-football-v1.p.rapidapi.com`, headers `X-RapidAPI-Key`/`X-RapidAPI-Host`), que são dois produtos diferentes mesmo usando a mesma chave. A primeira versão deste código apontava para o RapidAPI por engano e devolvia sempre `{"message":"You are not subscribed to this API."}` (com HTTP 429, o que enganou o diagnóstico inicial — parecia limite de pedidos, não era). Confirmado o acesso direto correto olhando para `C:\Personal\Matchzone\lib\api-football.ts`, que usa a mesma chave com sucesso. Se um dia precisares de trocar de chave/conta, confirma sempre contra esse ficheiro qual o esquema de acesso correto.

### ⚠️ Next.js 16

Mesmas armadilhas do `asm-treinador`: `params`/`searchParams` são sempre `Promise`; o ficheiro de rede na raiz é `proxy.ts` (não `middleware.ts`), export `proxy` (não `middleware`). Ver `AGENTS.md` e `node_modules/next/dist/docs/`.

## Antes de correr — passos manuais no Supabase (só tu consegues fazer isto)

1. **Correr as migrações**: copiar o conteúdo de `supabase/migrations/0001_init.sql`, depois `0002_nullable_cache_team_id.sql`, depois `0003_profiles_roles_status.sql`, depois `0004_fix_profiles_rls_recursion.sql`, depois `0005_player_availability.sql`, depois `0006_player_status_unavailable.sql`, depois `0007_player_excluded.sql`, depois `0008_player_notes.sql`, depois `0009_player_notes_table.sql`, executar cada um no Supabase Studio → SQL Editor, por esta ordem. O `0007` acrescenta a coluna `excluded`, para tirar um jogador da vista principal do plantel sem o apagar (fica no filtro "Excluídos", com opção de repor). O `0008` ficou por usar (foi substituído pelo `0009`, que cria a tabela `player_notes` — lista de notas por jogador, com data, editar e apagar, só visível ao coach). O `0005` cria a tabela `player_availability` (disponível/dúvida/lesionado/suspenso por jogador, gerido pelo coach, visível a todos os logados). O `0006` acrescenta o estado `unavailable` (indisponível). O `0001` cria as tabelas `profiles`, `invites`, `api_football_cache`, RLS, e o trigger que liga tudo. O `0002` é um ajuste pequeno (permite cache sem `team_id`, usado para a lista de países/clubes). O `0003` acrescenta telefone/foto/estado ao perfil, o papel `viewer` (além de `coach`/`member`), convites com papel associado, o coach a poder gerir todos os perfis (mudar papel, revogar acesso), e cria o bucket de Storage `avatars` (público para leitura, cada utilizador só escreve na sua própria pasta). O `0004` corrige um bug do `0003`: as policies "o coach vê/edita tudo" causavam recursão infinita no Postgres por consultarem `profiles` dentro de uma policy da própria `profiles` — resolvido com uma função auxiliar.
   ⚠️ **Migrações de segurança/fiabilidade pendentes — corre assim que possível**: `0024_prevent_profile_role_escalation.sql`, `0025_remove_asm_role.sql`, `0026_login_attempts.sql` e `0027_live_match_presence.sql`. A policy "profiles: update own row" do `0001` nunca restringiu colunas — só a linha — o que permite a qualquer `member`/`viewer` autenticado mudar o próprio `role` (para `coach`, ou até `asm`) ou `status` (reativar-se depois de revogado) diretamente pelo cliente Supabase, sem passar pela app. O `0024` acrescenta um trigger que repõe `role`/`status` ao valor anterior sempre que quem edita não é coach. O `0025` remove o papel `asm` por completo (nunca ficou bem cablado fora do Live Stats — em todo o resto tinha o mesmo acesso que `member`/`viewer`, apesar do que dizia o comentário do `0018`); qualquer perfil que ainda tenha `role='asm'` passa a `coach`. O `0026` cria a tabela `login_attempts`, usada pelo rate limiting do login (`login/actions.ts`): 5 tentativas falhadas com o mesmo email em 15 minutos bloqueiam novas tentativas até a janela passar — só é tocada pelo cliente service-role, sem policy de RLS nenhuma. O `0027` cria a tabela `live_match_presence`, usada para mostrar no painel do ASM Live Mode quantas pessoas estão ligadas a cada link (Member/Viewer) neste momento — cada poll do ecrã do convidado (`getLiveFeedByToken`) atualiza um "heartbeat" por separador aberto, e o painel do treinador lê essa contagem a cada 5s (`getLiveSessionPresence`); serve para perceber rapidamente se um link deixou de funcionar (ex. depois de o regenerares) em vez de descobrir isso só a meio do jogo. Corre as quatro assim que fizeres as migrações de base acima (incluindo o `0023_preparation_video_team.sql`), mesmo em produção já com utilizadores.
2. **Desativar registo público**: Supabase Studio → Authentication → Providers → Email → desligar "Allow new users to sign up". Sem isto, o registo por convite não é seguro a sério (ver plano, secção "Autenticação — registo feito a sério").
3. **Criar a conta do André**: Authentication → Users → "Add user", com "Auto Confirm User" marcado. **Tem de ser a primeira conta criada no projeto** — o trigger promove automaticamente o primeiro utilizador a `role='coach'`.
4. **Preencher `.env.local`** (copiar de `.env.local.example`):
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Project Settings → API.
   - `SUPABASE_SERVICE_ROLE_KEY` — a mesma página, chave "service_role" (**nunca** partilhar isto, nunca vai para o browser).
   - `API_FOOTBALL_KEY` — a tua chave da API-Football (acesso direto api-sports.io, não RapidAPI — ver nota acima).

## Como correr

```bash
npm install
npm run dev
npm run build    # validar antes de dar como concluído
npm test         # testes unitários (Vitest) — lógica pura em lib/, sem tocar no Supabase real
```

Por defeito, `npm run dev` liga-se ao mesmo Supabase de produção descrito acima (via `.env.local`). Para trabalhar sem tocar em dados reais, ver a secção seguinte.

## Ambiente de desenvolvimento local (Supabase via Docker)

Correr um Supabase completo (Postgres, Auth, Storage, Studio) só nesta máquina, isolado por completo da produção — sem custo, sem internet a meio do trabalho, sem risco de mexer em dados reais. Precisa de [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado e a correr.

1. `npm run supabase:start` — na primeira vez descarrega as imagens Docker (demora um pouco), depois arranca tudo e aplica automaticamente as 57 migrações de `supabase/migrations/`. No fim imprime a "API URL", a "anon key" e a "service_role key".
2. Copiar `.env.development.local.example` para `.env.development.local` e colar aí essas três chaves (o `NEXT_PUBLIC_SUPABASE_URL` já vem preenchido com `http://127.0.0.1:54321`).
3. Correr `npm run dev` normalmente — este ficheiro só é lido pelo `next dev`, nunca por `npm run build`/`npm run start`, por isso não há maneira de misturar isto com produção por engano (mecanismo do próprio Next.js, não deste projeto).
4. Criar a conta de coach local: abrir o Studio local (URL impressa no passo 1, normalmente `http://127.0.0.1:54323`) → Authentication → Users → "Add user" com "Auto Confirm User" marcado — igual ao primeiro passo de produção acima, mas aqui não tem consequências.

Outros comandos úteis:
- `npm run supabase:reset` — apaga a base local e reaplica todas as migrações do zero (equivalente local, grátis e instantâneo, do botão de reset de produção descrito abaixo). Útil sempre que os dados de teste ficarem confusos.
- `npm run supabase:status` — mostra as URLs e chaves outra vez, sem reiniciar nada.
- `npm run supabase:stop` — desliga os containers Docker quando não estiveres a trabalhar nisto.

A chave `API_FOOTBALL_KEY` é partilhada entre dev e produção (só há uma subscrição) — mantém-se em `.env.local` e não precisa de ser repetida em `.env.development.local`.

## Como funciona o registo por convite

1. André (coach) gera um convite no dashboard → link `/{locale}/register?token=...` copiável.
2. Quem recebe o link abre-o, preenche nome + password (email vem do convite, só leitura).
3. Ao submeter: valida o token no servidor (`lib/invites.ts`, cliente service-role), cria a conta com `supabase.auth.admin.createUser` (não usa o registo público, que está desligado), o trigger da base de dados cria o perfil (`role='member'`) e marca o convite como aceite, tudo atomicamente. Entra logo autenticado no dashboard.
4. **Sem envio de email** — o link é copiado e enviado manualmente (WhatsApp/email) pelo André. Fora de âmbito da v1: infraestrutura de envio de email, reset de password, reenviar convite pela UI.

Cada convite tem um papel associado: `viewer` (só consulta) ou `coach` (acesso total, igual ao do André — precisa da migração `0067_invite_coach.sql`). O antigo `member` ("Edição") já não é oferecido em convites. Pode haver vários coaches: o clube é partilhado, e mudar de clube muda-o para todos. O André pode mudar o papel de qualquer pessoa depois, e revogar/reativar o acesso dela a qualquer momento, na secção "Pessoas com acesso" do dashboard — só ele (role `coach`) vê essa secção. Revogar não apaga a conta, só bloqueia o login seguinte (e termina a sessão já ativa, se houver) até ser reativada.

## Escolha de clube

Em vez de definir o clube na base de dados à mão, o André escolhe o clube atual em dois passos (`ClubPicker.tsx`): primeiro o país (lista carregada da API-Football, cache de 90 dias), depois o clube desse país (um pedido só por país, cache de 30 dias) — filtrar por nome dentro dessa lista é só texto no browser, não faz mais pedidos à API. Isto existe porque a pesquisa livre por texto (uma chamada à API a cada pausa de escrita) esgotava depressa o limite de pedidos do plano gratuito da API-Football.

Se `api_football_team_id` ainda não estiver definido, o dashboard mostra logo o ecrã de escolha em vez dos dados do clube. Pode mudar a qualquer momento na secção "Clube atual". Todos os dados (países, clubes por país, info do clube, plantel, próximos jogos) ficam em cache numa tabela Supabase (`api_football_cache`) — ver `lib/api-football/cache.ts` para os TTLs. Se a API-Football devolver erro (ex. limite de pedidos, 429), a app mostra uma mensagem em vez de rebentar, e usa dados antigos em cache se existirem em vez de nada.

## Reset total (Perfil → Utilização, só coach)

Um botão de "zona de perigo" que apaga a plataforma por completo: todas as tabelas (plantéis, jogos, preparações, notas, dossiers, tudo), todos os ficheiros nos buckets de Storage (avatars, PDFs do dossier de equipa) e **todas as contas de login, incluindo a de quem carregou no botão**. Pensado para correr uma vez antes de ligar a produção a utilizadores reais, ou sempre que houver mesmo necessidade de recomeçar do zero.

Exige escrever a palavra-passe de confirmação exata no diálogo (não basta clicar OK) e está limitado a `role = 'coach'` em três camadas: a server action confirma o papel antes de fazer seja o que for, a função SQL (`admin_reset_all_data`, migração `0057`) só pode ser chamada pela ligação service-role (nem um coach autenticado normalmente a consegue invocar), e o próprio botão só aparece no separador "Utilização" que já é coach-only.

Depois de usar, **é preciso recriar a conta manualmente no Supabase Studio** — passo 3 de "Antes de correr" acima, exatamente como no arranque inicial do projeto (o trigger que promove a primeira conta a `coach` volta a ficar ativo).

## Fora de âmbito da v1

Envio real de email de convite, reset de password, revogar/reenviar convite pela UI, roles/permissões além de coach/member, CI, testes end-to-end/de integração (os testes unitários em `lib/**/*.test.ts` cobrem só lógica pura e mocks — ver "Como correr"), error tracking (Sentry ou equivalente).

## Localização e deploy

Pasta: `C:\Personal\asm-app`. Repo GitHub previsto: `danyoliveira/asm-app` (privado). Deploy previsto: projeto Vercel separado do site público, no subdomínio `app.asm.pt` (a decidir o domínio final).
