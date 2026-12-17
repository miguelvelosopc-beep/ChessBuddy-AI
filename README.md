# ChessBuddy AI

Treinador independente de xadrez com interface inspirada nas referências visuais fornecidas e motor Stockfish.

## Recursos
- Tabuleiro local interativo, histórico, FEN e PGN.
- Análise de posição com Stockfish.
- Importação de PGN e análise sequencial lance a lance.
- Painel flutuante nativo Android com permissão de sobreposição, arrastar, minimizar e fechar; inicia manualmente pelo app.
- Profundidade, força aproximada e Hash configuráveis; edição móvel usa 1 thread para reduzir consumo.
- Reprodução local com ritmos Instant, Natural e Human AI.
- Aba Views para limpar o tabuleiro e simplificar a gravação do próprio treinador.
- Aplicativo web instalável (PWA) e empacotamento Android via Capacitor.

## Rodar localmente
```bash
npm install
npm run dev
```

## APK automático
Cada push na branch `main` inicia GitHub Actions. Quando concluir, abra **Actions → Build ChessBuddy AI Android APK → Artifacts** e baixe `ChessBuddy-AI-debug-apk`.

## Escopo e fair play
O ChessBuddy é um ambiente independente de treino e análise. Não injeta código no Chess.com, não lê jogos ativos do site e não envia movimentos a plataformas online. Use a análise assistida em posições próprias, partidas concluídas ou contra bots em ambiente de treino separado.

## Tecnologia
Vite, chess.js, Stockfish.js, Capacitor e Android Gradle.
