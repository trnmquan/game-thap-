// redux/reducers/game.js — Toàn bộ trạng thái của một ván Nim.

// Import action type của slice game.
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
// applyMoveToPiles: hàm thuần trong nimAI tính mảng cột mới sau nước đi.
import { applyMove as applyMoveToPiles } from '../../shared/nimAI';

/** Trạng thái rỗng: dùng khi chưa có ván và khi reset. */
export const emptyGame = {
  active: false,     // Có ván đang chơi hay không.
  config: null,      // Cấu hình ván (board, rule, firstTurn, tên/avatar...).
  piles: [],         // Chiều cao các cột hiện tại, ví dụ [3,5,7].
  history: [],       // Mỗi phần tử: { pilesBefore, move, by, pilesAfter } — dùng để undo.
  moves: [],         // Nhật ký rút gọn: { turn, player, col, cutCount, boardAfter } — dùng ở Modal lịch sử.
  turn: 'player',    // Lượt hiện tại: 'player' hoặc 'opponent'.
  winner: null,      // 'player' | 'opponent' | null.
  totalMoves: 0,     // Tổng số nước đã đi.
  startedAt: null,   // Timestamp lúc bắt đầu (tính duration).
  finishedAt: null,  // Timestamp lúc kết thúc.
  hintsUsed: 0,      // Số lượt gợi ý đã dùng (tối đa 2).
  result: null,      // { winner, totalMoves, duration, rule, boardInit } lúc FINISH_GAME.
};

export const GameReducer = (state = emptyGame, action = {}) => {
  switch (action.type) {
    // Tạo ván mới: copy board thành piles, lưu config, lượt đầu lấy từ firstTurn.
    case START_GAME:
      return {
        ...emptyGame,               // Reset mọi field về mặc định trước.
        active: true,
        config: action.payload,
        piles: action.payload.board.slice(), // slice() tránh mutate board gốc trong config.
        turn: action.payload.firstTurn,        // Đã được resolveFirstTurn() ở Home thành player/opponent.
        startedAt: Date.now(),
      };

    // Thực hiện 1 nước đi hợp lệ.
    case APPLY_MOVE: {
      const { move, by } = action.payload; // move={pile,count}; by='player'|'opponent'.
      if (!state.active || state.winner) return state; // Ván không active hoặc đã xong → bỏ qua.
      const before = state.piles.slice();              // Lưu thế cờ trước để undo.
      const after = applyMoveToPiles(before, move);    // Tính thế cờ sau (hàm nimAI trả mảng mới).
      if (after.every((n, i) => n === before[i])) return state; // Nước không đổi gì → bỏ qua.
      // Ghi 1 dòng nhật ký rút gọn cho Modal chi tiết lịch sử.
      const entry = {
        turn: state.totalMoves + 1,
        player: by,
        col: move.pile + 1,   // UI hiển thị cột 1-based.
        cutCount: move.count,
        boardAfter: after.slice(),
      };
      return {
        ...state,
        piles: after,
        // history lưu bản đầy đủ (có pilesBefore) để undo chính xác.
        history: [...state.history, { pilesBefore: before, move, by, pilesAfter: after }],
        moves: [...(state.moves || []), entry],
        turn: state.turn === 'player' ? 'opponent' : 'player', // Đổi lượt.
        totalMoves: state.totalMoves + 1,
        hintsUsed: state.hintsUsed, // Giữ nguyên số gợi ý đã dùng.
      };
    }

    // Hoàn tác nước đi cuối: khôi phục piles, bỏ 1 entry khỏi history và moves.
    case UNDO_MOVE: {
      if (!state.active || state.history.length === 0 || state.winner) return state;
      const history = state.history.slice();
      const last = history.pop();              // Entry cuối cùng bị lấy ra.
      const moves = (state.moves || []).slice();
      moves.pop();                             // Đồng bộ nhật ký với history.
      return {
        ...state,
        piles: last.pilesBefore.slice(),       // Về thế cờ trước nước đó.
        history,
        moves,
        turn: last.by,                         // Trả lượt cho chính người đã đi nước đó.
        totalMoves: Math.max(0, state.totalMoves - 1),
      };
    }

    // Đổi lượt thủ công (action được định nghĩa nhưng UI hiện không gọi).
    case SET_TURN:
      return { ...state, turn: action.payload };

    // Kết thúc ván: active=false nhưng giữ piles/winner để GameComponent hiện modal.
    case FINISH_GAME:
      return {
        ...state,
        active: false,
        winner: action.payload.winner,
        result: action.payload,
        finishedAt: Date.now(),
      };

    // Dùng gợi ý: tăng hintsUsed nhưng chặn tối đa 2.
    case USE_HINT:
      return { ...state, hintsUsed: Math.min(2, state.hintsUsed + 1) };

    // Reset về trạng thái rỗng (về Home / đổi thiết lập).
    case RESET_GAME:
      return { ...emptyGame };

    // Khôi phục ván cũ từ persisted state: điền moves=[] nếu state cũ thiếu field này.
    case RESTORE_GAME: {
      const payload = action.payload || {};
      return { ...emptyGame, ...payload, moves: payload.moves || [] };
    }

    default:
      return state;
  }
};

export default GameReducer;
