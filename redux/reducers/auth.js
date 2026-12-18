// redux/reducers/auth.js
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
  SET_REMEMBER_ME,
} from '../ActionTypes';

const initialState = {
  currentUser: null,
  errMess: null,
  loading: false,
  rememberMe: true,
  restored: false,
};

export const AuthReducer = (state = initialState, action = {}) => {
  switch (action.type) {
    case LOGIN_REQUEST:
    case REGISTER_REQUEST:
    case UPDATE_PROFILE_REQUEST:
      return { ...state, loading: true, errMess: null };

    case LOGIN_SUCCESS:
    case REGISTER_SUCCESS:
      return { ...state, loading: false, errMess: null, currentUser: action.payload };

    case UPDATE_PROFILE_SUCCESS:
      return { ...state, loading: false, errMess: null, currentUser: action.payload };

    case LOGIN_FAILURE:
    case REGISTER_FAILURE:
    case UPDATE_PROFILE_FAILURE:
      return { ...state, loading: false, errMess: action.payload };

    case LOGIN_GUEST:
      return {
        ...state,
        loading: false,
        errMess: null,
        currentUser: {
          id: 'guest',
          username: 'guest',
          displayName: 'Khách',
          avatar: '👤',
          isGuest: true,
        },
      };

    case RESTORE_SESSION:
      return { ...state, currentUser: action.payload || null, restored: true };

    case LOGOUT:
      return { ...state, currentUser: null, errMess: null, loading: false };

    case SET_REMEMBER_ME:
      return { ...state, rememberMe: Boolean(action.payload) };

    default:
      return state;
  }
};

export default AuthReducer;
