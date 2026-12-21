/**
 * redux/ActionCreators.js
 * Chứa action creator thuần và thunk. Dùng Fetch API gọi json-server.
 * Mock auth: KHÔNG BAO GIỜ lưu password vào Redux/AsyncStorage —
 * sanitizeUser() được gọi trước mọi LOGIN_SUCCESS / REGISTER_SUCCESS.
 */
import { API } from '../shared/baseUrl';   // URL API (users, matches) chọn theo API_MODE.
import { getAvatar } from '../shared/avatars'; // Chuẩn hóa avatar: ảnh hợp lệ hoặc emoji fallback.
// Import tất cả action type cần thiết.
import {
  LOGIN_REQUEST,
  LOGIN_SUCCESS,
  LOGIN_FAILURE,
  REGISTER_REQUEST,
  REGISTER_SUCCESS,
  REGISTER_FAILURE,
  LOGIN_GUEST,
  LOGOUT,
  RESTORE_SESSION,
  UPDATE_PROFILE_REQUEST,
  UPDATE_PROFILE_SUCCESS,
  UPDATE_PROFILE_FAILURE,
  FETCH_MATCHES_REQUEST,
  FETCH_MATCHES_SUCCESS,
  FETCH_MATCHES_FAILURE,
  ADD_MATCH,
  DELETE_MATCH_REQUEST,
  DELETE_MATCH_SUCCESS,
  DELETE_MATCH_FAILURE,
  START_GAME,
  APPLY_MOVE,
  UNDO_MOVE,
  SET_TURN,
  FINISH_GAME,
  USE_HINT,
  RESET_GAME,
  RESTORE_GAME,
  TOGGLE_DARK_MODE,
  SET_DARK_MODE,
  TOGGLE_TIMER,
  SET_REMEMBER_ME,
  SET_PLAYER2_AVATAR,
  ADD_RECENT_OPPONENT,
} from './ActionTypes';

/* ------------------------------------------------------------------ */
/* Helper                                                              */
/* ------------------------------------------------------------------ */

/** Loại bỏ password khỏi object user trước khi đưa vào store/Storage. */
export function sanitizeUser(user) {
  if (!user) return null;
  const { password, ...safe } = user; // Destructuring: bỏ password, giữ phần còn lại.
  return {
    ...safe,
    avatar: getAvatar(safe.avatar, '🙂'), // Avatar phải là ảnh hợp lệ hoặc emoji có trong AVATARS.
    isGuest: Boolean(safe.isGuest),      // Đảm bảo là boolean.
  };
}

/** Parse JSON an toàn: nếu response không phải JSON thì trả null thay vì throw. */
async function safeJson(response) {
  try {
    return await response.json();
  } catch (e) {
    return null;
  }
}

/** Chuẩn hóa thông báo lỗi mạng cho người dùng dễ hiểu. */
function networkError(err, fallback = 'Không thể kết nối máy chủ. Kiểm tra IP LAN / Render và thử lại.') {
  if (err && err.message === 'NETWORK_ERROR') return fallback;
  return (err && err.message) || fallback;
}

/* ------------------------------------------------------------------ */
/* Auth actions                                                        */
/* ------------------------------------------------------------------ */

// Action thuần: guest / logout / restore session / remember me.
export const loginGuest = () => ({ type: LOGIN_GUEST });
export const logout = () => ({ type: LOGOUT });
export const restoreSession = (user) => ({ type: RESTORE_SESSION, payload: sanitizeUser(user) });
export const setRememberMe = (value) => ({ type: SET_REMEMBER_ME, payload: value });

/** Thunk đăng nhập: GET /users?username=...&password=... (mock auth, password plaintext). */
export const login = (username, password) => async (dispatch) => {
  dispatch({ type: LOGIN_REQUEST }); // Báo loading.
  try {
    const qs = `?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`;
    const response = await fetch(`${API.users}${qs}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error('NETWORK_ERROR');
    const users = await safeJson(response);
    if (!Array.isArray(users)) throw new Error('NETWORK_ERROR');
    if (users.length === 0) {
      // Không tìm thấy user → sai credentials.
      dispatch({ type: LOGIN_FAILURE, payload: 'Sai tên đăng nhập hoặc mật khẩu.' });
      return { ok: false, errMess: 'Sai tên đăng nhập hoặc mật khẩu.' };
    }
    const user = sanitizeUser(users[0]); // ⚠ Loại password TRƯỚC khi dispatch.
    dispatch({ type: LOGIN_SUCCESS, payload: user });
    return { ok: true, user };
  } catch (err) {
    const errMess = networkError(err);
    dispatch({ type: LOGIN_FAILURE, payload: errMess });
    return { ok: false, errMess };
  }
};

/** Thunk đăng ký: kiểm tra trùng username rồi POST /users. */
export const register = (data) => async (dispatch) => {
  dispatch({ type: REGISTER_REQUEST });
  try {
    // Bước 1: kiểm tra username đã tồn tại chưa.
    const check = await fetch(`${API.users}?username=${encodeURIComponent(data.username)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!check.ok) throw new Error('NETWORK_ERROR');
    const duplicated = await safeJson(check);
    if (Array.isArray(duplicated) && duplicated.length > 0) {
      const errMess = 'Tên đăng nhập đã tồn tại. Hãy chọn tên khác.';
      dispatch({ type: REGISTER_FAILURE, payload: errMess });
      return { ok: false, errMess };
    }

    // Bước 2: tạo user mới (password chỉ tồn tại trong request gửi lên server).
    const newUser = {
      username: data.username,
      password: data.password,
      displayName: data.displayName || data.username,
      avatar: data.avatar || '🙂',
      createdAt: new Date().toISOString(),
    };
    const created = await fetch(API.users, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(newUser),
    });
    if (!created.ok) throw new Error('NETWORK_ERROR');
    const saved = await safeJson(created);
    const user = sanitizeUser(saved || newUser); // ⚠ Loại password trước khi đưa vào store.
    dispatch({ type: REGISTER_SUCCESS, payload: user });
    return { ok: true, user };
  } catch (err) {
    const errMess = networkError(err);
    dispatch({ type: REGISTER_FAILURE, payload: errMess });
    return { ok: false, errMess };
  }
};

/** Thunk cập nhật hồ sơ: guest chỉ đổi avatar; user thật PATCH /users/:id. */
export const updateProfile = (id, changes) => async (dispatch, getState) => {
  dispatch({ type: UPDATE_PROFILE_REQUEST });
  const current = getState().auth.currentUser;
  if (!current || current.isGuest) {
    // Guest: giữ displayName 'Khách' để stats/lịch sử không bị lệch.
    const user = sanitizeUser({ ...current, avatar: changes.avatar || current.avatar });
    dispatch({ type: UPDATE_PROFILE_SUCCESS, payload: user });
    return { ok: true, user };
  }
  try {
    const response = await fetch(`${API.users}/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        displayName: changes.displayName,
        avatar: changes.avatar,
      }),
    });
    if (!response.ok) throw new Error('NETWORK_ERROR');
    const saved = await safeJson(response);
    // Gộp current + changes + response server để currentUser luôn đầy đủ field.
    const user = sanitizeUser({ ...current, ...changes, ...(saved || {}) });
    dispatch({ type: UPDATE_PROFILE_SUCCESS, payload: user });
    return { ok: true, user };
  } catch (err) {
    const errMess = networkError(err, 'Không cập nhật được hồ sơ. Vui lòng thử lại.');
    dispatch({ type: UPDATE_PROFILE_FAILURE, payload: errMess });
    return { ok: false, errMess };
  }
};

/* ------------------------------------------------------------------ */
/* Matches actions                                                     */
/* ------------------------------------------------------------------ */

/** Thunk tải lịch sử: GET /matches?_sort=createdAt&_order=desc. */
export const fetchMatches = () => async (dispatch) => {
  dispatch({ type: FETCH_MATCHES_REQUEST });
  try {
    const response = await fetch(`${API.matches}?_sort=createdAt&_order=desc`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error('NETWORK_ERROR');
    const matches = await safeJson(response);
    if (!Array.isArray(matches)) throw new Error('NETWORK_ERROR');
    dispatch({ type: FETCH_MATCHES_SUCCESS, payload: matches }); // Reducer sẽ merge local + server.
    return { ok: true, matches };
  } catch (err) {
    const errMess = networkError(err, 'Không tải được lịch sử trận. Kiểm tra kết nối và thử lại.');
    dispatch({ type: FETCH_MATCHES_FAILURE, payload: errMess });
    return { ok: false, errMess };
  }
};

/** Lưu trận đấu: server (nếu có user thật) + LUÔN lưu local để Guest vẫn có lịch sử. */
export const addMatch = (match) => async (dispatch, getState) => {
  const user = getState().auth.currentUser;
  const record = {
    ...match,
    // Id local tạm: timestamp + random để tránh trùng.
    id: match.id || `local-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    player1Id: user && !user.isGuest ? user.id : 'guest',
    player1Name: user ? user.displayName : 'Khách',
    createdAt: new Date().toISOString(),
  };
  dispatch({ type: ADD_MATCH, payload: record }); // Lưu local TRƯỚC (cả khi server sau này lỗi).

  // Guest (hoặc chưa có user) → không gọi API, xong ở đây.
  if (!user || user.isGuest) return { ok: true, localOnly: true, match: record };

  try {
    const response = await fetch(API.matches, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(record),
    });
    if (!response.ok) throw new Error('NETWORK_ERROR');
    const saved = await safeJson(response);
    // json-server trả record có id thật → thay bản local để nút xóa gọi đúng DELETE /matches/:id.
    if (saved && saved.id) {
      dispatch({ type: DELETE_MATCH_SUCCESS, payload: record.id }); // Xóa bản tạm local-...
      dispatch({ type: ADD_MATCH, payload: saved });                 // Thêm bản có id server.
      return { ok: true, match: saved };
    }
    return { ok: true, match: record }; // Server không trả id → giữ bản local.
  } catch (err) {
    // Vẫn giữ bản local; chỉ báo lỗi nhẹ để UI có thể thông báo.
    return { ok: false, errMess: networkError(err, 'Lưu trận lên server thất bại, đã lưu cục bộ.'), match: record };
  }
};

/** Xóa trận: local thì chỉ dispatch; server thì DELETE trước rồi mới xóa local. */
export const deleteMatch = (id) => async (dispatch) => {
  dispatch({ type: DELETE_MATCH_REQUEST, payload: id });
  const isLocal = String(id).startsWith('local-');
  if (!isLocal) {
    try {
      const response = await fetch(`${API.matches}/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('NETWORK_ERROR');
    } catch (err) {
      const errMess = networkError(err, 'Không xóa được trận trên server.');
      dispatch({ type: DELETE_MATCH_FAILURE, payload: errMess });
      return { ok: false, errMess };
    }
  }
  dispatch({ type: DELETE_MATCH_SUCCESS, payload: id });
  return { ok: true };
};

/* ------------------------------------------------------------------ */
/* Game actions (thuần, không gọi API)                                */
/* ------------------------------------------------------------------ */

// Mỗi hàm trả object action { type, payload } để Redux dispatch.
export const startGame = (config) => ({ type: START_GAME, payload: config });
export const applyMove = (move, by) => ({ type: APPLY_MOVE, payload: { move, by } });
export const undoMove = () => ({ type: UNDO_MOVE });
export const setTurn = (turn) => ({ type: SET_TURN, payload: turn });
export const finishGame = (result) => ({ type: FINISH_GAME, payload: result });
export const useHint = () => ({ type: USE_HINT });
export const resetGame = () => ({ type: RESET_GAME });
export const restoreGame = (game) => ({ type: RESTORE_GAME, payload: game });

/* ------------------------------------------------------------------ */
/* Settings actions                                                    */
/* ------------------------------------------------------------------ */

export const toggleDarkMode = () => ({ type: TOGGLE_DARK_MODE });
export const setDarkMode = (value) => ({ type: SET_DARK_MODE, payload: value });
export const toggleTimer = () => ({ type: TOGGLE_TIMER });

/* ------------------------------------------------------------------ */
/* Opponents actions                                                   */
/* ------------------------------------------------------------------ */

export const setPlayer2Avatar = (avatar) => ({ type: SET_PLAYER2_AVATAR, payload: avatar });
export const addRecentOpponent = (entry) => ({ type: ADD_RECENT_OPPONENT, payload: entry });
