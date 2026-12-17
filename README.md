# ChessBuddy AI

Assistente independente de treino e análise de xadrez com interface inspirada nas referências visuais enviadas.

## Recursos
- Tabuleiro local para treino, FEN e PGN.
- Stockfish via UCI/WebAssembly.
- Profundidade, força aproximada, Threads e Hash configuráveis.
- Ritmos Instant, Natural e Human AI com tempos variáveis.
- Reprodução automática exclusivamente no tabuleiro próprio.
- Aba Views para ocultar setas e avaliações durante gravações do próprio app.
- Histórico e exportação PGN.

## Executar
`npm install` e `npm run dev`.

## Limites
O app não injeta código no Chess.com, não lê partidas em andamento e não envia movimentos ao site. Use-o para treino independente, análise de FEN/PGN e revisão de partidas concluídas.

Tecnologias: Vite, chess.js e Stockfish.
