import { Chess } from 'chess.js';
import { FloatingPanel } from '@chessbuddy/floating-panel';
import './style.css';

const game = new Chess();
const $ = (id) => document.getElementById(id);
const board = $('chessboard');
const pieceShapes = {
  k: '<path d="M46 10h8v10h10v8H54v9h17l8 10-7 7-6-5H34l-6 5-7-7 8-10h17v-9H36v-8h10z"/><path d="M31 55h38l7 28H24z"/><path d="M19 84h62v8H19z"/>',
  q: '<path d="M25 38l-10-17 16 8 9-18 10 17 10-17 8 18 17-8-11 19-8 12H33z"/><circle cx="15" cy="18" r="5"/><circle cx="40" cy="9" r="5"/><circle cx="60" cy="9" r="5"/><circle cx="85" cy="18" r="5"/><path d="M31 53h38l7 29H24z"/><path d="M18 84h64v8H18z"/>',
  r: '<path d="M20 15h15v12h10V15h10v12h10V15h15v29H20z"/><path d="M29 47h42l6 35H23z"/><path d="M17 84h66v8H17z"/>',
  b: '<path d="M50 9c-17 12-21 25-11 38 3 4 7 7 11 9 4-2 8-5 11-9C71 34 67 21 50 9z"/><path d="M40 29l20 18" fill="none" stroke="currentColor" stroke-width="4"/><path d="M31 57h38l7 25H24z"/><path d="M18 84h64v8H18z"/>',
  n: '<path d="M24 76c-2-15 1-29 12-39l-4-18 18 7c13-2 23 8 24 22l-5 28z"/><path d="M39 37l-3-13 14 7 8 12-13 1z"/><circle cx="57" cy="37" r="3" fill="#0b111b" stroke="none"/><path d="M28 77h47l7 8H21z"/><path d="M18 87h66v6H18z"/>',
  p: '<circle cx="50" cy="25" r="14"/><path d="M42 42h16l-2 12 13 27H31l13-27z"/><path d="M22 83h56v9H22z"/>'
};
function makePieceSvg(type, color) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 100 100');
  svg.setAttribute('class','piece-svg');
  svg.setAttribute('aria-hidden','true');
  const white = color === 'w';
  svg.innerHTML = '<g fill="'+(white?'#f4f0e5':'#253246')+'" stroke="'+(white?'#334052':'#090f18')+'" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">'+pieceShapes[type]+'</g>';
  return svg;
}
let flipped = false, selected = null, legal = [], engine = null, engineReady = false;
let bestMove = null, autoTimer = null, autoRunning = false, rhythm = 'human';
let depth = 12, elo = 1500, threads = 1, hash = 64;
let panelRequestActive = false;
const engineListeners = new Set();
let lastFromTo = null;

function renderBoard() {
  board.innerHTML = '';
  const files = flipped ? 'hgfedcba' : 'abcdefgh';
  const ranks = flipped ? '12345678' : '87654321';
  const matrix = game.board();
  for (let ri=0; ri<8; ri++) for (let fi=0; fi<8; fi++) {
    const file = files[fi], rank = ranks[ri], square = file + rank;
    const piece = game.get(square);
    const cell = document.createElement('button');
    cell.className = 'square ' + ((ri+fi)%2 ? 'dark' : 'light');
    cell.dataset.square = square;
    if (selected === square) cell.classList.add('selected');
    if (legal.includes(square)) cell.classList.add('legal');
    if (lastFromTo?.includes(square)) cell.classList.add('last-move');
    if (piece) {
      cell.append(makePieceSvg(piece.type, piece.color));
    }
    if ($('coordinates').checked && ri===7) {
      const coord = document.createElement('small'); coord.className='coord'; coord.textContent=file; cell.append(coord);
    }
    if ($('coordinates').checked && fi===0) {
      const rankCoord = document.createElement('small'); rankCoord.className='coord rank-coord'; rankCoord.textContent=rank; cell.append(rankCoord);
    }
    cell.addEventListener('click', () => onSquare(square));
    board.append(cell);
  }
  if (bestMove && bestMove.length >= 4) {
    const col = sq => (flipped ? 'hgfedcba' : 'abcdefgh').indexOf(sq[0]);
    const row = sq => (flipped ? '12345678' : '87654321').indexOf(sq[1]);
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 800 800'); svg.setAttribute('class','move-arrow');
    svg.innerHTML = '<defs><marker id="buddy-arrow" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#ffd34d"/></marker></defs>';
    const line = document.createElementNS('http://www.w3.org/2000/svg','line');
    line.setAttribute('x1',String(col(bestMove.slice(0,2))*100+50)); line.setAttribute('y1',String(row(bestMove.slice(0,2))*100+50));
    line.setAttribute('x2',String(col(bestMove.slice(2,4))*100+50)); line.setAttribute('y2',String(row(bestMove.slice(2,4))*100+50));
    line.setAttribute('stroke','#ffd34d'); line.setAttribute('stroke-width','15'); line.setAttribute('stroke-linecap','round'); line.setAttribute('marker-end','url(#buddy-arrow)');
    svg.append(line); board.append(svg);
  }
  $('turn-label').textContent = game.turn() === 'w' ? 'Brancas jogam' : 'Pretas jogam';
  $('move-count').textContent = game.history().length + ' lances';
  $('fen-label').textContent = game.isGameOver() ? 'Partida encerrada' : 'Posição de treino';
}
function onSquare(square) {
  if (autoRunning) return;
  if (selected && legal.includes(square)) {
    try { const move=game.move({from:selected,to:square,promotion:'q'}); lastFromTo=[move.from,move.to]; selected=null; legal=[]; renderBoard(); analyze(); return; } catch {}
  }
  const piece=game.get(square);
  if (piece && piece.color===game.turn()) {
    selected=square; legal=game.moves({square,verbose:true}).map(m=>m.to);
  } else { selected=null; legal=[]; }
  renderBoard();
}
function say(text) { $('buddy-line').textContent=text; }
function setStatus(text, good=true) { $('engine-status').textContent=(good?'● ':'● ')+text; $('engine-status').className=good?'ready':'warning'; }

async function initEngine() {
  try {
    engine = new Worker(new URL('./stockfish.js', document.baseURI));
    engine.addEventListener('message', event => {
      const message = event.data;
      onEngineMessage(message);
      for (const listener of [...engineListeners]) listener(message);
    });
    engine.addEventListener('error', () => {
      setStatus('Falha ao carregar Stockfish', false);
      say('O motor não iniciou. Atualize o app e tente novamente.');
    });
    engine.postMessage('uci');
  } catch (err) {
    setStatus('Engine indisponível — confira a instalação', false);
    say('O tabuleiro já funciona. O motor precisa ser carregado pelo navegador.');
    console.error(err);
  }
}
function updateEvaluationBar(score, turn=game.turn()) {
  if (!score) return;
  let cp = score[1] === 'mate' ? Math.sign(Number(score[2]) || 1) * 1000 : Number(score[2]);
  if (turn === 'b') cp = -cp;
  const whiteShare = 50 + Math.tanh(cp / 350) * 47;
  const fill = $('evaluation-fill');
  const label = $('evaluation-label');
  if (fill) fill.style.width = whiteShare.toFixed(1) + '%';
  if (label) label.textContent = score[1] === 'mate' ? 'M' + score[2] : (cp / 100).toFixed(2);
}
function onEngineMessage(message) {
  const line=String(message);
  if (line==='uciok') { engine.postMessage('isready'); return; }
  if (line==='readyok') {
    engineReady=true;
    engine.postMessage('setoption name Hash value '+hash);
    engine.postMessage('setoption name UCI_LimitStrength value true');
    engine.postMessage('setoption name UCI_Elo value '+elo);
    setStatus('Stockfish pronto'); say('Motor pronto. Manda uma posição interessante!');
    return;
  }
  const depthMatch=line.match(/\bdepth (\d+)/);
  const scoreMatch=line.match(/score (cp|mate) (-?\d+)/);
  const pvMatch=line.match(/\bpv ([a-h][1-8][a-h][1-8][qrbn]?)/);
  if (depthMatch) $('depth-readout').textContent=depthMatch[1];
  if (scoreMatch) {
    updateEvaluationBar(scoreMatch, game.turn());
    const score=scoreMatch[1]==='mate'?'M'+scoreMatch[2]:(Number(scoreMatch[2])/100).toFixed(2);
    $('eval-readout').textContent=score;
  }
  if (pvMatch) $('best-move').textContent=pvMatch[1];
  const best=line.match(/^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)/);
  if (best) { bestMove=best[1]; $('best-move').textContent=bestMove; updateFloatingStatus('Melhor lance: '+bestMove); renderBoard(); setStatus('Análise concluída'); }
}
function analyze() {
  if (!engine || !engineReady) { setStatus('Aguardando Stockfish…',false); return; }
  if (game.isGameOver()) { say('Essa partida terminou. Comece outra para continuar treinando.'); return; }
  bestMove=null; renderBoard(); setStatus('Analisando…');
  engine.postMessage('stop');
  engine.postMessage('position fen '+game.fen());
  engine.postMessage('go depth '+depth);
}
function applyBestMove() {
  if (!bestMove) { say('Ainda não tenho um lance pronto. Primeiro analiso a posição.'); return; }
  const from=bestMove.slice(0,2), to=bestMove.slice(2,4), promotion=bestMove[4]||'q';
  try { const m=game.move({from,to,promotion}); lastFromTo=[m.from,m.to]; renderBoard(); analyze(); say('Boa! '+m.san+' é o lance escolhido pelo motor.'); }
  catch { say('Esse lance não está disponível nesta posição.'); }
}
function setTab(name) {
  document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));
  document.querySelectorAll('.tab-page').forEach(p=>p.classList.toggle('active',p.id==='page-'+name));
}
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));
$('analyze').onclick=analyze;
async function activateChessCom() {
  try {
    const usage = await FloatingPanel.checkUsageAccess();
    if (!usage.granted) {
      await FloatingPanel.requestUsageAccess();
      say('Permita o Acesso ao uso para o ChessBuddy nas configurações do Android. Depois volte e toque novamente em Abrir Chess.com + ativar painel.');
      setStatus('Aguardando Acesso ao uso', false);
      return;
    }
    const overlay = await FloatingPanel.requestPermission();
    if (!overlay.granted) {
      say('Permita Exibir sobre outros apps para o ChessBuddy. Depois volte e toque novamente no botão.');
      setStatus('Aguardando permissão de sobreposição', false);
      return;
    }
    const background = await FloatingPanel.checkBackgroundAccess();
    if (!background.granted) {
      await FloatingPanel.requestBackgroundAccess();
      say('O Android abriu a autorização para não restringir a bateria em segundo plano. Permita e toque novamente no botão.');
      setStatus('Aguardando permissão de segundo plano', false);
      return;
    }
    const started = await FloatingPanel.start();
    if (started.permissionRequired || !started.started) {
      say('O Android ainda precisa da permissão Exibir sobre outros apps. Conceda e tente novamente.');
      setStatus('Permissão necessária', false);
      return;
    }
    await FloatingPanel.updateStatus({text:'Chess.com será aberto · painel ativo'});
    await FloatingPanel.openChessCom();
    say('Painel ativado e Chess.com aberto. O painel só identifica quando o app está em primeiro plano; não lê partidas nem jogadas.');
    setStatus('Chess.com aberto · painel ativo');
  } catch (error) {
    const message = String(error?.message || error);
    say(message.includes('não está instalado') ? 'Instale o Chess.com e tente novamente.' : 'Não foi possível ativar o painel. Confira as permissões do Android e tente novamente.');
    setStatus('Falha ao iniciar', false);
    console.error(error);
  }
}
async function stopFloatingPanel() {
  try { await FloatingPanel.stop(); say('Painel flutuante fechado.'); }
  catch (error) { say('Não foi possível fechar o painel nesta execução.'); }
}
$('launch-chess').onclick=activateChessCom;
$('floating-stop').onclick=stopFloatingPanel;
function updateFloatingStatus(text) {
  FloatingPanel.updateStatus({text}).catch(()=>{});
}

$('play-best').onclick=applyBestMove;
$('flip-board').onclick=()=>{flipped=!flipped;renderBoard();};
$('new-game').onclick=()=>{stopAuto();game.reset();selected=null;legal=[];lastFromTo=null;renderBoard();$('depth-readout').textContent='—';$('eval-readout').textContent='—';$('best-move').textContent='—';say('Nova partida! Vamos construir uma boa posição.');};
$('undo').onclick=()=>{game.undo();lastFromTo=null;renderBoard();analyze();};
$('copy-pgn').onclick=async()=>{await navigator.clipboard.writeText(game.pgn());say('PGN copiado.');};
$('load-fen').onclick=()=>{try{game.load($('fen-input').value.trim());lastFromTo=null;renderBoard();analyze();say('Posição carregada. Vamos estudá-la.');}catch{say('Essa FEN parece inválida. Confira o texto e tente novamente.');}};
let pgnCancelled = false;
$('pgn-file').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  $('pgn-input').value = await file.text();
});
function analyzePgnGame() {
  const raw = $('pgn-input').value.trim();
  if (!raw) { $('pgn-progress').textContent='Cole ou selecione um arquivo PGN primeiro.'; return; }
  if (!engine || !engineReady) { $('pgn-progress').textContent='Aguardando o Stockfish ficar pronto.'; return; }
  const replay = new Chess();
  try { replay.loadPgn(raw); } catch (error) { $('pgn-progress').textContent='PGN inválido: '+error.message; return; }
  const moves = replay.history({ verbose: true });
  if (!moves.length) { $('pgn-progress').textContent='O PGN não contém lances para analisar.'; return; }
  const source = new Chess(), positions = [];
  for (const move of moves) {
    const beforeFen = source.fen();
    const played = source.move(move);
    positions.push({beforeFen, afterFen:source.fen(), played, moveNumber:Math.floor(positions.length/2)+1});
  }
  const rows = [];
  pgnCancelled = false;
  $('pgn-results').innerHTML = '';
  $('pgn-progress').textContent = 'Preparando '+positions.length+' lances…';
  const parseScore = (line) => {
    const m=line.match(/score (cp|mate) (-?\d+)/);
    if(!m)return null;
    const value=m[1]==='mate'?Math.sign(Number(m[2])||1)*1000:Number(m[2]);
    return value;
  };
  const whiteScore = (fen, score) => {
    const turn=fen.split(/\s+/)[1];
    return turn==='w'?score:-score;
  };
  const classify = (loss, playedBest) => {
    if (playedBest && loss <= 8) return ['Melhor','best'];
    if (loss <= 20) return ['Excelente','excellent'];
    if (loss <= 45) return ['Boa','good'];
    if (loss <= 90) return ['Imprecisão','inaccuracy'];
    if (loss <= 180) return ['Erro','mistake'];
    return ['Bobeira','blunder'];
  };
  const runPosition = (index) => {
    if (pgnCancelled) { $('pgn-progress').textContent='Análise interrompida.'; return; }
    if (index >= positions.length) {
      const counts=rows.reduce((a,r)=>(a[r.kind]=(a[r.kind]||0)+1,a),{});
      $('pgn-progress').textContent='Concluído: '+rows.length+' lances avaliados · '+(counts.best||0)+' melhores · '+(counts.blunder||0)+' bobeiras.';
      $('pgn-results').innerHTML = rows.map(r=>'<div class="pgn-row"><b>'+r.number+' '+r.san+'</b><span>'+r.eval+'</span><div><span class="move-quality '+r.kind+'">'+r.badge+'</span> <span class="eval-delta">perda: '+r.loss.toFixed(2)+'</span></div><small>Melhor: '+r.best+'</small></div>').join('');
      return;
    }
    const p=positions[index], mover=p.played.color;
    let beforeScore=null, afterScore=null, bestUci='—', phase='before';
    const listener=(message)=>{
      const line=String(message);
      const score=parseScore(line);
      if(score!==null){if(phase==='before')beforeScore=score;else afterScore=score;}
      const best=line.match(/^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)/);
      if(!best)return;
      if(phase==='before'){
        bestUci=best[1]; phase='after';
        engine.postMessage('position fen '+p.afterFen);
        engine.postMessage('go depth '+Math.min(depth,18));
        return;
      }
      engineListeners.delete(listener);
      const beforeWhite=whiteScore(p.beforeFen,beforeScore??0);
      const afterWhite=whiteScore(p.afterFen,afterScore??0);
      const moverSign=mover==='w'?1:-1;
      const loss=Math.max(0,(beforeWhite-afterWhite)*moverSign/100);
      const playedUci=p.played.from+p.played.to+(p.played.promotion||'');
      const [badge,kind]=classify(loss,playedUci===bestUci);
      rows.push({number:p.moveNumber+(mover==='w'?'.':'…'),san:p.played.san,eval:(afterWhite/100).toFixed(2),best:bestUci,loss,badge,kind});
      $('pgn-progress').textContent='Analisando lance '+(index+1)+' de '+positions.length+'…';
      $('pgn-results').innerHTML=rows.map(r=>'<div class="pgn-row"><b>'+r.number+' '+r.san+'</b><span>'+r.eval+'</span><div><span class="move-quality '+r.kind+'">'+r.badge+'</span> <span class="eval-delta">perda: '+r.loss.toFixed(2)+'</span></div><small>Melhor: '+r.best+'</small></div>').join('');
      runPosition(index+1);
    };
    engineListeners.add(listener);
    engine.postMessage('stop');
    engine.postMessage('position fen '+p.beforeFen);
    engine.postMessage('go depth '+Math.min(depth,18));
  };
  runPosition(0);
}
$('analyze-pgn').onclick=analyzePgnGame;
$('stop-pgn').onclick=()=>{pgnCancelled=true;if(engine)engine.postMessage('stop');};

$('depth').oninput=e=>{$('depth-value').textContent=e.target.value;};
$('elo').oninput=e=>{$('elo-value').textContent=e.target.value;};
$('threads').onchange=e=>$('threads-value').textContent=e.target.value;
$('hash').onchange=e=>$('hash-value').textContent=e.target.value;
$('apply-engine').onclick=()=>{
  depth=Number($('depth').value);elo=Number($('elo').value);threads=Number($('threads').value);hash=Number($('hash').value);
  if(engine&&engineReady){/* Lite mobile engine intentionally runs on one thread. */engine.postMessage('setoption name Hash value '+hash);engine.postMessage('stop');engine.postMessage('setoption name UCI_LimitStrength value true');engine.postMessage('setoption name UCI_Elo value '+elo);engine.postMessage('isready');}
  say('Configurações aplicadas. Elo é apenas uma aproximação de força.');
};
document.querySelectorAll('[data-rhythm]').forEach(b=>b.onclick=()=>{rhythm=b.dataset.rhythm;document.querySelectorAll('[data-rhythm]').forEach(x=>x.classList.toggle('active',x===b));});
$('pace').oninput=e=>{$('pace-value').textContent=['Muito rápido','Rápido','Balanceado','Pensativo','Bem pensativo'][Number(e.target.value)-1];};
function nextDelay() {
  const pace=Number($('pace').value);
  const base=[700,1300,2200,3400,5000][pace-1];
  if(rhythm==='instant') return 180;
  if(rhythm==='natural') return base*(0.8+Math.random()*0.5);
  return base*(0.65+Math.random()*1.1)+(Math.random()<0.18?1800:0);
}
function startAuto() {
  if(autoRunning)return;
  autoRunning=true;$('auto-state').textContent='ATIVO';$('auto-toggle').textContent='Auto: ON';say('Vou pensar entre os lances. A reprodução acontece só neste tabuleiro.');
  const tick=()=>{
    if(!autoRunning||game.isGameOver()){stopAuto();return;}
    if(!engine||!engineReady){stopAuto();say('Stockfish ainda não está pronto.');return;}
    engine.postMessage('position fen '+game.fen());
    const handler=(message)=>{
      const m=String(message).match(/^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)/);
      if(!m)return;
      engineListeners.delete(handler);
      if(!autoRunning)return;
      const u=m[1];
      try{const move=game.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});lastFromTo=[move.from,move.to];renderBoard();say('Joguei '+move.san+'. Agora vou avaliar a resposta.');autoTimer=setTimeout(tick,nextDelay());}catch{stopAuto();}
    };
    engineListeners.add(handler);
    engine.postMessage('go depth '+depth);
  };
  autoTimer=setTimeout(tick,nextDelay());
}
function stopAuto(){autoRunning=false;clearTimeout(autoTimer);engineListeners.clear();if(engine)engine.postMessage('stop');$('auto-state').textContent='DESLIGADO';$('auto-toggle').textContent='Auto: OFF';}
$('start-auto').onclick=startAuto;$('stop-auto').onclick=stopAuto;$('auto-toggle').onclick=()=>autoRunning?stopAuto():startAuto();
$('hide-arrows').onchange=e=>board.classList.toggle('hide-arrows',e.target.checked);
$('hide-eval').onchange=e=>document.querySelector('.status-line').classList.toggle('clean-hidden',e.target.checked);
$('record-mode').onchange=e=>document.body.classList.toggle('record-mode',e.target.checked);
$('coordinates').onchange=renderBoard;
$('minimize').onclick=()=>document.querySelector('.panel').classList.toggle('minimized');

async function updateNativePanel(status, detail) {
  try { await FloatingPanel.updatePanelResult({status, detail}); }
  catch (error) { console.warn('Não foi possível atualizar o painel:', error); }
}
function panelEngineOption(name, value) {
  if (engine && engineReady) engine.postMessage('setoption name '+name+' value '+value);
}
function analyzeFenFromPanel(fen) {
  if (!fen) { updateNativePanel('FEN vazia','Cole uma FEN no painel flutuante.'); return; }
  const position = new Chess();
  try { position.load(fen); }
  catch { updateNativePanel('FEN inválida','Confira os seis campos da FEN e tente novamente.'); return; }
  if (!engine || !engineReady) { updateNativePanel('Stockfish carregando','Aguarde alguns segundos e tente novamente.'); return; }
  panelRequestActive = true;
  let evalText = 'sem avaliação', depthText = String(depth);
  updateNativePanel('Analisando posição…','Stockfish está calculando o melhor lance. A seta aparecerá no tabuleiro do ChessBuddy.');
  const listener = (message) => {
    const line = String(message);
    const score = line.match(/score (cp|mate) (-?\\d+)/);
    if (score) evalText = score[1] === 'mate' ? 'Mate '+score[2] : (Number(score[2])/100).toFixed(2);
    const d = line.match(/\\bdepth (\\d+)/); if (d) depthText=d[1];
    const best = line.match(/^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)/);
    if (best) {
      engineListeners.delete(listener); panelRequestActive = false;
      const uci = best[1], from = uci.slice(0,2), to = uci.slice(2,4);
      const moving = position.get(from);
      const pieceNames = {p:'peão',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'};
      const colorName = moving?.color === 'w' ? 'branco' : 'preto';
      const pieceName = moving ? pieceNames[moving.type] : 'peça';
      try {
        game.load(fen);
        bestMove = uci;
        selected = null; legal = []; lastFromTo = null;
        renderBoard();
        $('best-move').textContent = uci;
        $('eval-readout').textContent = evalText;
        $('depth-readout').textContent = depthText;
      } catch (error) {
        console.warn('Não foi possível espelhar a FEN no tabuleiro local:', error);
      }
      const promotion = uci.length > 4 ? ' · promoção para '+({q:'dama',r:'torre',b:'bispo',n:'cavalo'}[uci[4]]||uci[4]) : '';
      const detail = 'SETA: '+from+' → '+to+' · Mover: '+pieceName+' '+colorName+promotion+' · Avaliação: '+evalText+' · Profundidade: '+depthText+'. A seta está desenhada no tabuleiro do ChessBuddy.';
      updateNativePanel('Melhor lance: '+from+' → '+to,detail);
      say('Stockfish recomenda '+pieceName+' '+colorName+': '+from+' → '+to+'. A seta está no tabuleiro do ChessBuddy.');
    }
  };
  engineListeners.add(listener);
  engine.postMessage('stop'); engine.postMessage('position fen '+fen); engine.postMessage('go depth '+depth);
}
function analyzePgnFromPanel(raw) {
  if (!raw) { updateNativePanel('PGN vazio','Cole uma partida concluída no campo PGN.'); return; }
  if (!engine || !engineReady) { updateNativePanel('Stockfish carregando','Aguarde o motor iniciar e tente novamente.'); return; }
  const replay = new Chess();
  try { replay.loadPgn(raw); } catch (e) { updateNativePanel('PGN inválido',String(e.message||e)); return; }
  const moves = replay.history({verbose:true});
  if (!moves.length) { updateNativePanel('PGN sem lances','O texto não contém movimentos para analisar.'); return; }
  const source = new Chess(), rows = [];
  panelRequestActive = true;
  updateNativePanel('Analisando PGN…','0 de '+moves.length+' lances avaliados.');
  const next = (i) => {
    if (i >= moves.length) {
      panelRequestActive = false;
      const different = rows.filter(x=>x.best !== x.playedUci).length;
      const sample = rows.slice(0,8).map(x=>x.n+'. '+x.played+' → '+x.best+' ('+x.eval+')').join(' | ');
      updateNativePanel('PGN concluído',rows.length+' posições analisadas · '+different+' lances diferem da primeira escolha do motor. '+sample);
      return;
    }
    const fen = source.fen(), played = source.move(moves[i].san);
    let evalText='—';
    const listener = (message) => {
      const line=String(message), score=line.match(/score (cp|mate) (-?\d+)/);
      if(score) evalText=score[1]==='mate'?'M'+score[2]:(Number(score[2])/100).toFixed(2);
      const best=line.match(/^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)/);
      if(!best)return;
      engineListeners.delete(listener);
      rows.push({n:Math.ceil((i+1)/2),played:played.san,playedUci:played.from+played.to+(played.promotion||''),best:best[1],eval:evalText});
      updateNativePanel('Analisando PGN…',(i+1)+' de '+moves.length+' posições concluídas.');
      next(i+1);
    };
    engineListeners.add(listener);
    engine.postMessage('stop'); engine.postMessage('position fen '+fen); engine.postMessage('go depth '+Math.min(depth,16));
  };
  next(0);
}
async function registerPanelControls() {
  try {
    await FloatingPanel.addListener('panelAnalyzeFen', e => analyzeFenFromPanel(e.value));
    await FloatingPanel.addListener('panelAnalyzePgn', e => analyzePgnFromPanel(e.value));
    await FloatingPanel.addListener('panelDepth', e => { depth=Math.max(1,Math.min(24,Number(e.value)||12)); $('depth').value=String(depth); $('depth-value').textContent=String(depth); });
    await FloatingPanel.addListener('panelElo', e => { elo=Math.max(400,Math.min(2600,Number(e.value)||1500)); $('elo').value=String(elo); $('elo-value').textContent=String(elo); panelEngineOption('UCI_Elo',elo); });
    await FloatingPanel.addListener('panelHash', e => { hash=Math.max(16,Math.min(256,Number(e.value)||64)); $('hash').value=String(hash); $('hash-value').textContent=String(hash); panelEngineOption('Hash',hash); });
    await FloatingPanel.addListener('panelApplySettings', () => { panelEngineOption('UCI_LimitStrength','true'); panelEngineOption('UCI_Elo',elo); panelEngineOption('Hash',hash); updateNativePanel('Configurações aplicadas','Profundidade: '+depth+' · Elo aproximado: '+elo+' · Hash: '+hash+' MB.'); });
  } catch (error) { console.warn('Controles flutuantes indisponíveis:',error); }
}

renderBoard();
registerPanelControls();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register(new URL('sw.js', document.baseURI)).catch(()=>{});
initEngine();