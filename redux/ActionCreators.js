/**
 * redux/ActionCreators.js
 * Chứa action creator thuần và thunk. Dùng Fetch API gọi json-server.
 * Mock auth: KHÔNG bao giờ lưu password vào Redux/AsyncStorage — sanitizeUser()
 * được gọi trước mọi LOGIN_SUCCESS / REGISTER_SUCCESS.
 */
import { API } from '../shared/baseUrl';
import { getAvatar } from '../shared/avatars';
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
  const { password, ...safe } = user; // eslint-disable-line no-unused-vars
  return {
    ...safe,
    avatar: getAvatar(safe.avatar, '🙂'),
    isGuest: Boolean(safe.isGuest),
  };
}

async function safeJson(response) {
  try {
    return await response.json();
  } catch (e) {
    return null;
  }
}

function networkError(err, fallback = 'Không thể kết nối máy chủ. Kiểm tra IP LAN / Render và thử lại.') {
  if (err && err.message === 'NETWORK_ERROR') return fallback;
  return (err && err.message) || fallback;
}

/* ------------------------------------------------------------------ */
/* Auth actions                                                        */
/* ------------------------------------------------------------------ */

export const loginGuest = () => ({ type: LOGIN_GUEST });
export const logout = () => ({ type: LOGOUT });
export const restoreSession = (user) => ({ type: RESTORE_SESSION, payload: sanitizeUser(user) });
export const setRememberMe = (value) => ({ type: SET_REMEMBER_ME, payload: value });

export const login = (username, password) => async (dispatch) => {
  dispatch({ type: LOGIN_REQUEST });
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
      dispatch({ type: LOGIN_FAILURE, payload: 'Sai tên đăng nhập hoặc mật khẩu.' });
      return { ok: false, errMess: 'Sai tên đăng nhập hoặc mật khẩu.' };
    }
    const user = sanitizeUser(users[0]);
    dispatch({ type: LOGIN_SUCCESS, payload: user });
    return { ok: true, user };
  } catch (err) {
    const errMess = networkError(err);
    dispatch({ type: LOGIN_FAILURE, payload: errMess });
    return { ok: false, errMess };
  }
};

export const register = (data) => async (dispatch) => {
  dispatch({ type: REGISTER_REQUEST });
  try {
    // Kiểm tra trùng username.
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
    const user = sanitizeUser(saved || newUser);
    dispatch({ type: REGISTER_SUCCESS, payload: user });
    return { ok: true, user };
  } catch (err) {
    const errMess = networkError(err);
    dispatch({ type: REGISTER_FAILURE, payload: errMess });
    return { ok: false, errMess };
  }
};

export const updateProfile = (id, changes) => async (dispatch, getState) => {
  dispatch({ type: UPDATE_PROFILE_REQUEST });
  const current = getState().auth.currentUser;
  if (!current || current.isGuest) {
    // Guest: chỉ đổi avatar; giữ displayName 'Khách' để stats/lịch sử không bị lệch.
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
    dispatch({ type: FETCH_MATCHES_SUCCESS, payload: matches });
    return { ok: true, matches };
  } catch (err) {
    const errMess = networkError(err, 'Không tải được lịch sử trận. Kiểm tra kết nối và thử lại.');
    dispatch({ type: FETCH_MATCHES_FAILURE, payload: errMess });
    return { ok: false, errMess };
  }
};

/** Lưu trận đấu: server (nếu có user thật) + luôn lưu local để Guest vẫn có lịch sử. */
export const addMatch = (match) => async (dispatch, getState) => {
  const user = getState().auth.currentUser;
  const record = {
    ...match,
    id: match.id || `local-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    player1Id: user && !user.isGuest ? user.id : 'guest',
    player1Name: user ? user.displayName : 'Khách',
    createdAt: new Date().toISOString(),
  };
  dispatch({ type: ADD_MATCH, payload: record });

  if (!user || user.isGuest) return { ok: true, localOnly: true, match: record };

  try {
    const response = await fetch(API.matches, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(record),
    });
    if (!response.ok) throw new Error('NETWORK_ERROR');
    const saved = await safeJson(response);
    // json-server trả về record có id thật -> thay bản local để nút xóa gọi đúng DELETE /matches/:id.
    if (saved && saved.id) {
      dispatch({ type: DELETE_MATCH_SUCCESS, payload: record.id }); // xóa bản tạm
      dispatch({ type: ADD_MATCH, payload: saved });                 // thêm bản có id server
      return { ok: true, match: saved };
    }
    return { ok: true, match: record };
  } catch (err) {
    // Vẫn giữ bản local; báo lỗi nhẹ để UI có thể thông báo.
    return { ok: false, errMess: networkError(err, 'Lưu trận lên server thất bại, đã lưu cục bộ.'), match: record };
  }
};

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
