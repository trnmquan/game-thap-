/**
 * components/HistoryComponent.js
 * SwipeListView + chip lọc + Modal chi tiết trận (Move Log) + badge offline.
 */
import React from 'react';
import {
  View, Text, StyleSheet, Alert, RefreshControl, TouchableOpacity, Modal, ScrollView, Platform,
} from 'react-native';
import { SwipeListView } from 'react-native-swipe-list-view';
// date-fns: formatting/parse ngày createdAt của trận.
import { format, isValid, parseISO } from 'date-fns';
import { connect } from 'react-redux';
import * as Animatable from 'react-native-animatable';
import { fetchMatches, deleteMatch, startGame, resetGame } from '../redux/ActionCreators';
import { getTheme } from '../shared/theme';
import { isWinningPosition } from '../shared/nimAI'; // Dùng lại để phát hiện nước sai (blunder).
import PlayerAvatar from './PlayerAvatar';

// 3 chip lọc: tất cả / đấu bot / 2 người.
const FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'bot', label: 'Đấu Bot' },
  { key: 'pvp', label: '2 Người' },
];

/** Format createdAt (ISO string hoặc timestamp) thành 'dd/MM/yyyy - HH:mm'. */
function formatDate(value) {
  try {
    const date = typeof value === 'string' ? parseISO(value) : new Date(value);
    return isValid(date) ? format(date, 'dd/MM/yyyy - HH:mm') : String(value);
  } catch (e) {
    return String(value);
  }
}

/** Format duration (ms) thành 'X phút Y giây' hoặc 'Y giây'. */
function formatDuration(ms) {
  if (!ms || ms < 0) return '0 giây';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m} phút ${s} giây` : `${s} giây`;
}

/** Đánh dấu nước đi làm mất thế thắng (so sánh thế trước/sau bằng XOR + Misère). */
function annotateMoves(moves, rule) {
  if (!Array.isArray(moves)) return []; // Trận cũ không có moves → trả mảng rỗng.
  let board = null;
  return moves.map((m, i) => {
    const before = i === 0 ? null : (moves[i - 1].boardAfter || null); // Thế trước = boardAfter của nước trước.
    // Nước đầu không có boardBefore → lấy boardAfter rồi cộng lại số đĩa đã cắt.
    let boardBefore = before;
    if (!boardBefore && Array.isArray(m.boardAfter)) {
      boardBefore = m.boardAfter.slice();
      boardBefore[m.col - 1] += m.cutCount; // col ở dạng 1-based → trừ 1.
    }
    let blunder = false;
    if (boardBefore && Array.isArray(m.boardAfter)) {
      const wasWinning = isWinningPosition(boardBefore, rule);   // Trước: người đi đang thắng.
      const nowWinning = isWinningPosition(m.boardAfter, rule);  // Sau: người SẮP TỚI đang thắng.
      // Đang giữ thế thắng mà đi xong đưa đối thủ vào thế thắng → nước sai chí mạng.
      blunder = wasWinning && nowWinning;
    }
    board = m.boardAfter; // Biến board chỉ để tracking (không dùng ngoài map).
    return { ...m, blunder };
  });
}

class HistoryComponent extends React.Component {
  constructor(props) {
    super(props);
    this.state = { filter: 'all', detail: null }; // detail = trận đang xem trong Modal.
  }

  componentDidMount() {
    this.props.fetchMatches(); // Tải lại lịch sử mỗi lần vào màn.
  }

  /** Alert xác nhận rồi dispatch deleteMatch(id). */
  handleDelete = (id, name) => {
    Alert.alert(
      'Xóa trận đấu?',
      `Trận "${name}" sẽ bị xóa vĩnh viễn${String(id).startsWith('local-') ? ' (dữ liệu cục bộ)' : ''}.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            const result = await this.props.deleteMatch(id);
            if (!result.ok) Alert.alert('Lỗi', result.errMess);
            else this.setState((s) => ({ detail: s.detail && s.detail.id === id ? null : s.detail }));
          },
        },
      ]
    );
  };

  /** Tái đấu: dùng lại board/rule/mode của trận cũ, random người đi trước, sang GameScreen. */
  handleRematch = (match) => {
    if (!match) return;
    const boardInit = Array.isArray(match.boardInit) ? match.boardInit : [3, 5, 7];
    this.props.resetGame();
    this.props.startGame({
      mode: match.mode || 'pvp',
      difficulty: match.difficulty || null,
      opponentName: match.opponentName || 'Player 2',
      player1Name: match.player1Name || 'Người chơi 1',
      player1Avatar: '👤',
      player2Avatar: '🧑',
      board: boardInit.slice(),
      boardInit: boardInit.slice(),
      boardKey: 'classic', // Không lưu boardKey trong record → mặc định classic.
      rule: match.rule || 'misere',
      firstTurn: 'random', // Đảo người đi trước.
      player2Name: match.opponentName || 'Player 2',
    });
    this.setState({ detail: null });
    this.props.navigation.navigate('GameScreen');
  };

  /* ---------------- Render ---------------- */

  /** Header: tiêu đề + 3 chip lọc. */
  renderHeader = (t) => (
    <View style={styles.header}>
      <Text style={[styles.title, { color: t.primary }]}>LỊCH SỬ TRẬN</Text>
      <View style={styles.chipRow}>
        {FILTERS.map((f) => {
          const active = this.state.filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => this.setState({ filter: f.key })}
              style={[
                styles.chip,
                { backgroundColor: active ? t.primary : t.surfaceAlt, borderColor: active ? t.primary : t.border },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? '#fff' : t.textMuted }]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  /** Banner khi fetch lỗi: hiện dữ liệu local + nút thử lại. */
  renderOfflineBanner = (t) => {
    const { errMess } = this.props;
    if (!errMess) return null;
    return (
      <View style={[styles.banner, { backgroundColor: t.surfaceAlt, borderColor: t.warning }]}>
        <Text style={{ flex: 1, color: t.textMuted, fontSize: 11 }}>
          Đang xem dữ liệu trên máy — không kết nối được server
        </Text>
        <TouchableOpacity
          onPress={() => this.props.fetchMatches()}
          style={[styles.retryBtn, { backgroundColor: t.primary }]}
        >
          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>Thử lại</Text>
        </TouchableOpacity>
      </View>
    );
  };

  /** Item ẩn phía sau khi vuốt trái: nút Xóa. */
  renderHiddenItem = (data, t) => (
    <View style={[styles.rowBack, { backgroundColor: t.danger }]}>
      <View style={styles.backSpacer} />
      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => this.handleDelete(data.item.id, data.item.opponentName)}
      >
        <Text style={{ fontSize: 16 }}>🗑️</Text>
        <Text style={styles.deleteText}>Xóa</Text>
      </TouchableOpacity>
    </View>
  );

  /** 1 dòng trận trong danh sách: avatar, winner, tên, ngày, số lượt, luật, cột, chế độ. */
  renderItem = ({ item }, t) => (
    <TouchableOpacity
      activeOpacity={0.85}
      style={[styles.listItem, { backgroundColor: t.surface, shadowColor: t.shadow }]}
      onPress={() => this.setState({ detail: item })} // Mở Modal chi tiết.
    >
      <PlayerAvatar
        avatar={item.mode === 'bot' ? '🤖' : '🧑'}
        size={38}
        fallback="🧑"
        backgroundColor={t.surfaceAlt}
        borderColor={t.border}
      />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={[styles.itemTitle, { color: t.text }]}>
          {item.winner ? `🏆 ${item.winner}` : 'Trận đấu'}
        </Text>
        <Text style={[styles.itemSub, { color: t.textMuted }]}>
          {item.player1Name} vs {item.opponentName}
        </Text>
        <Text style={[styles.itemMeta, { color: t.placeholder }]}>
          {formatDate(item.createdAt)} · {item.totalMoves} lượt · {item.rule === 'misere' ? 'Misère' : 'Normal'}
        </Text>
        <Text style={[styles.itemMeta, { color: t.placeholder }]}>
          Cột {Array.isArray(item.boardInit) ? item.boardInit.join('-') : '?'} · {item.mode === 'bot' ? `Bot ${item.difficulty || ''}` : 'PvP'}
        </Text>
      </View>
      <Text style={{ color: t.placeholder, fontSize: 14 }}>›</Text>
    </TouchableOpacity>
  );

  /** Modal slide-up: tóm tắt trận + nhật ký nước đi + 3 nút hành động. */
  renderDetailModal = (t) => {
    const { detail } = this.state;
    if (!detail) return null;
    const moves = annotateMoves(detail.moves, detail.rule); // Gắn cờ blunder cho từng nước.
    return (
      <Modal visible transparent animationType="slide" onRequestClose={() => this.setState({ detail: null })}>
        <View style={[styles.modalOverlay, { backgroundColor: t.overlay }]}>
          <View style={[styles.detailCard, { backgroundColor: t.surface }]}>
            <ScrollView contentContainerStyle={{ paddingBottom: 8 }}>
              {/* Tóm tắt */}
              <Text style={[styles.detailTitle, { color: t.text }]}>Chi tiết trận đấu</Text>
              <View style={styles.summaryRow}>
                <View style={styles.summarySide}>
                  <PlayerAvatar avatar="👤" size={44} fallback="👤" backgroundColor={t.surfaceAlt} borderColor={t.border} />
                  <Text style={[styles.summaryName, { color: t.text }]} numberOfLines={1}>{detail.player1Name}</Text>
                </View>
                <Text style={{ color: t.primary, fontWeight: '900', fontSize: 16 }}>VS</Text>
                <View style={styles.summarySide}>
                  <PlayerAvatar avatar={detail.mode === 'bot' ? '🤖' : '🧑'} size={44} fallback="🧑" backgroundColor={t.surfaceAlt} borderColor={t.border} />
                  <Text style={[styles.summaryName, { color: t.text }]} numberOfLines={1}>{detail.opponentName}</Text>
                </View>
              </View>

              <View style={styles.infoGrid}>
                <Text style={[styles.infoLine, { color: t.textMuted }]}>🏆 Người thắng: <Text style={{ color: t.text }}>{detail.winner || '—'}</Text></Text>
                <Text style={[styles.infoLine, { color: t.textMuted }]}>🔁 Tổng lượt: <Text style={{ color: t.text }}>{detail.totalMoves ?? '?'}</Text></Text>
                <Text style={[styles.infoLine, { color: t.textMuted }]}>⏱ Thời lượng: <Text style={{ color: t.text }}>{formatDuration(detail.duration)}</Text></Text>
                <Text style={[styles.infoLine, { color: t.textMuted }]}>📜 Luật: <Text style={{ color: t.text }}>{detail.rule === 'misere' ? 'Misère' : 'Normal'}</Text></Text>
                <Text style={[styles.infoLine, { color: t.textMuted }]}>🧱 Bộ cột: <Text style={{ color: t.text }}>{Array.isArray(detail.boardInit) ? detail.boardInit.join('-') : '?'}</Text></Text>
                <Text style={[styles.infoLine, { color: t.textMuted }]}>🎮 Chế độ: <Text style={{ color: t.text }}>{detail.mode === 'bot' ? `Bot ${detail.difficulty || ''}` : 'PvP'}</Text></Text>
                <Text style={[styles.infoLine, { color: t.textMuted }]}>📅 {formatDate(detail.createdAt)}</Text>
              </View>

              {/* Move log */}
              <Text style={[styles.detailSection, { color: t.primary }]}>Nhật ký nước đi</Text>
              {moves.length === 0 ? (
                <Text style={{ color: t.textMuted, fontSize: 12, fontStyle: 'italic' }}>
                  Trận cũ chưa có dữ liệu nhật ký nước đi
                </Text>
              ) : moves.map((m, idx) => (
                <View
                  key={`${idx}-${m.turn}`}
                  style={[
                    styles.moveRow,
                    { borderColor: m.blunder ? t.warning : t.border, backgroundColor: t.surfaceAlt },
                  ]}
                >
                  <Text style={[styles.moveTurn, { color: t.primary }]}>#{m.turn}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.moveText, { color: t.text }]}>
                      {m.player === 'player' ? detail.player1Name : detail.opponentName} cắt cột {m.col} · {m.cutCount} đĩa
                    </Text>
                    <Text style={[styles.moveBoard, { color: t.textMuted }]}>
                      Còn lại: {Array.isArray(m.boardAfter) ? m.boardAfter.join(' – ') : '?'}
                    </Text>
                    {m.blunder ? (
                      <Text style={{ color: t.warning, fontSize: 11, fontWeight: '700' }}>
                        ⚠ Nước bước ngoặt — đánh mất thế thắng
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </ScrollView>

            {/* Hành động */}
            <View style={styles.detailActions}>
              <TouchableOpacity
                style={[styles.detailAction, { backgroundColor: t.primary }]}
                onPress={() => this.handleRematch(detail)}
              >
                <Text style={styles.detailActionText}>🔁 Tái đấu</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.detailAction, { backgroundColor: t.danger }]}
                onPress={() => this.handleDelete(detail.id, detail.opponentName)}
              >
                <Text style={styles.detailActionText}>🗑️ Xóa</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.detailAction, { backgroundColor: t.surfaceAlt }]}
                onPress={() => this.setState({ detail: null })}
              >
                <Text style={[styles.detailActionText, { color: t.text }]}>Đóng</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  render() {
    const { matches, loading, darkMode } = this.props;
    const { filter } = this.state;
    const t = getTheme(darkMode);
    const data = filter === 'all' ? matches : matches.filter((m) => m.mode === filter); // Lọc theo chip.

    return (
      <View style={[styles.container, { backgroundColor: t.background }]}>
        <SwipeListView
          data={data}
          keyExtractor={(item) => String(item.id)}
          renderItem={(row) => this.renderItem(row, t)}
          renderHiddenItem={(row) => this.renderHiddenItem(row, t)}
          rightOpenValue={-84}    // Vuốt trái 84px để lộ nút xóa.
          disableRightSwipe
          ListHeaderComponent={this.renderHeader(t)}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => this.props.fetchMatches()} // Kéo xuống → fetch lại.
              tintColor={t.primary}
              colors={[t.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={{ fontSize: 38 }}>📜</Text>
              <Text style={[styles.emptyText, { color: t.textMuted }]}>Chưa có trận nào. Kéo xuống để tải lại.</Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 48 }}
        />
        {this.renderOfflineBanner(t)}
        <View style={[styles.tipBar, { backgroundColor: t.background }]}>
          <Text style={[styles.tip, { color: t.placeholder }]}>Vuốt sang trái một trận để xóa · Chạm để xem chi tiết</Text>
        </View>
        {this.renderDetailModal(t)}
      </View>
    );
  }
}

// mapStateToProps: lấy matches/loading/errMess + darkMode từ store.
const mapStateToProps = (state) => ({
  matches: state.matches.matches,
  loading: state.matches.loading,
  errMess: state.matches.errMess,
  darkMode: state.settings.darkMode,
});

export default connect(mapStateToProps, { fetchMatches, deleteMatch, startGame, resetGame })(HistoryComponent);

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: 16 },
  title: { fontSize: 20, fontWeight: '800', letterSpacing: 1 },
  chipRow: { flexDirection: 'row', marginTop: 12 },
  chip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8,
  },
  chipText: { fontSize: 12, fontWeight: '700' },
  listItem: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, marginVertical: 5, marginHorizontal: 12, padding: 12,
    shadowOpacity: 0.12, shadowRadius: 4, elevation: 2,
  },
  itemTitle: { fontSize: 14, fontWeight: '700' },
  itemSub: { fontSize: 12, marginTop: 2 },
  itemMeta: { fontSize: 11, marginTop: 2 },
  rowBack: {
    alignItems: 'center', flex: 1, flexDirection: 'row',
    borderRadius: 12, marginVertical: 5, marginHorizontal: 12,
  },
  backSpacer: { flex: 1 },
  deleteButton: { width: 84, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: '#fff', fontSize: 11, marginTop: 2 },
  empty: { alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 13, marginTop: 12, textAlign: 'center' },
  banner: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: 12, padding: 10, borderRadius: 10, borderWidth: 1,
  },
  retryBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  tipBar: { paddingVertical: 10, paddingHorizontal: 16 },
  tip: { fontSize: 11, textAlign: 'center' },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' }, // Modal trượt từ dưới lên.
  detailCard: {
    maxHeight: '85%', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18,
  },
  detailTitle: { fontSize: 19, fontWeight: '800', marginBottom: 14 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginBottom: 14 },
  summarySide: { alignItems: 'center', flex: 1 },
  summaryName: { fontSize: 12, fontWeight: '700', marginTop: 6, textAlign: 'center' },
  infoGrid: { marginBottom: 12 },
  infoLine: { fontSize: 12, lineHeight: 22 },
  detailSection: { fontSize: 14, fontWeight: '700', marginTop: 6, marginBottom: 8 },
  moveRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 8,
  },
  moveTurn: { width: 40, fontSize: 12, fontWeight: '800' },
  moveText: { fontSize: 12, fontWeight: '600' },
  moveBoard: { fontSize: 11, marginTop: 2 },
  detailActions: { flexDirection: 'row', marginTop: 10 },
  detailAction: {
    flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4,
  },
  detailActionText: { color: '#fff', fontWeight: '700', fontSize: 12 },
});
