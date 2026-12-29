export default function DuelGameStub({
  gameId,
  duelSeed,
  onFinish,
  onDuelProgress,
}: {
  gameId?: string
  duelSeed: number
  onFinish: (score: number, accuracy: number, timeSpent: number) => void
  onDuelProgress?: (progress: { solved: number; mistakes: number; score: number }) => void
}) {
  return (
    <div data-testid="duel-game" data-seed={String(duelSeed)} data-game-id={gameId}>
      <button type="button" onClick={() => onFinish(1500, 0.9, 60000)}>
        Finalizar duelo
      </button>
      <button
        type="button"
        onClick={() => onDuelProgress?.({ solved: 3, mistakes: 0, score: 450 })}
      >
        Progresso do duelo
      </button>
    </div>
  )
}
