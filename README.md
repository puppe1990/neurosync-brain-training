<p align="center">
  <img src="public/og.jpg" alt="NeuroSync: treinamento cognitivo adaptativo com 7 jogos mentais e Peak Brain Score" width="100%" />
</p>

<h1 align="center">NeuroSync: Brain Training</h1>

<p align="center">
  Treinamento cognitivo no navegador com Peak Brain Score (0–1000), 7 jogos mentais,
  nível adaptativo em tempo real, ranking público em SQLite, duelos multiplayer 1v1 e
  comparação por faixa etária. Instalável como app e funciona offline.
</p>

<p align="center">
  <a href="https://github.com/puppe1990/neurosync-brain-training/actions/workflows/ci.yml"><img src="https://github.com/puppe1990/neurosync-brain-training/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <img src="https://img.shields.io/badge/PWA-instal%C3%A1vel%20e%20offline-2563EB?style=flat-square" alt="PWA instalável e offline" />
  <img src="https://img.shields.io/badge/React-19-2563EB?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-6-2563EB?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 6" />
  <img src="https://img.shields.io/badge/SQLite-Express%205-2563EB?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite + Express 5" />
  <img src="https://img.shields.io/badge/Bun-1.4-2563EB?style=flat-square&logo=bun&logoColor=white" alt="Bun 1.4" />
</p>

<p align="center">
  <a href="https://neurosync-brain-training.sites.gestaobem.com"><strong>Jogue agora →</strong></a>
</p>

## Prints

|                                                               Início                                                                |                                                          Jogos                                                           |                                                           Partida                                                            |                                                    Neuro Perfil                                                    |
| :---------------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/menu.png" width="195" alt="Tela inicial com Peak Brain Score, desafio diário e as 6 áreas cognitivas" /> | <img src="docs/screenshots/games.png" width="195" alt="Grade de jogos cognitivos com PBS e nível adaptativo por jogo" /> | <img src="docs/screenshots/game.png" width="195" alt="Desafio diário de Cálculo Rápido com cronômetro e teclado numérico" /> | <img src="docs/screenshots/stats.png" width="195" alt="Neuro Perfil com PBS geral, comparação etária e sessões" /> |

|                                                          Duelo 1v1 (sala)                                                           |                                                       Radar cognitivo                                                       |                                                                         Ranking público (SQLite)                                                                         |
| :---------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/duel.png" width="220" alt="Sala de duelo multiplayer com código, link de convite e os dois jogadores" /> | <img src="docs/screenshots/radar.png" width="220" alt="Radar das 6 categorias cognitivas contra a média da faixa etária" /> | <img src="docs/screenshots/ranking-publico.png" width="460" alt="Modal de ranking público com o topo do ranking Geral em SQLite e a linha do jogador local destacada" /> |

## Recursos

- **Peak Brain Score (PBS)** — pontuação de 0 a 1000 por partida; o PBS geral é a média direta dos jogos já jogados, e cada uma das 6 categorias (Memória, Resolução de Problemas, Agilidade Mental, Foco, Emoção e Linguagem) é calculada pelos jogos que a treinam.
- **7 jogos mentais** — Cálculo Rápido, Memória Visual, Conflito de Cores (Stroop), Rotação Mental, Pattern Pursuit, Neural React e Time Attack.
- **Nível adaptativo 1–20** — sobe e desce em tempo real conforme acertos, erros e sequência; além do modo adaptativo, dá para jogar em Fácil, Normal, Difícil e Campeão.
- **Desafio diário "Neural Prime"** — Cálculo Rápido com semente fixa por dia e 60 segundos, com sequência (streak) de dias.
- **Calibração inicial** — perfil rápido + 3 testes (aritmética, memória e Stroop) que definem o nível adaptativo de partida.
- **Copa Bio-Sensorial** — circuito adaptativo de 3 jogos escolhidos pelas áreas com menor PBS.
- **Neuro Perfil** — KPIs, curva de evolução do PBS (por dia ou sessão, 7/30 dias ou tudo, filtro por jogo), radar das 6 categorias contra a média da faixa etária, patentes por jogo, 9 conquistas, histórico e exportação de relatório em PDF.
- **Ranking público em SQLite** — ranking Geral e por jogo (top 25), filtro por faixa etária, sua posição fixada mesmo fora do top 25 e destaque "VOCÊ". Os resultados sincronizam sozinhos depois de cada mudança no perfil/partida.
- **Multiplayer 1v1 — Duelo de Cálculo Rápido** — crie uma sala com código de 6 letras (sem 0/O/1/I) ou abra um link `?duelo=CODIGO`; os dois jogadores recebem a mesma sequência de contas (seed e nível 6 fixos) e 60 segundos. O resultado sai por PBS da partida, com desempate por precisão, pontos e tempo; a sala atualiza a cada 2s, mostra os dois placares, destaca quem venceu/empatou e oferece revanche. Cada sala expira em 2 horas e aceita no máximo 2 jogadores.
- **Comparação por faixa** — referências sintéticas por faixa etária e escolaridade, percentil estimado e patentes de Recruta Neural a Grão-Mestre, na aba "Comparar Faixa".
- **Privacidade** — o ranking público mostra só nome, faixa etária e PBS. O interruptor **"Aparecer no ranking público"** no Config (ligado por padrão) tira o jogador das listas sem apagar o progresso.
- **Sem conta e sem senha** — perfil, PBS, sessões e conquistas ficam no `localStorage` (`neurosync_stats`) como cópia local; um token anônimo do aparelho (`neurosync_identity`) autentica a sincronização e os duelos. Offline continua jogando e sincroniza quando a conexão volta.
- **Celular primeiro** — menu compacto com jogos em 2 colunas, barra inferior fixa (Início, Duelo, Ranking, Perfil), alvos de toque de 44px, Cálculo Rápido com a resposta visível acima do teclado, filtros do ranking em rolagem horizontal e gráfico/radar que se adaptam à largura da tela.
- **Som sintetizado** — efeitos e trilha (calma/upbeat) via Web Audio API, sem arquivos de áudio; botão para ligar/desligar.
- **PWA offline** — instalável na tela inicial, abre em modo standalone em retrato e funciona sem internet depois da primeira visita; chamadas `/api/*` vão direto para a rede.

## Stack

- React 19, TypeScript 6, Vite 8 e Tailwind CSS 4
- Motion (`motion/react`), lucide-react e jsPDF (carregado sob demanda na exportação do PDF)
- Express 5 + SQLite em arquivo via `@libsql/client` (servidor e API no mesmo processo Node)
- Inter e Space Grotesk via Google Fonts
- Som em Web Audio API
- Bun 1.4, ESLint 10, Prettier 3, Husky + lint-staged e GitHub Actions

## Rodando local

Requer **Node 22+** e **Bun 1.4+**.

```bash
git clone https://github.com/puppe1990/neurosync-brain-training.git
cd neurosync-brain-training
bun install
bun run dev
```

`bun run dev` sobe o servidor Express em `http://localhost:8787` (banco em `data/neurosync.sqlite`) e o Vite em `http://localhost:3000` com proxy de `/api`. Para rodar só um deles: `bun run dev:api` ou `bun run dev:web`. Para testar o duelo localmente, abra duas janelas anônimas/contextos diferentes (cada uma recebe um jogador anônimo próprio).

Para simular produção localmente:

```bash
bun run build
PORT=8787 DATABASE_PATH=data/neurosync.sqlite bun run start
# abre http://localhost:8787 (Express serve a API e o dist/)
```

| Comando                           | O que faz                                           |
| --------------------------------- | --------------------------------------------------- |
| `bun run dev`                     | Express (`:8787`) + Vite (`:3000`) com proxy `/api` |
| `bun run dev:api` / `dev:web`     | Só a API (`node --watch`) ou só o Vite              |
| `bun run build`                   | Gera o build estático em `dist/`                    |
| `bun run start`                   | Servidor de produção (API + `dist/` + SQLite)       |
| `bun run preview`                 | Serve somente o `dist/` pelo Vite (sem API)         |
| `bun run test`                    | Roda os testes (`bun test`)                         |
| `bun run lint` / `lint:fix`       | ESLint com `--max-warnings 0`                       |
| `bun run typecheck`               | `tsc --noEmit` em modo estrito                      |
| `bun run format` / `format:check` | Prettier                                            |
| `bun run ci`                      | `format:check` + `lint` + `typecheck` + `test`      |
| `bun run clean`                   | Remove `dist/`                                      |

Variáveis de ambiente (veja `.env.example`):

- `PORT` — porta do Express (padrão local `8787`; a Cleat injeta a porta em produção).
- `DATABASE_PATH` — caminho do SQLite (padrão local `data/neurosync.sqlite`; em produção `/opt/neurosync-brain-training/data/neurosync.sqlite`).

## API e banco

O Express serve `/api/v1/*` e o `dist/` no mesmo processo. O banco fica em um arquivo SQLite (`PRAGMA journal_mode = WAL`, `foreign_keys = ON`) com cinco tabelas em [`schema.sql`](schema.sql):

- `players` — identidade anônima (`id`, hash SHA-256 do token), perfil, visibilidade (`public_ranking`), PBS geral, streak e contagem de sessões.
- `game_ratings` — PBS, melhor PBS, nível adaptativo e partidas jogadas por jogo (`puzzle_id`).
- `sessions` — últimas 100 sessões enviadas pelo aparelho (uma linha por partida).
- `duel_rooms` — salas multiplayer (`code`, `game_id`, `seed`, `duration_seconds`, `host_player_id`, `guest_player_id`, `created_at`, `expires_at`).
- `duel_results` — resultado de cada jogador na sala (`score`, `accuracy`, `session_pbs`, `time_spent_ms`, `finished_at`); chave primária `(code, player_id)`.

| Método | Rota                         | Descrição                                                                                                                                                                  |
| ------ | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/v1/health`             | `{ ok: true, database: "sqlite" }`                                                                                                                                         |
| `POST` | `/api/v1/players`            | Registra um aparelho (`id` + token exibido uma única vez; só o hash fica no banco)                                                                                         |
| `GET`  | `/api/v1/players/me`         | Lê o snapshot salvo do jogador autenticado (`Authorization: Bearer <token>`)                                                                                               |
| `PUT`  | `/api/v1/players/me`         | Envia o snapshot atual (perfil, PBS, ratings por jogo e até 100 sessões); valores são normalizados e limitados no servidor                                                 |
| `GET`  | `/api/v1/rankings`           | Ranking público: `board=overall` ou id de um jogo, `ageGroup` opcional, `limit` (1–100, padrão 25), `playerId` opcional para devolver `me` com a posição mesmo fora do top |
| `POST` | `/api/v1/duels`              | Cria sala de duelo (auth Bearer); body `{ "gameId": "math-rush" }`; retorna código, seed e sala em `waiting`                                                               |
| `GET`  | `/api/v1/duels/:code`        | Lê a sala (pública): `waiting`/`ready`/`finished`/`expired`, jogadores, resultados, `winnerPlayerId` e `isDraw`                                                            |
| `POST` | `/api/v1/duels/:code/join`   | Entra como convidado (auth Bearer); idempotente para o mesmo convidado; 409 para o host, sala cheia ou encerrada                                                           |
| `POST` | `/api/v1/duels/:code/result` | Envia o resultado do jogador (auth Bearer; somente host/convidado; uma vez por jogador); body `{ score, accuracy, sessionPbs, timeSpentMs }`                               |

Regras dos rankings:

- Só entram jogadores com pelo menos uma sessão concluída (`sessions_count > 0` no Geral; `games_played > 0` no jogo) e com `publicRanking` ligado.
- Ordem do Geral: PBS geral, depois sessões, depois id. No jogo: PBS do jogo, melhor PBS, partidas, id.
- `GET /api/v1/rankings?playerId=...` devolve `entries` (top `limit`), `total` e `me` (a posição do jogador, mesmo que esteja fora do top).
- O formulário de perfil (`Config`) controla `publicRanking`; ao desligar, o jogador some das listas mas o snapshot continua salvo no SQLite.
- Escritas passam por rate limit por IP (180 requisições/minuto), body limit de 256 kB, validação de enums/faixas e token obrigatório.

Regras dos duelos:

- O código tem 6 caracteres do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`; a sala nasce `waiting` (só host), vira `ready` quando o convidado entra e `finished` quando os dois resultados chegam. Sem terminar, expira em 2 horas (`expired`).
- Só host e convidado enviam resultado; um resultado por jogador; entradas fora disso recebem 403/409/410. Os valores são limitados no servidor (`score` até 1.000.000, `accuracy` 0–1, `sessionPbs` 0–1000, `timeSpentMs` até 600.000).
- Vitória: maior `sessionPbs`; empate vai para maior `accuracy`, depois maior `score`, depois menor `timeSpentMs`; persistindo, `isDraw: true` e `winnerPlayerId: null`.
- O Cálculo Rápido do duelo usa nível 6 fixo e o mesmo RNG semeado para os dois jogadores, garantindo a mesma sequência de contas em 60 segundos.
- Ao criar uma sala nova, salas expiradas são removidas do SQLite (resultados caem junto por chave estrangeira).

## Testes e qualidade

`bun run ci` é o gate único: Prettier, ESLint, typecheck estrito e **113 testes em 12 arquivos**:

- `src/lib/pbs.test.ts` — PBS por sessão e por jogo, PBS geral, notas por categoria, patentes, benchmarks por faixa etária, percentil, níveis adaptativos, conquistas e persistência/migração do `localStorage` (incluindo `publicRanking` padrão).
- `src/lib/mathQuestions.test.ts` — gerador de contas do Cálculo Rápido (soma, subtração, multiplicação, divisão exata, expressões de duas etapas), RNG com semente e tempos por dificuldade.
- `src/lib/shapeGrid.test.ts` — rotação de grades da Rotação Mental e garantia de que rodadas "diferentes" nunca sejam cópias rotacionadas do alvo.
- `src/lib/rankingsApi.test.ts` — snapshot enviado à API, identidade no `localStorage`, registro no primeiro sync, re-registro em 401, sync sem registrar de novo e montagem/erro das consultas de ranking.
- `src/lib/duelApi.test.ts` — 10 testes do cliente multiplayer: criação/entrada com identidade e Bearer, normalização de código, erros do servidor, envio de resultado e leitura de `?duelo=CODIGO`.
- `server/rankings.test.js` — 12 testes de integração com SQLite em arquivo temporário e HTTP real: registro/token, auth, normalização e clamps, sessões deduplicadas, ordenação e desempates do ranking Geral e por jogo, filtro de faixa etária, jogador oculto/zerado, reset de estatísticas, persistência entre reinícios do servidor, health e 404.
- `server/duels.test.js` — 11 testes de integração HTTP+SQLite dos duelos: criação com auth e seed, jogo inválido, leitura pública/código normalizado, entrada (host/cheia/idempotente/inexistente), envio de resultados e vitória, membership/uma vez por jogador, clamps, desempates (PBS → precisão → pontos → tempo → empate), expiração (410) e limpeza de salas velhas.
- `src/components/PublicRankingPanel.test.tsx`, `RankingModal.test.tsx`, `ProfileConfigModal.test.tsx`, `DuelView.test.tsx` e `MathRush.duel.test.tsx` — 19 testes de componente com Testing Library + happy-dom: ranking (loading, destaque, jogo, faixa, fora do top 25, vazio, erro/retry), abas, toggle de visibilidade, lobby/criar/entrar do duelo, link `?duelo=`, partida com stub de jogo e PBS calculado, espera + atualização para derrota, empate/revanche, retry de envio, e modo duelo do MathRush com nível 6 e sequência semeada idêntica.

A lógica pura de cada jogo fica em `src/lib/` e é consumida pelos componentes; a exportação de PDF é um chunk separado (`import()` dinâmico do jsPDF), mantendo o bundle principal em ~149 kB gzip.

O hook de `pre-commit` (Husky + lint-staged) roda ESLint/Prettier nos arquivos alterados e a suíte inteira. O workflow [`ci.yml`](.github/workflows/ci.yml) roda o mesmo gate e o build no GitHub Actions a cada push e pull request para `main`, com Node 22 e Bun 1.4.5.

## PWA, ícones e OG

- `public/manifest.webmanifest` — nome, cores, modo `standalone`, orientação retrato e ícones.
- `public/sw.js` — precache do app shell e assets (lista gerada no build pelo plugin `pwa-precache-manifest` do `vite.config.ts`), fallback offline em navegações e bypass total de `/api/*`.
- `public/favicon.svg` → `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` gerados por `bash scripts/render-icons.sh` (`rsvg-convert`).
- `public/og.jpg` (1200×630) — fonte em `scripts/og.html` com screenshot real do app em `scripts/og-phone.png`.

## Estrutura

```text
server/
  index.js          Express + estáticos + boot do SQLite
  app.js            rotas /api/v1, auth por token, erro JSON e no-store
  rankingsStore.js  SQLite via @libsql/client: players, game_ratings, sessions, duel_rooms, duel_results
  duelRules.js      código de sala, TTL e cálculo de vencedor do duelo
  errors.js         erros HTTP de domínio do duelo
  validate.js       normalização/clamps do perfil, snapshot, board, faixa, limite e resultado de duelo
  rateLimit.js      limite simples em memória por IP
  constants.js      enums compartilhados pelo servidor
src/
  components/       jogos, modais (ranking público/faixa, calibração, perfil, tutorial, conquistas),
                    DuelView (multiplayer), gráficos (radar, evolução do PBS) e testes de componente
  lib/              pbs.ts, mathQuestions.ts, shapeGrid.ts, rankingsApi.ts, duelApi.ts, audio.ts, pdfExport.ts e testes
  types.ts          tipos, catálogo de jogos, opções de perfil e tutoriais
  icons.ts          mapa de ícones lucide-react
  App.tsx           navegação, estado, persistência local e sincronização em background
  main.tsx          entrada + registro do service worker em produção
  index.css         Tailwind, tema e classes brutalistas
schema.sql          tabelas SQLite (players, game_ratings, sessions, duel_rooms, duel_results)
public/             manifest, sw.js, ícones, favicon.svg e og.jpg
scripts/            render-icons.sh, og.html e og-phone.png
docs/screenshots/   prints usados no README
.cleat_deploy/      deploy.json (runtime node + litestream)
```

## Deploy

No ar em **https://neurosync-brain-training.sites.gestaobem.com**.

App `neurosync-brain-training` (Cleat id 385) no servidor `gestaobem-cx43`, runtime **node** (porta 4372), com build `bun run build`, start `node server/index.js` e addon **litestream** apontando para `DATABASE_PATH=/opt/neurosync-brain-training/data/neurosync.sqlite`.

```bash
# deploy manual pela Cleat (lê .cleat_deploy/deploy.json)
cleat deploy neurosync-brain-training --ref main --watch

# ou via MCP
cleat__deploy app=neurosync-brain-training ref=main
```

O banco fica fora do release (`/opt/neurosync-brain-training/data/neurosync.sqlite`), então cada deploy preserva os jogadores, rankings e duelos; o Litestream replica o arquivo SQLite automaticamente. As tabelas novas (`CREATE TABLE IF NOT EXISTS`) entram sozinhas no primeiro boot após o deploy.
