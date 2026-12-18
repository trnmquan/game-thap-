/**
 * components/GameComponent.js — Class Component, bàn chơi Misère Nim.
 * 3D disks, preview, cascade, PanResponder, timer, undo, hint, Bot AI, modal kết quả.
 */
import React from 'react';
import {
  View, Text, StyleSheet, Animated, PanResponder, Modal,
  TouchableOpacity, ScrollView, Alert,
} from 'react-native';
import * as Animatable from 'react-native-animatable';
import { Avatar, Icon, Button } from 'react-native-elements';
import { connect } from 'react-redux';

import {
  applyMove, undoMove, finishGame, useHint, startGame, resetGame,
  addMatch,
} from '../redux/ActionCreators';
import { BOT_AVATAR, GUEST_AVATAR } from '../shared/avatars';
import { getBotMove, getHint, randomMove, totalDisks, resolveFirstTurn } from '../shared/nimAI';

const COLUMN_COLORS = [
  { main: '#f97316', dark: '#9a3412', light: '#fdba74' }, // cam
  { main: '#14b8a6', dark: '#115e59', light: '#99f6e4' }, // xanh ngọc
  { main: '#a855f7', dark: '#6b21a8', light: '#d8b4fe' }, // tím
];

const TURN_SECONDS = 15;
const HINT_LIMIT = 2;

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

    if (game.winner && !this.resultSaved) {
      this.resultSaved = true;
      this.persistMatch();
      // eslint-disable-next-line no-unused-vars
      this.setState({ showResult: true, selected: null });
    }
  }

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

  replayEntrance = () => {
    if (this.boardRef && this.boardRef.current && this.boardRef.current.zoomIn) {
      this.boardRef.current.zoomIn(600);
    }
    this.syncTurnTimer(true);
  };

  /* ---------------- Timer ---------------- */

  clearTurnTimer = () => {
    if (this.turnTimer) {
      clearInterval(this.turnTimer);
      this.turnTimer = null;
    }
  };

  cancelBot = () => {
    if (this.botTimeout) {
      clearTimeout(this.botTimeout);
      this.botTimeout = null;
    }
    this.botScheduledFor = null;
    if (this.state.botThinking) this.setState({ botThinking: false });
  };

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

  handleTimeout = () => {
    const { game } = this.props;
    if (!this.canAct()) return;
    const move = randomMove(game.piles);
    if (!move) return;
    this.setState({ statusText: 'Hết giờ! Tự động cắt ngẫu nhiên.' });
    this.executeMove(move, game.turn);
  };

  /* ---------------- Bot ---------------- */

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

  canAct = () => {
    const { game } = this.props;
    const { isAnimating, botThinking } = this.state;
    if (!game.active || game.winner || isAnimating || this.animatingRef || botThinking) return false;
    if (game.config.mode === 'bot' && game.turn !== 'player') return false;
    return true;
  };

  getDisplayName = (side) => {
    const { game, currentUser } = this.props;
    if (!game.config) return side;
    if (side === 'player') return game.config.player1Name || (currentUser ? currentUser.displayName : 'Khách');
    return game.config.opponentName || 'Đối thủ';
  };

  getAvatar = (side) => {
    const { game, currentUser } = this.props;
    if (side === 'player') {
      if (currentUser && currentUser.avatar) return currentUser.avatar;
      return GUEST_AVATAR;
    }
    return game.config && game.config.mode === 'bot' ? BOT_AVATAR : '🧑';
  };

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

  handleCancelSelection = () => {
    this.setState({ selected: null, statusText: '' });
  };

  /* ---------------- Thực thi nước đi ---------------- */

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
    this.hintTimeout = setTimeout(() => this.setState({ hint: null }), 2600);
  };

  /* ---------------- Kết thúc ván ---------------- */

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

  persistMatch = () => {
    const { game } = this.props;
    if (!game.result) return;
    const winnerName = this.getDisplayName(game.result.winner);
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
    });
  };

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

  handleChangeSettings = () => {
    this.clearTurnTimer();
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

  renderStatusCard = (side) => {
    const { game, darkMode } = this.props;
    const active = game.active && game.turn === side && !game.winner;
    const label = this.getDisplayName(side);
    return (
      <View
        style={[
          styles.statusCard,
          { backgroundColor: darkMode ? '#1e293b' : '#ffffff' },
          active && styles.statusCardActive,
        ]}
      >
        <Avatar
          size={38}
          rounded
          title={this.getAvatar(side)}
          titleStyle={{ fontSize: 20 }}
          containerStyle={{ backgroundColor: darkMode ? '#334155' : '#e2e8f0' }}
        />
        <View style={{ marginLeft: 8, flex: 1 }}>
          <Text style={[styles.statusName, { color: darkMode ? '#f8fafc' : '#0f172a' }]} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.statusScore}>Đã cắt {this.capturedBy(side)} đĩa</Text>
        </View>
        {active && <View style={styles.turnDot} />}
      </View>
    );
  };

  renderTimer = () => {
    const { timerEnabled, darkMode } = this.props;
    if (!timerEnabled) return null;
    const danger = this.state.seconds < 5;
    const ratio = Math.max(0, this.state.seconds / TURN_SECONDS);
    return (
      <View style={styles.timerWrap}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={[styles.timerText, danger && styles.timerDanger]}>
            ⏱ {this.state.seconds}s
          </Text>
          <Text style={styles.timerHint}>15 giây / lượt</Text>
        </View>
        <View style={[styles.timerTrack, { backgroundColor: darkMode ? '#334155' : '#e2e8f0' }]}>
          <Animatable.View
            animation={danger ? 'pulse' : undefined}
            iterationCount="infinite"
            style={[
              styles.timerFill,
              { width: `${ratio * 100}%`, backgroundColor: danger ? '#ef4444' : '#818cf8' },
            ]}
          />
        </View>
      </View>
    );
  };

  renderDisk = (pile, index, color) => {
    const { selected, hint, isAnimating } = this.state;
    const key = `${pile}-${index}`;
    if (!this.diskValues[key]) this.diskValues[key] = new Animated.Value(1);
    const animValue = this.diskValues[key];
    const isSelected = selected && selected.pile === pile && selected.index === index;
    const isHint = hint && hint.pile === pile && hint.index === index;
    const isEndgame = totalDisks(this.props.game.piles) <= 3;
    const width = 118 + index * 7;

    return (
      <Animatable.View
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

  renderColumn = (pile) => {
    const { game, darkMode } = this.props;
    const height = game.piles[pile] || 0;
    const color = COLUMN_COLORS[pile];
    const selectedHere = this.state.selected && this.state.selected.pile === pile;
    const cutCount = selectedHere ? height - this.state.selected.index : 0;

    return (
      <View key={pile} style={styles.columnWrap}>
        <View
          style={[
            styles.column,
            { backgroundColor: darkMode ? '#0b1220' : '#f1f5f9' },
            selectedHere && { borderColor: '#ef4444', borderWidth: 2 },
          ]}
        >
          <View style={styles.pole} />
          <View style={styles.disksArea}>
            {Array.from({ length: height }).map((_, index) =>
              this.renderDisk(pile, index, color))}
          </View>
          <View style={[styles.base, { backgroundColor: color.dark }]} />
        </View>
        <Text style={[styles.columnCount, { color: darkMode ? '#cbd5e1' : '#334155' }]}>
          {height} đĩa
        </Text>
        {selectedHere ? (
          <Animatable.View animation="zoomIn" duration={300} style={styles.cutBadge}>
            <Text style={styles.cutBadgeText}>Cắt {cutCount} đĩa</Text>
          </Animatable.View>
        ) : null}
      </View>
    );
  };

  renderHelpModal = () => {
    const { darkMode } = this.props;
    const misere = this.props.game.config && this.props.game.config.rule === 'misere';
    return (
      <Modal visible={this.state.showHelp} transparent animationType="fade" onRequestClose={() => this.setState({ showHelp: false })}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => this.setState({ showHelp: false })}>
          <Animatable.View animation="zoomIn" duration={300} style={[styles.helpCard, { backgroundColor: darkMode ? '#1e293b' : '#fff' }]}>
            <Text style={[styles.modalTitle, { color: darkMode ? '#f8fafc' : '#0f172a' }]}>Luật chơi</Text>
            <Text style={styles.helpText}>
              • Chọn 1 disk: disk đó và mọi disk phía trên nó trong cùng cột bị loại.{'\n'}
              • Chạm 1 lần để chọn (đỏ + "Cắt N đĩa"), chạm lại hoặc nhấn Xác nhận để cắt.{'\n'}
              • Vuốt ngang một disk hơn 60px để cắt ngay.{'\n'}
              • {misere ? 'Misère: người lấy đĩa CUỐI CÙNG sẽ THUA.' : 'Normal: người lấy đĩa CUỐI CÙNG sẽ THẮNG.'}{'\n'}
              • Bot: Dễ = random, Trung bình = 50% tối ưu, Khó = luôn dùng Nim-sum XOR.{'\n'}
              • Gợi ý tối đa 2 lần/ván. Hoàn tác 1 bước (PvP) hoặc cả cặp với Bot.
            </Text>
            <Button title="Đã hiểu" onPress={() => this.setState({ showHelp: false })} buttonStyle={styles.smallButton} titleStyle={styles.smallButtonTitle} />
          </Animatable.View>
        </TouchableOpacity>
      </Modal>
    );
  };

  renderResultModal = () => {
    const { game, darkMode } = this.props;
    if (!game.result) return null;
    const winnerName = this.getDisplayName(game.result.winner);
    const isPlayerWinner = game.result.winner === 'player';
    return (
      <Modal visible={this.state.showResult} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <Animatable.View animation="bounceIn" duration={900} style={[styles.resultCard, { backgroundColor: darkMode ? '#1e293b' : '#fff' }]}>
            <Icon
              name={isPlayerWinner ? 'trophy' : 'sad-tear'}
              type="font-awesome-5"
              size={52}
              color={isPlayerWinner ? '#fbbf24' : '#f87171'}
            />
            <Text style={[styles.resultTitle, { color: darkMode ? '#f8fafc' : '#0f172a' }]}>
              {isPlayerWinner ? 'BẠN THẮNG!' : 'BẠN THUA!'}
            </Text>
            <Text style={styles.resultWinner}>Người thắng: {winnerName}</Text>
            <View style={styles.resultStats}>
              <View style={styles.resultStat}><Text style={styles.resultStatValue}>{game.result.totalMoves}</Text><Text style={styles.resultStatLabel}>Tổng lượt</Text></View>
              <View style={styles.resultStat}><Text style={styles.resultStatValue}>{formatDuration(game.result.duration)}</Text><Text style={styles.resultStatLabel}>Thời gian</Text></View>
            </View>
            <Button title="Chơi lại ngay" onPress={this.handleReplay} buttonStyle={styles.smallButton} titleStyle={styles.smallButtonTitle} />
            <Button title="Đổi thiết lập" type="outline" onPress={this.handleChangeSettings} buttonStyle={styles.outlineButton} titleStyle={styles.outlineTitle} containerStyle={{ marginTop: 10 }} />
          </Animatable.View>
        </View>
      </Modal>
    );
  };

  render() {
    const { game, darkMode, currentUser } = this.props;

    if (!game.active && !game.winner) {
      return (
        <View style={[styles.emptyContainer, { backgroundColor: darkMode ? '#0f172a' : '#f8fafc' }]}>
          <Icon name="star" type="font-awesome" size={54} color="#64748b" />
          <Text style={[styles.emptyTitle, { color: darkMode ? '#e2e8f0' : '#0f172a' }]}>Chưa có ván đấu</Text>
          <Text style={styles.emptySub}>Vào Trang chủ để thiết lập và bắt đầu chơi.</Text>
          <Button
            title="Đi tới Trang chủ"
            onPress={() => this.props.navigation.navigate('HomeScreen')}
            buttonStyle={styles.smallButton}
            titleStyle={styles.smallButtonTitle}
          />
        </View>
      );
    }

    const ruleText = game.config.rule === 'misere' ? 'Misère · lấy cuối THUA' : 'Normal · lấy cuối THẮNG';
    const endgame = totalDisks(game.piles) <= 3 && game.piles.some((n) => n > 0);

    return (
      <ScrollView
        style={[styles.container, { backgroundColor: darkMode ? '#0f172a' : '#f8fafc' }]}
        contentContainerStyle={styles.content}
      >
        <View style={styles.topRow}>
          {this.renderStatusCard('player')}
          <TouchableOpacity style={styles.helpButton} onPress={() => this.setState({ showHelp: true })}>
            <Icon name="question" type="font-awesome" size={18} color="#a5b4fc" />
          </TouchableOpacity>
          {this.renderStatusCard('opponent')}
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaText}>{ruleText}</Text>
          <Text style={styles.metaText}>{game.config.boardInit.join(' – ')}</Text>
        </View>

        {endgame ? (
          <Animatable.View animation="shake" iterationCount="infinite" duration={900}>
            <Text style={styles.endgameText}>⚠ Cao trào — còn ≤ 3 đĩa!</Text>
          </Animatable.View>
        ) : null}

        <Animatable.View ref={this.boardRef} style={styles.boardShell}>
          <View style={styles.boardSurface}>
            {game.piles.map((_, pile) => this.renderColumn(pile))}
          </View>
        </Animatable.View>

        {this.renderTimer()}

        <Text style={[styles.statusLine, { color: darkMode ? '#a5b4fc' : '#4f46e5' }]}>
          {this.state.botThinking
            ? 'Bot đang suy nghĩ...'
            : (this.state.statusText || (game.turn === 'player' ? 'Lượt của bạn' : `Lượt của ${this.getDisplayName('opponent')}`))}
        </Text>

        <View style={styles.actionRow}>
          <Button
            title="Xác nhận cắt"
            onPress={this.confirmSelection}
            disabled={!this.state.selected || !this.canAct()}
            buttonStyle={styles.actionPrimary}
            titleStyle={styles.actionTitle}
            icon={{ type: 'font-awesome', name: 'scissors', color: '#fff', size: 13 }}
          />
          <Button
            title="Hủy chọn"
            type="outline"
            onPress={this.handleCancelSelection}
            disabled={!this.state.selected}
            buttonStyle={styles.actionOutline}
            titleStyle={styles.actionOutlineTitle}
            containerStyle={{ marginHorizontal: 4 }}
          />
        </View>

        <View style={styles.actionRow}>
          <Button
            title={`Gợi ý (${HINT_LIMIT - game.hintsUsed})`}
            type="outline"
            onPress={this.handleHint}
            disabled={!this.canAct() || game.hintsUsed >= HINT_LIMIT}
            buttonStyle={styles.actionOutline}
            titleStyle={styles.actionOutlineTitle}
            containerStyle={{ marginRight: 4 }}
          />
          <Button
            title="Hoàn tác"
            type="outline"
            onPress={this.handleUndo}
            disabled={!game.active || !!game.winner || game.history.length === 0 || this.state.isAnimating}
            buttonStyle={styles.actionOutline}
            titleStyle={styles.actionOutlineTitle}
            containerStyle={{ marginLeft: 4 }}
          />
        </View>

        <Text style={styles.note}>
          {currentUser && currentUser.isGuest ? 'Khách: trận được lưu cục bộ.' : 'Trận đấu được lưu vào lịch sử.'}
          {' '}Vuốt disk sang trái/phải để cắt ngay.
        </Text>

        {this.renderHelpModal()}
        {this.renderResultModal()}
      </ScrollView>
    );
  }
}

const mapStateToProps = (state) => ({
  game: state.game,
  currentUser: state.auth.currentUser,
  darkMode: state.settings.darkMode,
  timerEnabled: state.settings.timerEnabled,
});

export default connect(mapStateToProps, {
  applyMove, undoMove, finishGame, useHint, startGame, resetGame, addMatch,
})(GameComponent);

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 14, paddingBottom: 32 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { marginTop: 14, fontSize: 20, fontWeight: '700' },
  emptySub: { color: '#94a3b8', fontSize: 13, marginVertical: 12, textAlign: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  statusCard: {
    flex: 1, flexDirection: 'row', alignItems: 'center', padding: 8,
    borderRadius: 14, borderWidth: 2, borderColor: 'transparent',
  },
  statusCardActive: {
    borderColor: '#818cf8',
    shadowColor: '#818cf8', shadowOpacity: 0.7, shadowRadius: 10, elevation: 8,
  },
  statusName: { fontSize: 13, fontWeight: '700' },
  statusScore: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  turnDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#818cf8', marginLeft: 4 },
  helpButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: '#312e81', marginHorizontal: 4 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 10 },
  metaText: { color: '#64748b', fontSize: 12 },
  endgameText: { color: '#f87171', fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  boardShell: {
    borderRadius: 22, padding: 10,
    backgroundColor: '#111827',
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 14, elevation: 10,
  },
  boardSurface: {
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end',
    borderRadius: 16, paddingVertical: 14, paddingHorizontal: 8,
    backgroundColor: '#0b1220',
  },
  columnWrap: { alignItems: 'center', flex: 1 },
  column: {
    width: '96%', height: 250, borderRadius: 14, alignItems: 'center',
    justifyContent: 'flex-end', paddingBottom: 14,
    borderWidth: 1, borderColor: '#1e293b',
  },
  pole: { position: 'absolute', bottom: 14, width: 12, height: 216, backgroundColor: '#78350f', borderRadius: 6, zIndex: 0 },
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
  cutBadge: { marginTop: 4, backgroundColor: '#7f1d1d', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  cutBadgeText: { color: '#fecaca', fontSize: 11, fontWeight: '700' },
  timerWrap: { marginTop: 12 },
  timerText: { color: '#a5b4fc', fontWeight: '700', fontSize: 13 },
  timerDanger: { color: '#ef4444' },
  timerHint: { color: '#64748b', fontSize: 11 },
  timerTrack: { height: 8, borderRadius: 4, marginTop: 5, overflow: 'hidden' },
  timerFill: { height: 8, borderRadius: 4 },
  statusLine: { textAlign: 'center', marginVertical: 10, fontSize: 14, fontWeight: '700' },
  actionRow: { flexDirection: 'row', marginVertical: 5 },
  actionPrimary: { backgroundColor: '#4f46e5', borderRadius: 12, height: 42, flex: 1 },
  actionTitle: { fontWeight: '700', fontSize: 13 },
  actionOutline: { borderColor: '#6366f1', borderRadius: 12, height: 42, flex: 1 },
  actionOutlineTitle: { color: '#a5b4fc', fontWeight: '700', fontSize: 12 },
  note: { marginTop: 12, color: '#64748b', fontSize: 11, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(2,6,23,0.8)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  helpCard: { width: '100%', borderRadius: 20, padding: 22 },
  resultCard: { width: '100%', borderRadius: 22, padding: 24, alignItems: 'center' },
  modalTitle: { fontSize: 20, fontWeight: '800', marginBottom: 12 },
  helpText: { color: '#cbd5e1', fontSize: 13, lineHeight: 22, marginBottom: 18 },
  resultTitle: { marginTop: 10, fontSize: 26, fontWeight: '900' },
  resultWinner: { color: '#a5b4fc', fontSize: 14, marginTop: 4 },
  resultStats: { flexDirection: 'row', marginVertical: 18 },
  resultStat: { alignItems: 'center', paddingHorizontal: 18 },
  resultStatValue: { color: '#f8fafc', fontSize: 17, fontWeight: '800' },
  resultStatLabel: { color: '#64748b', fontSize: 11, marginTop: 2 },
  smallButton: { backgroundColor: '#4f46e5', borderRadius: 12, height: 44, width: '100%' },
  smallButtonTitle: { fontWeight: '700' },
  outlineButton: { borderColor: '#6366f1', borderRadius: 12, height: 44, width: '100%' },
  outlineTitle: { color: '#a5b4fc', fontWeight: '700' },
});
