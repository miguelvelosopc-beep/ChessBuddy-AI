# ChessBuddy AI — versão 1.0.0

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


## Detecção do aplicativo em primeiro plano (Android)

O serviço nativo pode detectar, com autorização explícita de **Acesso ao uso**, quando o pacote Android oficial do Chess.com (`com.chess`) está em primeiro plano. A detecção usa eventos de atividade do Android e informa somente o estado do aplicativo no painel flutuante. Ela não identifica se uma partida começou, não lê o tabuleiro, não captura a tela e não extrai movimentos. A permissão pode ser revogada a qualquer momento nas configurações do Android.

## Primeira versão Android (1.0.0)

Esta é a primeira versão de testes distribuída como APK debug. Antes de considerar o app pronto para distribuição pública, é necessário validar a instalação e o funcionamento em aparelhos Android reais, incluindo permissões, painel flutuante e inicialização do Stockfish. O APK debug não é uma versão assinada para publicação na Play Store.
