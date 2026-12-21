/**
 * shared/nimAI.js
 * Thuật toán Nim / Misère Nim tách riêng, thuần JavaScript, dễ test.
 * Một "nước đi" được biểu diễn là { pile: chỉ số cột, count: số đĩa bị lấy }.
 * Người gọi tự quy đổi count thành disk cụ thể trên bàn chơi.
 */

/** Tổng số đĩa còn lại trên bàn. */
export function totalDisks(piles) {
  return piles.reduce((sum, n) => sum + n, 0);
}

/** Copy mảng cột (tránh mutate mảng gốc). */
export function clonePiles(piles) {
  return piles.slice();
}

/** Kiểm tra nước đi hợp lệ: cột tồn tại, count nguyên, 1 <= count <= chiều cao cột. */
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

/** Áp dụng nước đi: trả MẢNG MỚI, không đổi piles truyền vào. */
export function applyMove(piles, move) {
  if (!isValidMove(piles, move)) return clonePiles(piles); // Nước sai → trả bản copy nguyên vẹn.
  const next = clonePiles(piles);
  next[move.pile] -= move.count;
  return next;
}

/** Liệt kê mọi nước đi hợp lệ: mỗi cột có thể lấy 1..chiều cao đĩa. */
export function getAllMoves(piles) {
  const moves = [];
  for (let i = 0; i < piles.length; i += 1) {
    for (let count = 1; count <= piles[i]; count += 1) {
      moves.push({ pile: i, count });
    }
  }
  return moves;
}

/** Chọn ngẫu nhiên 1 nước trong các nước hợp lệ (rng truyền vào để test). */
export function randomMove(piles, rng) {
  const moves = getAllMoves(piles);
  if (moves.length === 0) return null;         // Hết đĩa → không còn nước đi.
  const random = rng || Math.random;
  return moves[Math.floor(random() * moves.length)];
}

/** Nim-sum = XOR của tất cả chiều cao cột. */
export function nimSum(piles) {
  return piles.reduce((acc, n) => acc ^ n, 0);
}

/**
 * Đánh giá thế bàn: true nếu người ĐANG TỚI LƯỢT ĐI đang ở thế THẮNG.
 * (Áp dụng đúng ngoại lệ cuối ván của Misère.)
 */
export function isWinningPosition(piles, rule = 'misere') {
  const remaining = piles.filter((n) => n > 0);
  if (remaining.length === 0) return false;    // Hết đĩa: người tới lượt đã thua.
  if (rule === 'normal') return nimSum(piles) !== 0; // Normal: XOR khác 0 là thắng.
  // Misère:
  if (isEndgameAllSingles(piles)) {
    const ones = piles.filter((n) => n === 1).length;
    return ones % 2 === 0; // Số cột 1-đĩa chẵn → người tới lượt thắng (phải để lại số lẻ cho đối thủ).
  }
  return nimSum(piles) !== 0; // Giữa ván Misère chơi như Normal.
}

/** Đúng khi mọi cột còn lại đều có <= 1 đĩa (giai đoạn cuối của Misère). */
export function isEndgameAllSingles(piles) {
  return piles.every((n) => n <= 1);
}

/**
 * Misère cuối ván: chọn nước để lại SỐ LẺ cột có đúng 1 đĩa cho đối thủ.
 * Nếu không có nước thỏa điều kiện (hiếm), lấy nước cắt nhiều đĩa nhất.
 */
function filterMisereEndgameMoves(piles, moves) {
  const candidate = moves.filter((move) => {
    const next = applyMove(piles, move);
    const ones = next.filter((n) => n === 1).length;
    return ones % 2 === 1;
  });
    return candidate.length > 0
      // LƯU Ý: code gốc dùng `random()` ở đây (biến không được định nghĩa trong scope này).
      // Giữ nguyên để không đổi logic; xem PHAN_TICH_DU_AN.md mục 7.
      ? candidate[Math.floor(random() * candidate.length)]
    : moves.reduce((best, m) => (m.count > best.count ? m : best), moves[0]);
}

/**
 * Trả về nước đi tối ưu cho rule 'misere' | 'normal'.
 * Nếu đang ở thế thua (không có nước thắng) → trả nước ngẫu nhiên.
 */
export function getOptimalMove(piles, rule, rng) {
  const moves = getAllMoves(piles);
  if (moves.length === 0) return null;
  const random = rng || Math.random;

  if (rule === 'misere') {
    // Ưu tiên: nước đưa toàn bộ cột về <= 1 → áp dụng ngoại lệ cuối ván.
    const endgameMoves = moves.filter((move) =>
      isEndgameAllSingles(applyMove(piles, move))
    );
    if (endgameMoves.length > 0) {
      const good = filterMisereEndgameMoves(piles, endgameMoves);
      return good[Math.floor(random() * good.length)];
    }

    // Giữa ván: đưa nim-sum về 0 như Normal.
    const zeroMoves = moves.filter(
      (move) => nimSum(applyMove(piles, move)) === 0
    );
    if (zeroMoves.length > 0) {
      return zeroMoves[Math.floor(random() * zeroMoves.length)];
    }
    return moves[Math.floor(random() * moves.length)]; // Thế thua → random.
  }

  // Normal play: đưa nim-sum về 0; không được thì random.
  const zeroMoves = moves.filter(
    (move) => nimSum(applyMove(piles, move)) === 0
  );
  if (zeroMoves.length > 0) {
    return zeroMoves[Math.floor(random() * zeroMoves.length)];
  }
  return moves[Math.floor(random() * moves.length)];
}

/**
 * Độ khó Bot:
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

/** Nút Gợi ý: dùng chung hàm XOR với Bot hard, trả { pile, count }. */
export function getHint(piles, rule) {
  return getOptimalMove(piles, rule);
}

/**
 * Chọn người đi trước: 'player' | 'opponent' | 'random'.
 * Luôn trả 'player' hoặc 'opponent' để reducer dùng trực tiếp.
 */
export function resolveFirstTurn(firstTurn, rng) {
  if (firstTurn === 'opponent') return 'opponent';
  if (firstTurn === 'random') {
    const random = rng || Math.random;
    return random() < 0.5 ? 'player' : 'opponent';
  }
  return 'player'; // Mặc định (bao gồm cả firstTurn='player').
}

/** Tạo bộ cột ngẫu nhiên: 3 cột, mỗi cột từ 2 đến 8 đĩa. */
export function randomBoard(rng) {
  const random = rng || Math.random;
  return Array.from({ length: 3 }, () => 2 + Math.floor(random() * 7));
}

/** Bộ cột có sẵn; getBoardFromPreset luôn trả MẢNG MỚI để tránh mutate hằng số. */
export const BOARD_PRESETS = {
  classic: [3, 5, 7],
  quick: [1, 3, 5],
  tense: [4, 6, 8],
};

export function getBoardFromPreset(key, rng) {
  if (key === 'random') return randomBoard(rng);
  return clonePiles(BOARD_PRESETS[key] || BOARD_PRESETS.classic); // Fallback classic.
}
