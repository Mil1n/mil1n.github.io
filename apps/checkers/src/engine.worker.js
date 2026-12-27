importScripts('checkers.js');

self.onmessage = (event) => {
  const { board, color, depth, style } = event.data;
  self.postMessage({ moves: bestMoves(board, color, depth, style, 3, 3000) });
};
