/**
 * shared/nimAI.js
 * Thuật toán Nim / Misère Nim tách riêng, thuần JavaScript, dễ test.
 * Một "nước đi" được biểu diễn là { pile: index, count: số đĩa bị lấy }.
 * Người gọi tự quy đổi count thành disk cụ thể trên bàn chơi.
 */

export function totalDisks(piles) {
  return piles.reduce((sum, n) => sum + n, 0);
}

export function clonePiles(piles) {
  return piles.slice();
}

export function isValidMove(piles, move) {
  return (
    move &&
    Number.isInteger(move.pile) &&
    move.pile >= 0 &&
    move.pile < piles.length &&
    Number.isInteger(move.count) &&
    move.count >= 1 &&
    move.count <= piles[move.pile]
  );
}

export function applyMove(piles, move) {
  if (!isValidMove(piles, move)) return clonePiles(piles);
  const next = clonePiles(piles);
  next[move.pile] -= move.count;
  return next;
}

/** Tất cả nước đi hợp lệ từ thế trạng hiện tại. */
export function getAllMoves(piles) {
  const moves = [];
  for (let i = 0; i < piles.length; i += 1) {
    for (let count = 1; count <= piles[i]; count += 1) {
      moves.push({ pile: i, count });
    }
  }
  return moves;
}

export function randomMove(piles, rng) {
  const moves = getAllMoves(piles);
  if (moves.length === 0) return null;
  const random = rng || Math.random;
  return moves[Math.floor(random() * moves.length)];
}

export function nimSum(piles) {
  return piles.reduce((acc, n) => acc ^ n, 0);
}

/**
 * Đánh giá thế bàn: true nếu người ĐANG tới lượt đi ở thế THẮNG
 * (áp dụng đúng ngoại lệ cuối ván của Misère).
 */
export function isWinningPosition(piles, rule = 'misere') {
  const remaining = piles.filter((n) => n > 0);
  if (remaining.length === 0) return false; // không còn đĩa: người tới lượt đã thua
  if (rule === 'normal') return nimSum(piles) !== 0;
  // Misère
  if (isEndgameAllSingles(piles)) {
    const ones = piles.filter((n) => n === 1).length;
    return ones % 2 === 0; // để lại số lẻ cột 1-đĩa là thế thắng
  }
  return nimSum(piles) !== 0;
}

/** Đúng khi sau nước đi mọi cột còn lại đều có <= 1 đĩa (giai đoạn cuối Misère). */
export function isEndgameAllSingles(piles) {
  return piles.every((n) => n <= 1);
}

/**
 * Misère: trong giai đoạn "mọi cột <= 1", thế thắng là để lại SỐ LẺ
 * cột có đúng 1 đĩa. Vì tổng đĩa tăng/giảm đúng 1 mỗi nước, ta chọn
 * nước đi thỏa điều kiện đó; nếu không có (hiếm) lấy random.
 */
function filterMisereEndgameMoves(piles, moves) {
  const candidate = moves.filter((move) => {
    const next = applyMove(piles, move);
    const ones = next.filter((n) => n === 1).length;
    return ones % 2 === 1;
  });
  return candidate.length > 0
    ? candidate[Math.floor(random() * candidate.length)]
    : moves.reduce((best, m) => (m.count > best.count ? m : best), moves[0]);
}

/**
 * Trả về nước đi tối ưu cho `rule` ('misere' | 'normal').
 * Nếu đang ở thế thua (không có nước thắng), trả về nước ngẫu nhiên.
 */
export function getOptimalMove(piles, rule, rng) {
  const moves = getAllMoves(piles);
  if (moves.length === 0) return null;
  const random = rng || Math.random;

  if (rule === 'misere') {
    // Trước hết: nếu nước đi này đưa toàn bộ các cột về <= 1, áp dụng
    // ngoại lệ cuối ván thay vì ép nimSum = 0.
    const endgameMoves = moves.filter((move) =>
      isEndgameAllSingles(applyMove(piles, move))
    );
    if (endgameMoves.length > 0) {
      const good = filterMisereEndgameMoves(piles, endgameMoves);
      return good[Math.floor(random() * good.length)];
    }

    // Giai đoạn giữa: vẫn đưa nimSum về 0.
    const zeroMoves = moves.filter(
      (move) => nimSum(applyMove(piles, move)) === 0
    );
    if (zeroMoves.length > 0) {
      return zeroMoves[Math.floor(random() * zeroMoves.length)];
    }
    return moves[Math.floor(random() * moves.length)];
  }

  // Normal play: đưa nimSum về 0; thua thế thì random.
  const zeroMoves = moves.filter(
    (move) => nimSum(applyMove(piles, move)) === 0
  );
  if (zeroMoves.length > 0) {
    return zeroMoves[Math.floor(random() * zeroMoves.length)];
  }
  return moves[Math.floor(random() * moves.length)];
}

/**
 * Độ khó:
 *  easy   = luôn random
 *  medium = 50% random / 50% tối ưu
 *  hard   = luôn tối ưu
 */
export function getBotMove(piles, rule, difficulty, rng) {
  const random = rng || Math.random;
  if (difficulty === 'easy') return randomMove(piles, random);
  if (difficulty === 'medium' && random() < 0.5) {
    return randomMove(piles, random);
  }
  return getOptimalMove(piles, rule, random);
}

/** Dùng cho nút Gợi ý: cùng hàm XOR với Bot, trả về { pile, count }. */
export function getHint(piles, rule) {
  return getOptimalMove(piles, rule);
}

/**
 * Chọn người đi trước: 'player' | 'opponent' | 'random'.
 * Trả về 'player' hoặc 'opponent'.
 */
export function resolveFirstTurn(firstTurn, rng) {
  if (firstTurn === 'opponent') return 'opponent';
  if (firstTurn === 'random') {
    const random = rng || Math.random;
    return random() < 0.5 ? 'player' : 'opponent';
  }
  return 'player';
}

/** Tạo bộ cột ngẫu nhiên: 3 cột, mỗi cột 2..8 đĩa. */
export function randomBoard(rng) {
  const random = rng || Math.random;
  return Array.from({ length: 3 }, () => 2 + Math.floor(random() * 7));
}

/** Bộ cột có sẵn. Trả về mảng mới để tránh mutate hằng số. */
export const BOARD_PRESETS = {
  classic: [3, 5, 7],
  quick: [1, 3, 5],
  tense: [4, 6, 8],
};

export function getBoardFromPreset(key, rng) {
  if (key === 'random') return randomBoard(rng);
  return clonePiles(BOARD_PRESETS[key] || BOARD_PRESETS.classic);
}
