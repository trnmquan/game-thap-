// redux/reducers/game.js
import {
  START_GAME,
  APPLY_MOVE,
  UNDO_MOVE,
  SET_TURN,
  FINISH_GAME,
  USE_HINT,
  RESET_GAME,
  RESTORE_GAME,
} from '../ActionTypes';
import { applyMove as applyMoveToPiles } from '../../shared/nimAI';

export const emptyGame = {
  active: false,
  config: null,
  piles: [],
  history: [], // mỗi phần tử: { pilesBefore, move, by, pilesAfter }
  moves: [],   // nhật ký rút gọn: { turn, player, col, cutCount, boardAfter }
  turn: 'player',
  winner: null,
  totalMoves: 0,
  startedAt: null,
  finishedAt: null,
  hintsUsed: 0,
  result: null,
};

export const GameReducer = (state = emptyGame, action = {}) => {
  switch (action.type) {
    case START_GAME:
      return {
        ...emptyGame,
        active: true,
        config: action.payload,
        piles: action.payload.board.slice(),
        turn: action.payload.firstTurn,
        startedAt: Date.now(),
      };

    case APPLY_MOVE: {
      const { move, by } = action.payload;
      if (!state.active || state.winner) return state;
      const before = state.piles.slice();
      const after = applyMoveToPiles(before, move);
      if (after.every((n, i) => n === before[i])) return state;
      const entry = {
        turn: state.totalMoves + 1,
        player: by,
        col: move.pile + 1,
        cutCount: move.count,
        boardAfter: after.slice(),
      };
      return {
        ...state,
        piles: after,
        history: [...state.history, { pilesBefore: before, move, by, pilesAfter: after }],
        moves: [...(state.moves || []), entry],
        turn: state.turn === 'player' ? 'opponent' : 'player',
        totalMoves: state.totalMoves + 1,
        hintsUsed: state.hintsUsed,
      };
    }

    case UNDO_MOVE: {
      if (!state.active || state.history.length === 0 || state.winner) return state;
      const history = state.history.slice();
      const last = history.pop();
      const moves = (state.moves || []).slice();
      moves.pop(); // đồng bộ nhật ký với history
      return {
        ...state,
        piles: last.pilesBefore.slice(),
        history,
        moves,
        turn: last.by, // trả lượt cho người đã đi nước đó
        totalMoves: Math.max(0, state.totalMoves - 1),
      };
    }

    case SET_TURN:
      return { ...state, turn: action.payload };

    case FINISH_GAME:
      return {
        ...state,
        active: false,
        winner: action.payload.winner,
        result: action.payload,
        finishedAt: Date.now(),
      };

    case USE_HINT:
      return { ...state, hintsUsed: Math.min(2, state.hintsUsed + 1) };

    case RESET_GAME:
      return { ...emptyGame };

    case RESTORE_GAME: {
      const payload = action.payload || {};
      return { ...emptyGame, ...payload, moves: payload.moves || [] };
    }

    default:
      return state;
  }
};

export default GameReducer;
