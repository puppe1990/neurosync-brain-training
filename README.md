<p align="center">
  <img src="public/og.jpg" alt="NeuroSync: treinamento cognitivo adaptativo com 7 jogos mentais e Peak Brain Score" width="100%" />
</p>

<h1 align="center">NeuroSync: Brain Training</h1>

<p align="center">
  Treinamento cognitivo no navegador com Peak Brain Score (0–1000), 7 jogos mentais,
  nível adaptativo em tempo real e comparação por faixa etária. Instalável como app e
  funciona offline.
</p>

<p align="center">
  <a href="https://github.com/puppe1990/neurosync-brain-training/actions/workflows/ci.yml"><img src="https://github.com/puppe1990/neurosync-brain-training/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <img src="https://img.shields.io/badge/PWA-instal%C3%A1vel%20e%20offline-2563EB?style=flat-square" alt="PWA instalável e offline" />
  <img src="https://img.shields.io/badge/React-19-2563EB?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-6-2563EB?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 6" />
  <img src="https://img.shields.io/badge/Bun-1.4-2563EB?style=flat-square&logo=bun&logoColor=white" alt="Bun 1.4" />
</p>

<p align="center">
  <a href="https://neurosync-brain-training.sites.gestaobem.com"><strong>Jogue agora →</strong></a>
</p>

## Prints

|                                                               Início                                                                |                                                          Jogos                                                           |                                                           Partida                                                            |                                                    Neuro Perfil                                                    |
| :---------------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/menu.png" width="195" alt="Tela inicial com Peak Brain Score, desafio diário e as 6 áreas cognitivas" /> | <img src="docs/screenshots/games.png" width="195" alt="Grade de jogos cognitivos com PBS e nível adaptativo por jogo" /> | <img src="docs/screenshots/game.png" width="195" alt="Desafio diário de Cálculo Rápido com cronômetro e teclado numérico" /> | <img src="docs/screenshots/stats.png" width="195" alt="Neuro Perfil com PBS geral, comparação etária e sessões" /> |

|                                                Radar e comparação por faixa                                                 |                                                    Ranking e patentes                                                     |
| :-------------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/radar.png" width="260" alt="Radar das 6 categorias cognitivas contra a média da faixa etária" /> | <img src="docs/screenshots/ranking.png" width="260" alt="Modal de ranking com PBS, média da faixa e patentes por jogo" /> |

## Recursos

- **Peak Brain Score (PBS)** — pontuação de 0 a 1000 por partida; o PBS geral é a média direta dos jogos já jogados, e cada uma das 6 categorias (Memória, Resolução de Problemas, Agilidade Mental, Foco, Emoção e Linguagem) é calculada pelos jogos que a treinam.
- **7 jogos mentais** — Cálculo Rápido, Memória Visual, Conflito de Cores (Stroop), Rotação Mental, Pattern Pursuit, Neural React e Time Attack.
- **Nível adaptativo 1–20** — sobe e desce em tempo real conforme acertos, erros e sequência; além do modo adaptativo, dá para jogar em Fácil, Normal, Difícil e Campeão.
- **Desafio diário "Neural Prime"** — Cálculo Rápido com semente fixa por dia e 60 segundos, com sequência (streak) de dias.
- **Calibração inicial** — perfil rápido + 3 testes (aritmética, memória e Stroop) que definem o nível adaptativo de partida.
- **Copa Bio-Sensorial** — circuito adaptativo de 3 jogos escolhidos pelas áreas com menor PBS.
- **Neuro Perfil** — KPIs, curva de evolução do PBS (por dia ou sessão, 7/30 dias ou tudo, filtro por jogo), radar das 6 categorias contra a média da faixa etária, patentes por jogo, 9 conquistas, histórico e exportação de relatório em PDF.
- **Comparação por faixa** — referências sintéticas por faixa etária e escolaridade, percentil estimado e patentes de Recruta Neural a Grão-Mestre.
- **Som sintetizado** — efeitos e trilha (calma/upbeat) via Web Audio API, sem arquivos de áudio; botão para ligar/desligar.
- **Perfil configurável** — nome, faixa etária, escolaridade, área de atuação, foco e reset do histórico.
- **PWA offline** — instalável na tela inicial, abre em modo standalone em retrato e funciona sem internet depois da primeira visita.
- **100% local** — perfil, PBS, sessões, conquistas e sequência ficam no `localStorage` (`neurosync_stats`); não há conta, backend nem chamadas de API.

## Stack

- React 19, TypeScript 6, Vite 8 e Tailwind CSS 4
- Motion (`motion/react`), lucide-react e jsPDF (carregado sob demanda na exportação do PDF)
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

Abre em `http://localhost:3000`.

| Comando                           | O que faz                                      |
| --------------------------------- | ---------------------------------------------- |
| `bun run dev`                     | Servidor de desenvolvimento do Vite            |
| `bun run build`                   | Gera o build estático em `dist/`               |
| `bun run preview`                 | Serve o build de produção localmente           |
| `bun run test`                    | Roda os testes (`bun test`)                    |
| `bun run lint` / `lint:fix`       | ESLint com `--max-warnings 0`                  |
| `bun run typecheck`               | `tsc --noEmit` em modo estrito                 |
| `bun run format` / `format:check` | Prettier                                       |
| `bun run ci`                      | `format:check` + `lint` + `typecheck` + `test` |
| `bun run clean`                   | Remove `dist/`                                 |

## Testes e qualidade

`bun run ci` é o gate único: Prettier, ESLint, typecheck estrito e 50 testes em 3 arquivos:

- `src/lib/pbs.test.ts` — PBS por sessão e por jogo, PBS geral, notas por categoria, patentes, benchmarks por faixa etária, percentil, níveis adaptativos, conquistas e persistência/migração do `localStorage`.
- `src/lib/mathQuestions.test.ts` — gerador de contas do Cálculo Rápido (soma, subtração, multiplicação, divisão exata, expressões de duas etapas), RNG com semente do desafio diário e tempos por dificuldade.
- `src/lib/shapeGrid.test.ts` — rotação de grades da Rotação Mental e garantia de que rodadas "diferentes" nunca sejam cópias rotacionadas do alvo.

A lógica pura de cada jogo fica em `src/lib/` e é consumida pelos componentes; a exportação de PDF é um chunk separado (`import()` dinâmico do jsPDF), mantendo o bundle principal em ~140 kB gzip.

O hook de `pre-commit` (Husky + lint-staged) roda ESLint/Prettier nos arquivos alterados e a suíte inteira. O workflow [`ci.yml`](.github/workflows/ci.yml) roda o mesmo gate e o build no GitHub Actions a cada push e pull request para `main`, com Node 22 e Bun 1.4.5.

## PWA, ícones e OG

- `public/manifest.webmanifest` — nome, cores, modo `standalone`, orientação retrato e ícones.
- `public/sw.js` — precache do app shell e assets (lista gerada no build pelo plugin `pwa-precache-manifest` do `vite.config.ts`) e fallback offline em navegações.
- `public/favicon.svg` → `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` gerados por `bash scripts/render-icons.sh` (`rsvg-convert`).
- `public/og.jpg` (1200×630) — fonte em `scripts/og.html` com screenshot real do app em `scripts/og-phone.png`.

## Estrutura

```text
src/
  components/   jogos (MathRush, GridMemory, StroopTest, ShapeStack, PatternPursuit, NeuralReact, TimeAttack),
                modais (calibração, ranking, perfil, tutorial, conquistas) e gráficos (radar, evolução do PBS)
  lib/          pbs.ts, mathQuestions.ts, shapeGrid.ts, audio.ts, pdfExport.ts e testes de pbs/math/shape
  types.ts      tipos, catálogo de jogos e tutoriais
  icons.ts      mapa de ícones lucide-react
  App.tsx       navegação, estado, persistência e fluxo das sessões
  main.tsx      entrada + registro do service worker em produção
  index.css     Tailwind, tema e classes brutalistas
public/         manifest, sw.js, ícones, favicon.svg e og.jpg
scripts/        render-icons.sh, og.html e og-phone.png
docs/screenshots/  prints usados no README
```

## Deploy

No ar em **https://neurosync-brain-training.sites.gestaobem.com**.

É um site estático: `bun run build` gera `dist/` e o conteúdo é publicado na Cleat (app `neurosync-brain-training`, runtime static, server `gestaobem-cx43`). Restage local: `cleat drop dist --app neurosync-brain-training`.
