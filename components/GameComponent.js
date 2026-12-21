/**
 * components/GameComponent.js — Class Component, bàn chơi Misère Nim.
 * 3D disks, preview, cascade, PanResponder, timer, undo, hint, Bot AI, modal kết quả.
 * Hỗ trợ Light/Dark Mode, avatar đổi nhanh (chạm vào avatar), lưu move log.
 */
import React from 'react';
import {
  View, Text, StyleSheet, Animated, PanResponder, Modal,
  TouchableOpacity, ScrollView, Alert,
} from 'react-native';
import * as Animatable from 'react-native-animatable';
import { Button } from 'react-native-elements';
import { connect } from 'react-redux';

import {
  applyMove, undoMove, finishGame, useHint, startGame, resetGame,
  addMatch, addRecentOpponent,
} from '../redux/ActionCreators';
import { getBotMove, getHint, randomMove, totalDisks, resolveFirstTurn } from '../shared/nimAI';
import { getTheme } from '../shared/theme';
import { pickAvatarFromCamera, pickAvatarFromLibrary } from '../shared/avatarPicker';
import PlayerAvatar from './PlayerAvatar';

// Thời gian mỗi lượt khi bật timer.
const TURN_SECONDS = 15;
// Số lượt gợi ý tối đa mỗi ván.
const HINT_LIMIT = 2;

/** Đổi ms thành chuỗi dễ đọc ('1 phút 5 giây'). */
function formatDuration(ms) {
  if (!ms || ms < 0) return '0 giây';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m} phút ${s} giây` : `${s} giây`;
}

class GameComponent extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      selected: null,     // { pile, index } index tính từ đáy (0 = đĩa dưới cùng)
      hint: null,
      isAnimating: false,
      botThinking: false,
      showHelp: false,
      showResult: false,
      seconds: TURN_SECONDS,
      statusText: '',
      // avatar tạm khi đổi nhanh giữa ván (không ghi vào match record)
      quickAvatars: {},
    };
    this.boardRef = React.createRef();
    this.diskValues = {};
    this.responders = {};
    this.turnTimer = null;
    this.botTimeout = null;
    this.hintTimeout = null;
    this.secondsRef = TURN_SECONDS;
    this.lastTimerKey = null;
    this.botScheduledFor = null; // null = chưa lên lịch cho lượt hiện tại
    this.finishing = false;
    this.resultSaved = false;
    this.swiped = false;
    this.animatingRef = false; // chặn double-tap ngay cả trước khi setState commit
    this.mounted = false;
  }

  /* ---------------- Lifecycle ---------------- */

  // Navigation focus/blur: quay lại màn thì zoom bàn + reset timer; rời đi thì dừng timer/bot.
  componentDidMount() {
    this.mounted = true;
    this.focusSubscription = this.props.navigation.addListener('focus', this.replayEntrance);
    this.blurSubscription = this.props.navigation.addListener('blur', () => {
      this.clearTurnTimer();
      this.cancelBot();
    });
    this.secondsRef = TURN_SECONDS;
    this.syncTurnTimer(true);
    this.maybeScheduleBot(); // Bot đi trước: lên lịch ngay khi mount
  }

  componentDidUpdate(prevProps, prevState) {
    const { game } = this.props;

    if (!game.active && !game.winner && this.resultSaved) {
      this.resultSaved = false;
      this.finishing = false;
    }

    if (!game.config) return;

    // Hết đĩa -> tính thắng/thua, lưu trận, mở modal.
    // Phải đặt TRƯỚC early-return bên dưới: FINISH_GAME đặt active=false,
    // nếu return sớm thì khối game.winner không bao giờ chạy.
    if (totalDisks(game.piles) === 0 && !game.winner && !this.finishing) {
      this.finishCurrentGame();
    }

    if (game.winner && !this.resultSaved) {
      this.resultSaved = true;
      this.persistMatch();
      this.setState({ showResult: true, selected: null });
    }

    if (!game.active) return;

    const key = `${game.turn}-${game.totalMoves}-${game.config.firstTurn}`;
    if (key !== this.lastTimerKey) {
      this.lastTimerKey = key;
      this.setState({ selected: null, statusText: '' });
      this.syncTurnTimer(true);
    }

    // Đến lượt Bot -> lên lịch suy nghĩ 700–1000ms.
    // Gọi lại cả khi isAnimating vừa tắt (state đổi chứ props không đổi).
    if (
      prevState && (prevState.isAnimating !== this.state.isAnimating ||
        prevState.botThinking !== this.state.botThinking)
    ) {
      this.maybeScheduleBot();
    }
    this.maybeScheduleBot();
  }

  // Chặn setState sau khi component đã gỡ + dọn timer/timeout/ref.
  componentWillUnmount() {
    this.mounted = false;
    this.clearTurnTimer();
    this.cancelBot();
    if (this.hintTimeout) clearTimeout(this.hintTimeout);
    if (this.focusSubscription) this.focusSubscription();
    if (this.blurSubscription) this.blurSubscription();
    this.diskValues = {};
    this.responders = {};
  }

  /** Focus lại màn GameScreen: zoom bàn + khởi động lại timer. */
  replayEntrance = () => {
    if (this.boardRef && this.boardRef.current && this.boardRef.current.zoomIn) {
      this.boardRef.current.zoomIn(600);
    }
    this.syncTurnTimer(true);
  };

  /* ---------------- Timer ---------------- */

  /** Dừng interval đếm ngược. */
  clearTurnTimer = () => {
    if (this.turnTimer) {
      clearInterval(this.turnTimer);
      this.turnTimer = null;
    }
  };

  /** Hủy timeout của bot + reset cờ botThinking/botScheduledFor. */
  cancelBot = () => {
    if (this.botTimeout) {
      clearTimeout(this.botTimeout);
      this.botTimeout = null;
    }
    this.botScheduledFor = null;
    if (this.state.botThinking) this.setState({ botThinking: false });
  };

  /** Đồng bộ timer: không chạy nếu tắt settings / ván xong / có winner / lượt bot. */
  syncTurnTimer = (reset) => {
    this.clearTurnTimer();
    const { game, timerEnabled } = this.props;
    const botTurn = game.config && game.config.mode === 'bot' && game.turn === 'opponent';
    if (!timerEnabled || !game.active || game.winner || botTurn) {
      this.clearTurnTimer();
      return; // giữ nguyên statusText hiện tại
    }
    if (reset) {
      this.secondsRef = TURN_SECONDS;
      this.setState({ seconds: TURN_SECONDS });
    }
    this.turnTimer = setInterval(() => {
      const next = this.secondsRef - 1;
      this.secondsRef = Math.max(0, next);
      this.setState({ seconds: this.secondsRef });
      if (this.secondsRef <= 0) {
        this.clearTurnTimer();
        this.handleTimeout();
      }
    }, 1000);
  };

  /** Hết giờ: tự cắt ngẫu nhiên một nước hợp lệ. */
  handleTimeout = () => {
    const { game } = this.props;
    if (!this.canAct()) return;
    const move = randomMove(game.piles);
    if (!move) return;
    this.setState({ statusText: 'Hết giờ! Tự động cắt ngẫu nhiên.' });
    this.executeMove(move, game.turn);
  };

  /* ---------------- Bot ---------------- */

  /** Chỉ lên lịch bot khi đến lượt opponent, không animation, chưa schedule. */
  maybeScheduleBot = () => {
    const { game } = this.props;
    if (!game.active || !game.config || game.winner) return;
    const isBotTurn = game.config.mode === 'bot' && game.turn === 'opponent';
    if (
      isBotTurn && !this.state.isAnimating && !this.state.botThinking &&
      !this.animatingRef && this.botScheduledFor !== game.totalMoves &&
      this.botTimeout === null
    ) {
      this.scheduleBotMove();
    }
  };

  /** Bot "nghĩ" 700–1000ms rồi dispatch nước đi theo độ khó. */
  scheduleBotMove = () => {
    const { game } = this.props;
    this.botScheduledFor = game.totalMoves;
    this.clearTurnTimer();
    this.setState({ botThinking: true, statusText: 'Bot đang suy nghĩ...', selected: null });
    const delay = 700 + Math.floor(Math.random() * 301); // 700–1000ms
    this.botTimeout = setTimeout(() => {
      this.botTimeout = null;
      this.setState({ botThinking: false });
      if (!this.props.game.active || this.props.game.winner) return;
      const move = getBotMove(
        this.props.game.piles,
        this.props.game.config.rule,
        this.props.game.config.difficulty
      );
      if (move) this.executeMove(move, 'opponent');
    }, delay);
  };

  /* ---------------- Helpers ---------------- */

  /** Có được phép thao tác bàn phía người chơi không. */
  canAct = () => {
    const { game } = this.props;
    const { isAnimating, botThinking } = this.state;
    if (!game.active || game.winner || isAnimating || this.animatingRef || botThinking) return false;
    if (game.config.mode === 'bot' && game.turn !== 'player') return false;
    return true;
  };

  /** Tên hiển thị của 1 bên ('player' | 'opponent'). */
  getDisplayName = (side) => {
    const { game, currentUser } = this.props;
    if (!game.config) return side;
    if (side === 'player') return game.config.player1Name || (currentUser ? currentUser.displayName : 'Khách');
    return game.config.opponentName || 'Đối thủ';
  };

  /** Avatar: ưu tiên đổi nhanh trong state, rồi config, rồi fallback. */
  getAvatar = (side) => {
    const { game, currentUser } = this.props;
    const quick = this.state.quickAvatars[side];
    if (quick) return quick;
    if (side === 'player') {
      if (game.config && game.config.player1Avatar) return game.config.player1Avatar;
      if (currentUser && currentUser.avatar) return currentUser.avatar;
      return '👤';
    }
    if (game.config && game.config.player2Avatar) return game.config.player2Avatar;
    return game.config && game.config.mode === 'bot' ? '🤖' : '🧑';
  };

  /** Chạm avatar -> chụp / chọn ảnh / emoji cho nhanh giữa ván. */
  /** Chạm avatar → Alert chọn chụp / chọn ảnh (chỉ đổi trong ván). */
  handleAvatarTap = (side) => {
    Alert.alert(
      'Đổi avatar',
      side === 'player' ? 'Ảnh của bạn' : 'Ảnh đối thủ',
      [
        { text: 'Chụp selfie', onPress: () => this.setAvatar(side, 'camera') },
        { text: 'Chọn từ thư viện', onPress: () => this.setAvatar(side, 'library') },
        { text: 'Hủy', style: 'cancel' },
      ]
    );
  };

  /** Lấy data URI rồi ghi vào state.quickAvatars[side]. */
  setAvatar = async (side, source) => {
    const uri = source === 'camera' ? await pickAvatarFromCamera() : await pickAvatarFromLibrary();
    if (!uri) return;
    this.setState((s) => ({ quickAvatars: { ...s.quickAvatars, [side]: uri } }));
  };

  /** Tổng số đĩa một bên đã cắt (tính từ history). */
  capturedBy = (side) => this.props.game.history
    .filter((h) => h.by === side)
    .reduce((sum, h) => sum + h.move.count, 0);

  /** Nhãn DISK 01..15 dựa trên boardInit: đĩa dưới cùng giữ nguyên số cũ. */
  getDiskLabel = (pile, index) => {
    const board = this.props.game.config && this.props.game.config.boardInit;
    if (!board) return `DISK ${index + 1}`;
    let offset = 0;
    for (let i = 0; i < pile; i += 1) offset += board[i] || 0;
    const n = offset + index + 1;
    return `DISK ${String(n).padStart(2, '0')}`;
  };

  /* ---------------- Chạm / Vuốt ---------------- */

  /** Cache PanResponder: vuốt ngang >60px cắt ngay, chạm thì chọn. */
  makeResponder = (pile, index) => {
    const key = `${pile}-${index}`;
    if (this.responders[key]) return this.responders[key];
    this.responders[key] = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (e, g) =>
        Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => { this.swiped = false; },
      onPanResponderMove: (e, g) => {
        if (
          !this.swiped && Math.abs(g.dx) > 60 &&
          Math.abs(g.dx) > Math.abs(g.dy) * 1.2 && this.canAct()
        ) {
          this.swiped = true;
          const height = this.props.game.piles[pile] || 0;
          if (index >= 0 && index < height) {
            this.executeMove({ pile, count: height - index }, this.props.game.turn);
          }
        }
      },
      onPanResponderRelease: (e, g) => {
        if (this.swiped) return;
        if (Math.abs(g.dx) < 10 && Math.abs(g.dy) < 10) this.handleTap(pile, index);
      },
      onPanResponderTerminate: () => { this.swiped = false; },
    });
    return this.responders[key];
  };

  /** Chạm lại đúng đĩa đang chọn → xác nhận; chạm đĩa khác → đổi selection. */
  handleTap = (pile, index) => {
    if (!this.canAct()) return;
    const sel = this.state.selected;
    if (sel && sel.pile === pile && sel.index === index) {
      this.confirmSelection();
      return;
    }
    // Chạm chỗ khác -> đổi selection (cùng cột hoặc cột khác đều được).
    this.setState({ selected: { pile, index }, hint: null, statusText: '' }, () => {
      const height = this.props.game.piles[pile] || 0;
      const count = height - index;
      this.setState({ statusText: `Đã chọn ${count} đĩa — chạm lại hoặc nhấn Xác nhận` });
    });
  };

  /** Xác nhận cắt từ disk đã chọn trở lên trong cùng cột. */
  confirmSelection = () => {
    const { selected } = this.state;
    if (!selected || !this.canAct()) return;
    const height = this.props.game.piles[selected.pile] || 0;
    if (selected.index < 0 || selected.index >= height) return;
    this.executeMove(
      { pile: selected.pile, count: height - selected.index },
      this.props.game.turn
    );
  };

  /** Hủy selection, xóa status. */
  handleCancelSelection = () => {
    this.setState({ selected: null, statusText: '' });
  };

  /* ---------------- Thực thi nước đi ---------------- */

  /** Validate → animate cascade → dispatch APPLY_MOVE → reset timer. */
  executeMove = (move, by) => {
    const { game } = this.props;
    if (!game.active || game.winner || this.animatingRef) return;
    if (!move || !Number.isInteger(move.pile) || !Number.isInteger(move.count)) return;
    if (move.pile < 0 || move.pile >= game.piles.length) return;
    if (move.count < 1 || move.count > game.piles[move.pile]) return;

    this.animatingRef = true; // lock tức thì, trước cả setState
    const height = game.piles[move.pile];
    const removed = [];
    for (let i = height - 1; i >= height - move.count; i -= 1) {
      removed.push(i);
    }
    this.setState({ isAnimating: true, selected: null, hint: null, statusText: '' });

    const animations = removed.map((index, order) => {
      const key = `${move.pile}-${index}`;
      const value = this.diskValues[key] || new Animated.Value(1);
      this.diskValues[key] = value;
      // Dùng cùng Animated.Value cho opacity và translateY => fadeOutUp dây chuyền.
      return Animated.timing(value, {
        toValue: 0,
        duration: 240,
        delay: order * 80,
        useNativeDriver: true,
      });
    });

    const finish = () => {
      this.animatingRef = false;
      if (!this.mounted) return;
      this.props.applyMove({ pile: move.pile, count: move.count }, by);
      this.setState({ isAnimating: false }, () => {
        if (this.props.game.active && !this.props.game.winner) {
          this.syncTurnTimer(true);
        }
      });
    };

    if (animations.length === 0) {
      finish();
      return;
    }
    Animated.parallel(animations).start(finish);
  };

  /* ---------------- Undo / Hint ---------------- */

  /** Undo 1 nước (PvP) hoặc cả cặp người + bot (khi đấu bot). */
  handleUndo = () => {
    const { game } = this.props;
    if (!game.active || game.winner || this.state.isAnimating || game.history.length === 0) {
      Alert.alert('Không thể hoàn tác', 'Không còn nước đi nào để hoàn tác.');
      return;
    }
    this.clearTurnTimer();
    this.cancelBot();
    const last = game.history[game.history.length - 1];
    const pair = game.config.mode === 'bot' &&
      game.history.length >= 2 &&
      last.by === 'opponent' &&
      game.history[game.history.length - 2].by === 'player';

    this.props.undoMove();
    if (pair) this.props.undoMove();
    this.botScheduledFor = null; // undo về đúng totalMoves cũ -> phải cho Bot lên lịch lại
    this.setState({ selected: null, hint: null, statusText: pair ? 'Đã hoàn tác cặp nước người + Bot' : 'Đã hoàn tác 1 nước' });
  };

  /** Tối đa 2 gợi ý/ván; dùng getHint (XOR), nhấp nháy disk 2.6s. */
  handleHint = () => {
    const { game } = this.props;
    if (!this.canAct()) return;
    if (game.hintsUsed >= HINT_LIMIT) {
      Alert.alert('Hết lượt gợi ý', 'Mỗi ván chỉ dùng được 2 lần gợi ý.');
      return;
    }
    const move = getHint(game.piles, game.config.rule);
    if (!move) return;
    const index = game.piles[move.pile] - move.count;
    this.props.useHint();
    this.setState({ hint: { pile: move.pile, index }, selected: null, statusText: 'Gợi ý: disk đang nhấp nháy' });
    if (this.hintTimeout) clearTimeout(this.hintTimeout);
    this.hintTimeout = setTimeout(() => {
      if (this.mounted) this.setState({ hint: null });
    }, 2600);
  };

  /* ---------------- Kết thúc ván ---------------- */

  /** Hết đĩa → xác định winner theo luật → dispatch FINISH_GAME. */
  finishCurrentGame = () => {
    this.finishing = true;
    const { game } = this.props;
    const last = game.history[game.history.length - 1];
    const taker = last ? last.by : game.turn;
    const winner = game.config.rule === 'misere'
      ? (taker === 'player' ? 'opponent' : 'player')
      : taker;
    this.clearTurnTimer();
    this.props.finishGame({
      winner,
      totalMoves: game.totalMoves,
      duration: Date.now() - game.startedAt,
      rule: game.config.rule,
      boardInit: game.config.boardInit,
    });
  };

  /** Lưu trận vào lịch sử (không lưu base64 avatar để tránh phình db). */
  persistMatch = () => {
    const { game } = this.props;
    if (!game.result) return;
    const winnerName = this.getDisplayName(game.result.winner);
    // KHÔNG lưu chuỗi base64 avatar vào match record -> tránh phình db.json.
    this.props.addMatch({
      player1Id: 'auto',
      player1Name: this.getDisplayName('player'),
      opponentName: this.getDisplayName('opponent'),
      mode: game.config.mode,
      difficulty: game.config.difficulty,
      boardInit: game.config.boardInit,
      rule: game.config.rule,
      winner: winnerName,
      totalMoves: game.result.totalMoves,
      duration: game.result.duration,
      moves: game.moves || [], // nhật ký nước đi cho Modal chi tiết lịch sử
    });
    if (game.config.mode === 'pvp') {
      this.props.addRecentOpponent({
        name: this.getDisplayName('opponent'),
        avatar: null, // chỉ lưu tên, không lặp base64
      });
    }
  };

  /** Chơi lại: dọn mọi ref/state, tạo ván mới từ config cũ. */
  handleReplay = () => {
    const { game } = this.props;
    this.clearTurnTimer();
    this.cancelBot();
    if (this.hintTimeout) clearTimeout(this.hintTimeout);
    this.animatingRef = false;
    this.resultSaved = false;
    this.finishing = false;
    this.lastTimerKey = null;
    this.diskValues = {}; // reset opacity/translate cho đĩa mới
    this.responders = {};
    this.setState({
      showResult: false, selected: null, hint: null,
      isAnimating: false, botThinking: false, seconds: TURN_SECONDS,
    });
    this.props.startGame({
      ...game.config,
      board: game.config.board.slice(),
      firstTurn: resolveFirstTurn(game.config.firstTurn), // random lại nếu ban đầu chọn Ngẫu nhiên
    });
    this.secondsRef = TURN_SECONDS;
  };

  /** Đổi thiết lập: dọn timer/bot, reset ván, về HomeScreen. */
  handleChangeSettings = () => {
    this.clearTurnTimer();
    this.cancelBot();
    if (this.hintTimeout) clearTimeout(this.hintTimeout);
    this.animatingRef = false;
    this.resultSaved = false;
    this.finishing = false;
    this.lastTimerKey = null;
    this.diskValues = {};
    this.setState({ showResult: false, selected: null, hint: null });
    this.props.resetGame();
    this.props.navigation.navigate('HomeScreen');
  };

  /* ---------------- Render ---------------- */

  /** Thẻ trạng thái 1 bên: avatar, tên, số đĩa đã cắt, chấm lượt. */
  renderStatusCard = (side, t) => {
    const { game } = this.props;
    const active = game.active && game.turn === side && !game.winner;
    const label = this.getDisplayName(side);
    return (
      <View
        style={[
          styles.statusCard,
          { backgroundColor: t.surface },
          active && [styles.statusCardActive, { borderColor: t.primary, shadowColor: t.primary }],
        ]}
      >
        <TouchableOpacity onPress={() => this.handleAvatarTap(side)}>
          <PlayerAvatar
            avatar={this.getAvatar(side)}
            size={38}
            fallback={side === 'player' ? '👤' : '🧑'}
            borderColor={active ? t.primary : t.border}
            backgroundColor={t.surfaceAlt}
          />
        </TouchableOpacity>
        <View style={{ marginLeft: 8, flex: 1 }}>
          <Text style={[styles.statusName, { color: t.text }]} numberOfLines={1}>
            {label}
          </Text>
          <Text style={[styles.statusScore, { color: t.textMuted }]}>Đã cắt {this.capturedBy(side)} đĩa</Text>
        </View>
        {active && <View style={[styles.turnDot, { backgroundColor: t.primary }]} />}
      </View>
    );
  };

  /** Thanh timer 15s: ẩn nếu tắt; <5s thì đỏ + pulse. */
  renderTimer = (t) => {
    const { timerEnabled } = this.props;
    if (!timerEnabled) return null;
    const danger = this.state.seconds < 5;
    const ratio = Math.max(0, this.state.seconds / TURN_SECONDS);
    return (
      <View style={styles.timerWrap}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[styles.timerText, { color: t.primary }, danger && styles.timerDanger]}>
            ⏱ {this.state.seconds}s
          </Text>
          <Text style={[styles.timerHint, { color: t.placeholder }]}>15 giây / lượt</Text>
        </View>
        <View style={[styles.timerTrack, { backgroundColor: t.timerTrack }]}>
          <Animatable.View
            animation={danger ? 'pulse' : undefined}
            iterationCount="infinite"
            style={[
              styles.timerFill,
              { width: `${ratio * 100}%`, backgroundColor: danger ? t.danger : t.primary },
            ]}
          />
        </View>
      </View>
    );
  };

  /** 1 đĩa: width giảm dần theo index, pulse khi chọn/gợi ý. */
  renderDisk = (pile, index, color) => {
    const { selected, hint, isAnimating } = this.state;
    const key = `${pile}-${index}`;
    if (!this.diskValues[key]) this.diskValues[key] = new Animated.Value(1);
    const animValue = this.diskValues[key];
    const isSelected = selected && selected.pile === pile && selected.index === index;
    const isHint = hint && hint.pile === pile && hint.index === index;
    const isEndgame = totalDisks(this.props.game.piles) <= 3;
    const width = Math.max(74, 134 - index * 6); // đĩa dưới cùng rộng nhất

    return (
      <Animatable.View
        key={key}
        animation={isSelected ? 'pulse' : (isHint ? 'pulse' : undefined)}
        iterationCount="infinite"
        duration={700}
        style={{ marginBottom: 2 }}
      >
        <Animated.View
          style={{
            opacity: animValue,
            transform: [{ translateY: animValue.interpolate({ inputRange: [0, 1], outputRange: [-48, 0] }) }],
          }}
        >
          <View
            {...this.makeResponder(pile, index).panHandlers}
            style={[
              styles.disk,
              {
                width,
                backgroundColor: isSelected ? '#ef4444' : color.main,
                borderBottomColor: isSelected ? '#7f1d1d' : color.dark,
                borderColor: isHint ? '#fde047' : (isSelected ? '#fca5a5' : color.light),
                borderWidth: isHint || isSelected ? 3 : 1,
                opacity: isAnimating ? 0.99 : 1,
              },
              isEndgame && styles.diskEndgame,
            ]}
          >
            <Text style={styles.diskText}>{this.getDiskLabel(pile, index)}</Text>
          </View>
        </Animated.View>
      </Animatable.View>
    );
  };

  /** 1 cột: cọc + đĩa + đế + badge "Cắt N đĩa". */
  renderColumn = (pile, t) => {
    const { game } = this.props;
    const height = game.piles[pile] || 0;
    const color = t.diskColors[pile] || t.diskColors[0];
    const selectedHere = this.state.selected && this.state.selected.pile === pile;
    const cutCount = selectedHere ? height - this.state.selected.index : 0;

    return (
      <View key={pile} style={styles.columnWrap}>
        <View
          style={[
            styles.column,
            { backgroundColor: t.boardBg, borderColor: t.border },
            selectedHere && { borderColor: '#ef4444', borderWidth: 2 },
          ]}
        >
          <View style={[styles.pole, { backgroundColor: t.poleColor }]} />
          <View style={styles.disksArea}>
            {Array.from({ length: height }).map((_, offset) => {
              const index = height - 1 - offset; // đĩa trên cùng trước, đĩa đáy nằm cuối
              return this.renderDisk(pile, index, color);
            })}
          </View>
          <View style={[styles.base, { backgroundColor: t.baseColor }]} />
        </View>
        <Text style={[styles.columnCount, { color: t.textMuted }]}>
          {height} đĩa
        </Text>
        {selectedHere ? (
          <Animatable.View animation="zoomIn" duration={300} style={[styles.cutBadge, { backgroundColor: t.previewCutBg }]}>
            <Text style={[styles.cutBadgeText, { color: t.previewCutText }]}>Cắt {cutCount} đĩa</Text>
          </Animatable.View>
        ) : null}
      </View>
    );
  };

  /** Modal luật chơi (nút ? ở đầu bàn). */
  renderHelpModal = (t) => {
    const misere = this.props.game.config && this.props.game.config.rule === 'misere';
    return (
      <Modal visible={this.state.showHelp} transparent animationType="fade" onRequestClose={() => this.setState({ showHelp: false })}>
        <TouchableOpacity style={[styles.modalOverlay, { backgroundColor: t.overlay }]} activeOpacity={1} onPress={() => this.setState({ showHelp: false })}>
          <Animatable.View animation="zoomIn" duration={300} style={[styles.helpCard, { backgroundColor: t.surface }]}>
            <Text style={[styles.modalTitle, { color: t.text }]}>Luật chơi</Text>
            <Text style={[styles.helpText, { color: t.textMuted }]}>
              • Chọn 1 disk: disk đó và mọi disk phía trên nó trong cùng cột bị loại.{'\n'}
              • Chạm 1 lần để chọn (đỏ + "Cắt N đĩa"), chạm lại hoặc nhấn Xác nhận để cắt.{'\n'}
              • Vuốt ngang một disk hơn 60px để cắt ngay.{'\n'}
              • {misere ? 'Misère: người lấy đĩa CUỐI CÙNG sẽ THUA.' : 'Normal: người lấy đĩa CUỐI CÙNG sẽ THẮNG.'}{'\n'}
              • Gợi ý tối đa 2 lần/ván. Hoàn tác 1 bước (PvP) hoặc cả cặp với Bot.
            </Text>
            <Button
              title="Đã hiểu"
              onPress={() => this.setState({ showHelp: false })}
              buttonStyle={[styles.smallButton, { backgroundColor: t.primaryStrong }]}
              titleStyle={styles.smallButtonTitle}
            />
          </Animatable.View>
        </TouchableOpacity>
      </Modal>
    );
  };

  /** Modal kết quả: thắng bounceIn + 👑, thua shake + mờ, stats. */
  renderResultModal = (t) => {
    const { game } = this.props;
    if (!game.result) return null;
    const winnerSide = game.result.winner;
    const winnerName = this.getDisplayName(winnerSide);
    const loserSide = winnerSide === 'player' ? 'opponent' : 'player';
    const loserName = this.getDisplayName(loserSide);
    return (
      <Modal visible={this.state.showResult} transparent animationType="fade">
        <View style={[styles.modalOverlay, { backgroundColor: t.overlay }]}>
          <View style={[styles.resultCard, { backgroundColor: t.surface }]}>
            <View style={styles.faceRow}>
              <Animatable.View animation="bounceIn" duration={1200} style={styles.faceSide}>
                <PlayerAvatar avatar={this.getAvatar(winnerSide)} size={76} fallback="🏆" borderColor={t.warning} backgroundColor={t.surfaceAlt} />
                <Text style={[styles.faceCrown, { color: t.warning }]}>👑</Text>
                <Text style={[styles.faceName, { color: t.text }]} numberOfLines={1}>{winnerName}</Text>
              </Animatable.View>
              <Animatable.View animation="shake" duration={900} style={[styles.faceSide, { opacity: 0.45 }]}>
                <PlayerAvatar avatar={this.getAvatar(loserSide)} size={60} fallback="😢" borderColor={t.border} backgroundColor={t.surfaceAlt} />
                <Text style={[styles.faceName, { color: t.textMuted }]} numberOfLines={1}>{loserName}</Text>
              </Animatable.View>
            </View>

            <Text style={[styles.resultTitle, { color: t.text }]}>
              {winnerName} THẮNG!
            </Text>
            <Text style={[styles.resultWinner, { color: t.primary }]}>
              {game.config.rule === 'misere' ? 'Misère · lấy đĩa cuối thua' : 'Normal · lấy đĩa cuối thắng'}
            </Text>
            <View style={styles.resultStats}>
              <View style={styles.resultStat}>
                <Text style={[styles.resultStatValue, { color: t.text }]}>{game.result.totalMoves}</Text>
                <Text style={[styles.resultStatLabel, { color: t.textMuted }]}>Tổng lượt</Text>
              </View>
              <View style={styles.resultStat}>
                <Text style={[styles.resultStatValue, { color: t.text }]}>{formatDuration(game.result.duration)}</Text>
                <Text style={[styles.resultStatLabel, { color: t.textMuted }]}>Thời gian</Text>
              </View>
            </View>
            <Button title="Chơi lại ngay" onPress={this.handleReplay} buttonStyle={[styles.smallButton, { backgroundColor: t.primaryStrong }]} titleStyle={styles.smallButtonTitle} />
            <Button
              title="Đổi thiết lập"
              type="outline"
              onPress={this.handleChangeSettings}
              buttonStyle={[styles.outlineButton, { borderColor: t.primary }]}
              titleStyle={[styles.outlineTitle, { color: t.primary }]}
              containerStyle={{ marginTop: 10 }}
            />
          </View>
        </View>
      </Modal>
    );
  };

  render() {
    const { game, darkMode } = this.props;
    const t = getTheme(darkMode);

    if (!game.active && !game.winner) {
      return (
        <View style={[styles.emptyContainer, { backgroundColor: t.background }]}>
          <Text style={{ fontSize: 50 }}>🎲</Text>
          <Text style={[styles.emptyTitle, { color: t.text }]}>Chưa có ván đấu</Text>
          <Text style={[styles.emptySub, { color: t.textMuted }]}>Vào Trang chủ để thiết lập và bắt đầu chơi.</Text>
          <Button
            title="Đi tới Trang chủ"
            onPress={() => this.props.navigation.navigate('HomeScreen')}
            buttonStyle={[styles.smallButton, { backgroundColor: t.primaryStrong }]}
            titleStyle={styles.smallButtonTitle}
          />
        </View>
      );
    }

    const ruleText = game.config.rule === 'misere' ? 'Misère · lấy cuối THUA' : 'Normal · lấy cuối THẮNG';
    const endgame = totalDisks(game.piles) <= 3 && game.piles.some((n) => n > 0);

    return (
      <ScrollView
        style={[styles.container, { backgroundColor: t.background }]}
        contentContainerStyle={styles.content}
      >
        <View style={styles.topRow}>
          {this.renderStatusCard('player', t)}
          <TouchableOpacity
            style={[styles.helpButton, { backgroundColor: t.surfaceAlt }]}
            onPress={() => this.setState({ showHelp: true })}
          >
            <Text style={{ color: t.primary, fontSize: 16, fontWeight: '800' }}>?</Text>
          </TouchableOpacity>
          {this.renderStatusCard('opponent', t)}
        </View>

        <View style={styles.metaRow}>
          <Text style={[styles.metaText, { color: t.textMuted }]}>{ruleText}</Text>
          <Text style={[styles.metaText, { color: t.textMuted }]}>{game.config.boardInit.join(' – ')}</Text>
        </View>

        {endgame ? (
          <Animatable.View animation="shake" iterationCount="infinite" duration={900}>
            <Text style={[styles.endgameText, { color: t.danger }]}>⚠ Cao trào — còn ≤ 3 đĩa!</Text>
          </Animatable.View>
        ) : null}

        <Animatable.View ref={this.boardRef} style={[styles.boardShell, { backgroundColor: t.boardShell, shadowColor: t.shadow }]}>
          <View style={[styles.boardSurface, { backgroundColor: t.boardBg }]}>
            {game.piles.map((_, pile) => this.renderColumn(pile, t))}
          </View>
        </Animatable.View>

        {this.renderTimer(t)}

        <Text style={[styles.statusLine, { color: t.primary }]}>
          {this.state.botThinking
            ? 'Bot đang suy nghĩ...'
            : (this.state.statusText || (game.turn === 'player'
              ? `Lượt của ${this.getDisplayName('player')}`
              : `Lượt của ${this.getDisplayName('opponent')}`))}
        </Text>

        <View style={styles.actionRow}>
          <Button
            title="✂️ Xác nhận cắt"
            onPress={this.confirmSelection}
            disabled={!this.state.selected || !this.canAct()}
            buttonStyle={[styles.actionPrimary, { backgroundColor: t.primaryStrong }]}
            titleStyle={styles.actionTitle}
          />
          <Button
            title="Hủy chọn"
            type="outline"
            onPress={this.handleCancelSelection}
            disabled={!this.state.selected}
            buttonStyle={[styles.actionOutline, { borderColor: t.primary }]}
            titleStyle={[styles.actionOutlineTitle, { color: t.primary }]}
            containerStyle={{ marginHorizontal: 4 }}
          />
        </View>

        <View style={styles.actionRow}>
          <Button
            title={`Gợi ý (${HINT_LIMIT - game.hintsUsed})`}
            type="outline"
            onPress={this.handleHint}
            disabled={!this.canAct() || game.hintsUsed >= HINT_LIMIT}
            buttonStyle={[styles.actionOutline, { borderColor: t.primary }]}
            titleStyle={[styles.actionOutlineTitle, { color: t.primary }]}
            containerStyle={{ marginRight: 4 }}
          />
          <Button
            title="Hoàn tác"
            type="outline"
            onPress={this.handleUndo}
            disabled={!game.active || !!game.winner || game.history.length === 0 || this.state.isAnimating}
            buttonStyle={[styles.actionOutline, { borderColor: t.primary }]}
            titleStyle={[styles.actionOutlineTitle, { color: t.primary }]}
            containerStyle={{ marginLeft: 4 }}
          />
        </View>

        <Text style={[styles.note, { color: t.placeholder }]}>
          Chạm avatar để đổi ảnh. Vuốt disk sang trái/phải để cắt ngay.
        </Text>

        {this.renderHelpModal(t)}
        {this.renderResultModal(t)}
      </ScrollView>
    );
  }
}

// mapStateToProps: lấy game, user, darkMode, timerEnabled từ store.
const mapStateToProps = (state) => ({
  game: state.game,
  currentUser: state.auth.currentUser,
  darkMode: state.settings.darkMode,
  timerEnabled: state.settings.timerEnabled,
});

// connect: inject props + mọi action creator cần thiết.
export default connect(mapStateToProps, {
  applyMove, undoMove, finishGame, useHint, startGame, resetGame, addMatch, addRecentOpponent,
})(GameComponent);

// Style: nhóm bàn chơi / đĩa / timer / nút / modal.
const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 14, paddingBottom: 32 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { marginTop: 14, fontSize: 20, fontWeight: '700' },
  emptySub: { fontSize: 13, marginVertical: 12, textAlign: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  statusCard: {
    flex: 1, flexDirection: 'row', alignItems: 'center', padding: 8,
    borderRadius: 14, borderWidth: 2, borderColor: 'transparent',
  },
  statusCardActive: {
    shadowOpacity: 0.7, shadowRadius: 10, elevation: 8,
  },
  statusName: { fontSize: 13, fontWeight: '700' },
  statusScore: { fontSize: 11, marginTop: 2 },
  turnDot: { width: 8, height: 8, borderRadius: 4, marginLeft: 4 },
  helpButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 10 },
  metaText: { fontSize: 12 },
  endgameText: { fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  boardShell: {
    borderRadius: 22, padding: 10, shadowOpacity: 0.3, shadowRadius: 14, elevation: 10,
  },
  boardSurface: {
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end',
    borderRadius: 16, paddingVertical: 14, paddingHorizontal: 8,
  },
  columnWrap: { alignItems: 'center', flex: 1 },
  column: {
    width: '96%', height: 250, borderRadius: 14, alignItems: 'center',
    justifyContent: 'flex-end', paddingBottom: 14, borderWidth: 1,
  },
  pole: { position: 'absolute', bottom: 14, width: 12, height: 216, borderRadius: 6, zIndex: 0 },
  disksArea: { alignItems: 'center', zIndex: 1 },
  base: { width: 168, height: 16, borderRadius: 8, zIndex: 2, marginTop: 4 },
  disk: {
    height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 6,
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 4, elevation: 3,
  },
  diskEndgame: { shadowColor: '#ef4444', shadowOpacity: 0.8, shadowRadius: 8 },
  diskText: { color: '#fff', fontWeight: '800', fontSize: 10, letterSpacing: 0.5, textShadowColor: '#000', textShadowRadius: 2 },
  columnCount: { fontSize: 12, marginTop: 6 },
  cutBadge: { marginTop: 4, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  cutBadgeText: { fontSize: 11, fontWeight: '700' },
  timerWrap: { marginTop: 12 },
  timerText: { fontWeight: '700', fontSize: 13 },
  timerDanger: { color: '#ef4444' },
  timerHint: { fontSize: 11 },
  timerTrack: { height: 8, borderRadius: 4, marginTop: 5, overflow: 'hidden' },
  timerFill: { height: 8, borderRadius: 4 },
  statusLine: { textAlign: 'center', marginVertical: 10, fontSize: 14, fontWeight: '700' },
  actionRow: { flexDirection: 'row', marginVertical: 5 },
  actionPrimary: { borderRadius: 12, height: 42, flex: 1 },
  actionTitle: { fontWeight: '700', fontSize: 13 },
  actionOutline: { borderRadius: 12, height: 42, flex: 1 },
  actionOutlineTitle: { fontWeight: '700', fontSize: 12 },
  note: { marginTop: 12, fontSize: 11, textAlign: 'center' },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  helpCard: { width: '100%', borderRadius: 20, padding: 22 },
  resultCard: { width: '100%', borderRadius: 22, padding: 24, alignItems: 'center' },
  modalTitle: { fontSize: 20, fontWeight: '800', marginBottom: 12 },
  helpText: { fontSize: 13, lineHeight: 22, marginBottom: 18 },
  faceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', width: '100%', marginBottom: 8 },
  faceSide: { alignItems: 'center', flex: 1 },
  faceCrown: { fontSize: 20, marginTop: -6 },
  faceName: { fontSize: 12, fontWeight: '700', marginTop: 6, textAlign: 'center' },
  resultTitle: { marginTop: 10, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  resultWinner: { fontSize: 14, marginTop: 4 },
  resultStats: { flexDirection: 'row', marginVertical: 18 },
  resultStat: { alignItems: 'center', paddingHorizontal: 18 },
  resultStatValue: { fontSize: 17, fontWeight: '800' },
  resultStatLabel: { fontSize: 11, marginTop: 2 },
  smallButton: { borderRadius: 12, height: 44, width: '100%' },
  smallButtonTitle: { fontWeight: '700' },
  outlineButton: { borderRadius: 12, height: 44, width: '100%', borderWidth: 1.5 },
  outlineTitle: { fontWeight: '700' },
});
