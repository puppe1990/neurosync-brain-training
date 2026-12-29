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

|                                                                  Duelo 1v1 (sala)                                                                   |                                                       Radar cognitivo                                                       |                                                                         Ranking público (SQLite)                                                                         |
| :-------------------------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/duel.png" width="220" alt="Duelo multiplayer em tempo real com placar ao vivo de acertos e pontos dos dois jogadores" /> | <img src="docs/screenshots/radar.png" width="220" alt="Radar das 6 categorias cognitivas contra a média da faixa etária" /> | <img src="docs/screenshots/ranking-publico.png" width="460" alt="Modal de ranking público com o topo do ranking Geral em SQLite e a linha do jogador local destacada" /> |

## Convite com OG dinâmico

|                                           Botão de compartilhar                                           |                                                    OG gerado para o link do duelo                                                     |
| :-------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/share.png" width="230" alt="Sala de duelo com o botão Compartilhar convite" /> | <img src="docs/screenshots/og-duelo.png" width="520" alt="Imagem OG dinâmica com Matheus te desafiou, código da sala e cartão 1v1" /> |

Links `/?duelo=CODIGO` servem HTML com título, descrição, URL e imagem Open Graph próprios da sala; a imagem é gerada em PNG 1200×630 por `GET /og/duel/:code.png`.

## Recursos

- **Peak Brain Score (PBS)** — pontuação de 0 a 1000 por partida; o PBS geral é a média direta dos jogos já jogados, e cada uma das 6 categorias (Memória, Resolução de Problemas, Agilidade Mental, Foco, Emoção e Linguagem) é calculada pelos jogos que a treinam.
- **7 jogos mentais** — Cálculo Rápido, Memória Visual, Conflito de Cores (Stroop), Rotação Mental, Pattern Pursuit, Neural React e Time Attack.
- **Nível adaptativo 1–20** — sobe e desce em tempo real conforme acertos, erros e sequência; além do modo adaptativo, dá para jogar em Fácil, Normal, Difícil e Campeão.
- **Desafio diário "Neural Prime"** — Cálculo Rápido com semente fixa por dia e 60 segundos, com sequência (streak) de dias.
- **Calibração inicial** — perfil rápido + 3 testes (aritmética, memória e Stroop) que definem o nível adaptativo de partida.
- **Copa Bio-Sensorial** — circuito adaptativo de 3 jogos escolhidos pelas áreas com menor PBS.
- **Neuro Perfil** — KPIs, curva de evolução do PBS (por dia ou sessão, 7/30 dias ou tudo, filtro por jogo), radar das 6 categorias contra a média da faixa etária, patentes por jogo, 9 conquistas, histórico e exportação de relatório em PDF.
- **Ranking público em SQLite** — ranking Geral e por jogo (top 25), filtro por faixa etária, sua posição fixada mesmo fora do top 25 e destaque "VOCÊ". Os resultados sincronizam sozinhos depois de cada mudança no perfil/partida.
- **Multiplayer 1v1 em tempo real — os 7 jogos** — escolha qualquer um dos sete jogos no lobby, crie uma sala com código de 6 letras (sem 0/O/1/I) ou abra um link `?duelo=CODIGO`. Quando o adversário entra (push via SSE), os dois liberam **Iniciar duelo**: uma contagem sincronizada de 3s usa o relógio do servidor e começa a mesma sequência semeada (seed e nível 6 fixos) para os dois por 60s — contas no Cálculo Rápido, cores no Conflito de Cores, padrões 4×4 na Memória Visual, rotações de grade na Rotação Mental, caça ao intruso no Pattern Pursuit, reação/controle inibitório no Neural React e setas/números no Time Attack. Cada acerto/erro envia o progresso e o placar ao vivo do adversário (acertos e pontos) chega por SSE; o resultado final também é empurrado na hora, com vitória por PBS e desempate por precisão, pontos e tempo, revanche (no mesmo jogo) e empate. Tem atualização de segurança a cada 10s, sala expira em 2h e aceita no máximo 2 jogadores.
- **Comparação por faixa** — referências sintéticas por faixa etária e escolaridade, percentil estimado e patentes de Recruta Neural a Grão-Mestre, na aba "Comparar Faixa".
- **Privacidade** — o ranking público mostra só nome, faixa etária e PBS. O interruptor **"Aparecer no ranking público"** no Config (ligado por padrão) tira o jogador das listas sem apagar o progresso.
- **Sem conta e sem senha** — perfil, PBS, sessões e conquistas ficam no `localStorage` (`neurosync_stats`) como cópia local; um token anônimo do aparelho (`neurosync_identity`) autentica a sincronização e os duelos. Offline continua jogando e sincroniza quando a conexão volta.
- **Celular primeiro** — menu compacto com jogos em 2 colunas, barra inferior fixa (Início, Duelo, Ranking, Perfil), alvos de toque de 44px, Cálculo Rápido com a resposta visível acima do teclado, filtros do ranking em rolagem horizontal e gráfico/radar que se adaptam à largura da tela.
- **Convite compartilhável com OG dinâmico** — cada sala tem um preview próprio (`og:title` “{host} te desafiou no NeuroSync”, descrição, `og:url` e `og:image` `/og/duel/:code.png` em PNG 1200×630 com host, código, 1v1 e fontes da marca). O botão **Compartilhar convite** usa a Web Share API no celular e copia o link como fallback quando `navigator.share` não existe.
- **Som sintetizado** — efeitos e trilha (calma/upbeat) via Web Audio API, sem arquivos de áudio; botão para ligar/desligar.
- **PWA offline** — instalável na tela inicial, abre em modo standalone em retrato e funciona sem internet depois da primeira visita; chamadas `/api/*` vão direto para a rede.

## Stack

- React 19, TypeScript 6, Vite 8 e Tailwind CSS 4
- Motion (`motion/react`), lucide-react e jsPDF (carregado sob demanda na exportação do PDF)
- Express 5 + SQLite em arquivo via `@libsql/client` (servidor e API no mesmo processo Node)
- `@resvg/resvg-js` para renderizar o PNG do convite a partir de SVG, com TTFs de Inter e Space Grotesk em `server/fonts/`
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

O Express serve `/api/v1/*` e o `dist/` no mesmo processo. O banco fica em um arquivo SQLite (`PRAGMA journal_mode = WAL`, `foreign_keys = ON`) com seis tabelas em [`schema.sql`](schema.sql):

- `players` — identidade anônima (`id`, hash SHA-256 do token), perfil, visibilidade (`public_ranking`), PBS geral, streak e contagem de sessões.
- `game_ratings` — PBS, melhor PBS, nível adaptativo e partidas jogadas por jogo (`puzzle_id`).
- `sessions` — últimas 100 sessões enviadas pelo aparelho (uma linha por partida).
- `duel_rooms` — salas multiplayer (`code`, `game_id`, `seed`, `duration_seconds`, `host_player_id`, `guest_player_id`, `created_at`, `expires_at`, `started_at`).
- `duel_progress` — placar ao vivo de cada jogador na sala (`solved`, `mistakes`, `score`, `updated_at`); chave primária `(code, player_id)`.
- `duel_results` — resultado de cada jogador na sala (`score`, `accuracy`, `session_pbs`, `time_spent_ms`, `finished_at`); chave primária `(code, player_id)`.

| Método | Rota                           | Descrição                                                                                                                                                                                                               |
| ------ | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/v1/health`               | `{ ok: true, database: "sqlite" }`                                                                                                                                                                                      |
| `POST` | `/api/v1/players`              | Registra um aparelho (`id` + token exibido uma única vez; só o hash fica no banco)                                                                                                                                      |
| `GET`  | `/api/v1/players/me`           | Lê o snapshot salvo do jogador autenticado (`Authorization: Bearer <token>`)                                                                                                                                            |
| `PUT`  | `/api/v1/players/me`           | Envia o snapshot atual (perfil, PBS, ratings por jogo e até 100 sessões); valores são normalizados e limitados no servidor                                                                                              |
| `GET`  | `/api/v1/rankings`             | Ranking público: `board=overall` ou id de um jogo, `ageGroup` opcional, `limit` (1–100, padrão 25), `playerId` opcional para devolver `me` com a posição mesmo fora do top                                              |
| `POST` | `/api/v1/duels`                | Cria sala de duelo (auth Bearer); body `{ "gameId": "math-rush" \| "stroop-test" \| "grid-memory" \| "shape-stack" \| "pattern-pursuit" \| "neural-react" \| "time-attack" }`; retorna código, seed e sala em `waiting` |
| `GET`  | `/api/v1/duels/:code`          | Lê a sala (pública): `waiting`/`ready`/`starting`/`playing`/`finished`/`expired`, jogadores, progresso ao vivo, resultados, `winnerPlayerId`, `isDraw` e `serverNow`                                                    |
| `POST` | `/api/v1/duels/:code/join`     | Entra como convidado (auth Bearer); idempotente para o mesmo convidado; 409 para o host, sala cheia ou encerrada                                                                                                        |
| `POST` | `/api/v1/duels/:code/start`    | Inicia a contagem sincronizada (auth Bearer, host ou convidado; exige convidado presente); idempotente; retorna `startedAt = serverNow + 3s`                                                                            |
| `POST` | `/api/v1/duels/:code/progress` | Envia o placar ao vivo (auth Bearer, host ou convidado; body `{ solved, mistakes, score }` clampado); 409 antes do início ou depois de encerrado                                                                        |
| `GET`  | `/api/v1/duels/:code/events`   | **SSE** (`text/event-stream`): envia `event: room` inicial e a cada join/start/progress/result; heartbeat `: ping` a cada 15s                                                                                           |
| `GET`  | `/og/duel/:code.png`           | Fora de `/api`: renderiza (e cacheia em memória) o PNG 1200×630 do convite da sala; 404 para código inexistente                                                                                                         |
| `POST` | `/api/v1/duels/:code/result`   | Envia o resultado do jogador (auth Bearer; somente host/convidado; uma vez por jogador); body `{ score, accuracy, sessionPbs, timeSpentMs }`                                                                            |

Regras dos rankings:

- Só entram jogadores com pelo menos uma sessão concluída (`sessions_count > 0` no Geral; `games_played > 0` no jogo) e com `publicRanking` ligado.
- Ordem do Geral: PBS geral, depois sessões, depois id. No jogo: PBS do jogo, melhor PBS, partidas, id.
- `GET /api/v1/rankings?playerId=...` devolve `entries` (top `limit`), `total` e `me` (a posição do jogador, mesmo que esteja fora do top).
- O formulário de perfil (`Config`) controla `publicRanking`; ao desligar, o jogador some das listas mas o snapshot continua salvo no SQLite.
- Escritas passam por rate limit por IP (180 requisições/minuto), body limit de 256 kB, validação de enums/faixas e token obrigatório.

Regras dos duelos:

- O código tem 6 caracteres do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`; a sala nasce `waiting` (só host), vira `ready` quando o convidado entra, `starting` durante a contagem de 3s, `playing` depois de `startedAt`, `finished` quando os dois resultados chegam e `expired` após 2h sem terminar.
- `POST /start` pode ser chamado pelo host ou pelo convidado (o primeiro inicia; o segundo recebe o mesmo `startedAt`), mas exige os dois na sala. A contagem usa `startedAt - serverNow`, então relógios diferentes nos celulares não dessincronizam o início.
- `POST /progress` aceita apenas participantes, depois de `startedAt` e antes dos dois resultados; valores são clampados (`solved`/`mistakes` até 10.000, `score` até 1.000.000). O progresso é persistido em `duel_progress` e serve para reconexão.
- `GET /events` é o canal em tempo real (SSE): a primeira mensagem traz a sala inteira e cada mutação (join, start, progress, result) publica `event: room` para todos conectados ao mesmo código; se o SSE cair, o cliente re-reconecta e o `DuelView` ainda faz fallback de leitura a cada 10s.
- Só host e convidado enviam resultado; um resultado por jogador; entradas fora disso recebem 403/409/410. Os valores são limitados no servidor (`score` até 1.000.000, `accuracy` 0–1, `sessionPbs` 0–1000, `timeSpentMs` até 600.000).
- Vitória: maior `sessionPbs`; empate vai para maior `accuracy`, depois maior `score`, depois menor `timeSpentMs`; persistindo, `isDraw: true` e `winnerPlayerId: null`.
- Os sete jogos do duelo (Cálculo Rápido, Conflito de Cores, Memória Visual, Rotação Mental, Pattern Pursuit, Neural React e Time Attack) usam nível 6 fixo e o mesmo RNG semeado para os dois jogadores, garantindo a mesma sequência em 60 segundos; `MathRush`, `StroopTest`, `GridMemory`, `ShapeStack`, `PatternPursuit`, `NeuralReact` e `TimeAttack` reportam `onDuelProgress` a cada acerto/erro. Nenhum nível se adapta durante a partida.
- Regras específicas do duelo: no Stroop cada acerto vale `10 + nível` (16 pts); na Memória Visual a grade é 4×4 com 6 blocos e 2,25s de memorização, e cada padrão completo vale `6 × 15 × jump` (90 ou 180 pts conforme a velocidade); na Rotação Mental a grade é 4×4 e cada acerto vale `15 + 2 × nível` (27 pts); no Pattern Pursuit a grade é 4×4, cada intruso achado vale `15 + 5 × nível` (45 pts) e gera nova grade, enquanto o erro tira 10 pts e mantém a grade; no Neural React os trials continuam por 60s, respostas válidas somam `max(100, 1000 − média dos tempos de reação)`, sinais falsos resistidos contam acerto e cliques cedo/em sinal falso contam erro; no Time Attack o relógio é fixo em 60s (sem bônus/penalidade de tempo), as sequências alternam setas (4) e números (5, 1..50, crescente/decrescente) e cada sequência concluída soma `(40 + tamanho × 12 + 6 × nível) × combo` (combo até 5x).
- Ao criar uma sala nova, salas expiradas são removidas do SQLite (progresso e resultados caem junto por chave estrangeira); `started_at` é adicionado por migração automática em bancos já existentes.

### Convite e OG dinâmico

- `GET /?duelo=CODIGO` (e `/index.html?duelo=CODIGO`) lê a sala no SQLite e injeta no HTML `title`, `meta description`, `og:title`, `og:description`, `og:url`, `og:image`, `og:image:alt`, `twitter:title`, `twitter:description` e `twitter:image`; sem código válido, serve o preview padrão do site.
- `GET /og/duel/:code.png` monta um SVG 1200×630 (fundo papel com grade, blobs azul/amarelo/vermelho, ícone do app, nome do host, selo “TE DESAFIOU” ou “SALA ENCERRADA”, código gigante e cartão 1v1) e rasteriza com `@resvg/resvg-js` usando as fontes locais `server/fonts/Inter-Bold.ttf` e `server/fonts/SpaceGrotesk-Bold.ttf`; cache em memória por `code:host:status`, `Cache-Control: public, max-age=60`.
- O nome do host é truncado em 14 caracteres no card e escapado em HTML/XML (aspas, `<`, `>`, `&`), então nomes especiais não quebram o SVG nem o HTML.
- No app, `Compartilhar convite` chama `navigator.share({ title, text, url })` com o mesmo título/descrição do preview; se a API não existir ou falhar (exceto cancelamento), copia o link para a área de transferência e mostra “Link copiado!”.

## Testes e qualidade

`bun run ci` é o gate único: Prettier, ESLint, typecheck estrito e **207 testes em 30 arquivos**:

- `src/lib/pbs.test.ts` — PBS por sessão e por jogo, PBS geral, notas por categoria, patentes, benchmarks por faixa etária, percentil, níveis adaptativos, conquistas e persistência/migração do `localStorage` (incluindo `publicRanking` padrão).
- `src/lib/pbsChartSeries.test.ts` — 6 testes do agregador da curva de evolução: série por sessão, agregação diária (fechamento, melhor partida, precisão média), recomputação por jogo, fallback sem `overallPbsAfter`, janelas 7D/30D/Tudo e estados vazios.
- `src/lib/statsTransitions.test.ts` — 4 testes das transições puras de progresso: calibração preenchendo/ajustando níveis sem mutar o estado, fim de partida atualizando PBS/histórico/recorde/sequência diária e fila do circuito pelos 3 menores PBS.
- `src/lib/mathQuestions.test.ts` — gerador de contas do Cálculo Rápido (soma, subtração, multiplicação, divisão exata, expressões de duas etapas), RNG com semente e tempos por dificuldade.
- `src/lib/shapeGrid.test.ts` — rotação de grades da Rotação Mental e garantia de que rodadas "diferentes" nunca sejam cópias rotacionadas do alvo.
- `src/lib/rankingsApi.test.ts` — snapshot enviado à API, identidade no `localStorage`, registro no primeiro sync, re-registro em 401, sync sem registrar de novo e montagem/erro das consultas de ranking.
- `src/lib/duelApi.test.ts` — 17 testes do cliente multiplayer: criação/entrada com identidade e Bearer (incluindo `gameId` escolhido), normalização de código, erros do servidor, início sincronizado, envio de progresso, envio de resultado, leitura de `?duelo=CODIGO` e assinatura SSE (`subscribeDuelEvents`, com EventSource falso e fallback sem EventSource).
- `src/lib/duelGames.test.ts` — 2 testes do catálogo de jogos do duelo: os sete jogos, padrão `math-rush` e fallback para jogo desconhecido.
- `src/lib/stroopChallenge.test.ts` — 5 testes do gerador semeado de desafios do Stroop: sequência idêntica por seed, seeds diferentes divergem, pools de 5/6 cores, cor pintada válida e ordem de botões determinística em níveis 9+.
- `src/lib/gridMemoryRound.test.ts` — 4 testes do gerador semeado da Memória Visual: rodadas idênticas por seed, seeds diferentes divergem, tabela de grade/alvo/tempo por nível (4×4, 6 blocos, 2250 ms no nível 6) e índices únicos dentro da grade.
- `src/lib/patternPursuitGrid.test.ts` — 4 testes do gerador semeado do Pattern Pursuit: grades idênticas por seed, seeds diferentes divergem, tamanho por nível (4×4 no nível 6) com um único alvo e demais células com o ícone principal.
- `src/lib/neuralReactTrial.test.ts` — 4 testes do gerador semeado do Neural React: trials idênticos por seed, seeds diferentes divergem, faixa de atraso/sinais falsos por nível e pontuação `max(100, 1000 − média)`.
- `src/lib/timeAttackChallenge.test.ts` — 4 testes do gerador semeado do Time Attack: sequências idênticas por seed, seeds diferentes divergem, alternância setas (4)/números (5 em 1..50) no nível 6 e regras de níveis baixos.
- `server/invitePreview.test.js` — 15 testes do convite: metadados de convite vs. sala encerrada, jogo do convite (os sete jogos) no HTML e no SVG, fallback para jogo desconhecido, injeção de tags OG/Twitter no HTML, escape de `" < > &`, fallback sem sala, SVG com host/código/modo/ícone, truncamento de nomes longos e status encerrado.
- `server/ogRoutes.test.js` — 4 testes HTTP: `GET /?duelo=CODE` com OG customizado, preview padrão em `/` e código inválido/inexistente, PNG do convite com assinatura e cache corretos + 404, assets estáticos/fallback SPA e 404 de asset ausente.
- `server/rankings.test.js` — 12 testes de integração com SQLite em arquivo temporário e HTTP real: registro/token, auth, normalização e clamps, sessões deduplicadas, ordenação e desempates do ranking Geral e por jogo, filtro de faixa etária, jogador oculto/zerado, reset de estatísticas, persistência entre reinícios do servidor, health e 404.
- `server/duels.test.js` (17 testes) e `server/duelRealtime.test.js` (4 testes) — integração HTTP+SQLite dos duelos: criação com auth e seed, salas dos sete jogos, jogo inválido, leitura pública/código normalizado, entrada (host/cheia/idempotente/inexistente), início com contagem de 3s/idempotência/bloqueio sem convidado/403, progresso ao vivo (validação, clamps, persistência, 409 antes/depois), envio de resultados e vitória, membership/uma vez por jogador, desempates (PBS → precisão → pontos → tempo → empate), expiração (410), limpeza de salas velhas e **SSE real** (evento inicial + push de join, start e progress). Apoio compartilhado em `server/duelTestSupport.js`.
- `src/components/PublicRankingPanel.test.tsx`, `RankingModal.test.tsx`, `ProfileConfigModal.test.tsx`, `DuelView.test.tsx` (13), `DuelView.match.test.tsx` (6), `MathRush.duel.test.tsx` (3), `StroopTest.duel.test.tsx` (3), `GridMemory.duel.test.tsx` (2), `ShapeStack.duel.test.tsx` (2), `PatternPursuit.duel.test.tsx` (2), `NeuralReact.duel.test.tsx` (2), `TimeAttack.duel.test.tsx` (2) — 46 testes de componente com Testing Library + happy-dom (fixtures em `duelViewTestKit.ts` e `DuelGameStub.tsx`): ranking (loading, destaque, jogo, faixa, fora do top 25, vazio, erro/retry), abas, toggle de visibilidade, lobby/criar/entrar do duelo, escolha dos sete jogos e body `gameId`, link `?duelo=`, contagem sincronizada, partida com stub de jogo e PBS calculado por jogo, envio/retry de resultado, progresso ao vivo + SSE do adversário e final via SSE, espera + atualização para derrota, empate/revanche, Web Share API + fallback de cópia no botão Compartilhar convite, modo duelo de todos os jogos com nível 6, sequência semeada idêntica e relato de progresso/erro.

A lógica pura de cada jogo fica em `src/lib/` e é consumida pelos componentes; a exportação de PDF é um chunk separado (`import()` dinâmico do jsPDF), mantendo o bundle principal em ~150 kB gzip.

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
  rankingsStore.js  fachada do SQLite via @libsql/client (init, close, schema, reexporta playerStore + duelStore)
  playerStore.js    players, snapshots, sessões deduplicadas e rankings Geral/por jogo
  duelStore.js      salas, progresso e resultados de duelo (duel_rooms, duel_progress, duel_results)
  duelGames.js      catálogo dos sete jogos do duelo usado nas regras e no OG
  duelEvents.js     pub/sub em memória das salas para o stream SSE
  siteRoutes.js     HTML do convite com OG dinâmico, PNG /og/duel/:code.png, estáticos e fallback SPA
  invitePreview.js  meta tags do convite, SVG/PNG 1200×630 com resvg e escape de HTML/XML
  fonts/            Inter-Bold.ttf e SpaceGrotesk-Bold.ttf usadas no OG
  duelRules.js      código de sala, TTL, contagem e cálculo de vencedor do duelo
  errors.js         erros HTTP de domínio do duelo
  validate.js       normalização/clamps do perfil, snapshot, board, faixa, limite, progresso e resultado de duelo
  rateLimit.js      limite simples em memória por IP
  constants.js      enums compartilhados pelo servidor
src/
  components/       jogos, modais (ranking público/faixa, calibração, perfil, tutorial, conquistas),
                    DuelView + DuelLobby/DuelRoomPanel/DuelRoomHeader/DuelRoomStatus/DuelPlayerCards/DuelPlayingPanel,
                    PbsEvolutionChart + PbsChartCanvas/PbsChartControls/PbsChartReadout,
                    menu/ (MenuScoreboardPanel, MenuPuzzleGrid), stats/ (KPIs, radar, jogos, conquistas, histórico) e testes
  views/            MenuView, PuzzleDetailView, TrainingView, ResultsView, StatsView
  hooks/            useTrainingProgress (stats + sync + conquistas) e useDuelSession (estado/tempo real do duelo)
  lib/              pbs.ts (reexporta pbsScoring/cohort/achievements), pbsChartSeries.ts, pbsChartGeometry.ts,
                    statsTransitions.ts, mathQuestions.ts, shapeGrid.ts, rankingsApi.ts, duelApi.ts (SSE),
                    duelGames.ts, stroopChallenge.ts, gridMemoryRound.ts, patternPursuitGrid.ts,
                    neuralReactTrial.ts, timeAttackChallenge.ts, duelShare.ts, audio.ts, pdfExport.ts e testes
  types.ts          tipos, catálogo de jogos, opções de perfil, tutoriais e View
  icons.ts          mapa de ícones lucide-react
  App.tsx           composição de views/modais, navegação e estado da sessão de treino
  main.tsx          entrada + registro do service worker em produção
  index.css         Tailwind, tema e classes brutalistas
schema.sql          tabelas SQLite (players, game_ratings, sessions, duel_rooms, duel_progress, duel_results)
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

O banco fica fora do release (`/opt/neurosync-brain-training/data/neurosync.sqlite`), então cada deploy preserva os jogadores, rankings e duelos; o Litestream replica o arquivo SQLite automaticamente. Tabelas novas (`CREATE TABLE IF NOT EXISTS`) entram sozinhas no primeiro boot após o deploy e a coluna `duel_rooms.started_at` é adicionada por migração automática no boot.
