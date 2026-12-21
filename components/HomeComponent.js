/**
 * components/HomeComponent.js — Class Component.
 * Trang chủ & thiết lập trước trận: mode, difficulty, board, rule, first turn,
 * avatar đối thủ (chụp/chọn/emoji), đối thủ gần đây, VS Splash trước khi vào bàn.
 */
import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Switch, StyleSheet, Alert, Modal, Platform,
} from 'react-native';
import { Card, Button, Input } from 'react-native-elements';
import { Picker } from '@react-native-picker/picker';
import { connect } from 'react-redux';
import * as Animatable from 'react-native-animatable';
import {
  startGame, resetGame, fetchMatches, setPlayer2Avatar, addRecentOpponent,
} from '../redux/ActionCreators';
import { getBoardFromPreset, resolveFirstTurn } from '../shared/nimAI';
import { pickAvatarFromCamera, pickAvatarFromLibrary } from '../shared/avatarPicker';
import { AVATARS } from '../shared/avatars';
import { getTheme } from '../shared/theme';
import PlayerAvatar from './PlayerAvatar';

// ⚠️ Hiện tại CHỈ còn chế độ 2 người chung máy. Code Bot vẫn còn ở engine/nimAI.
const MODES = [
  { key: 'pvp', title: '2 Người (Pass & Play)', emoji: '👥', color: '#0ea5e9' },
];

// Nhãn hiển thị cho 4 bộ cột trong Picker.
const BOARD_LABELS = {
  classic: '(3, 5, 7) — Cổ điển',
  quick: '(1, 3, 5) — Nhanh',
  tense: '(4, 6, 8) — Căng thẳng',
  random: 'Ngẫu nhiên (2–8 / cột)',
};

const DIFFICULTY_LABELS = { easy: 'Dễ', medium: 'Trung bình', hard: 'Khó' };

class HomeComponent extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      mode: 'pvp',
      difficulty: 'medium',
      boardKey: 'classic',
      misere: true,
      firstTurn: 'player',
      player2Name: 'Player 2',
      showVs: false,
      vsBoard: null,
      showEmojiPicker: false,
    };
    this.vsTimeout = null;
  }

  // Tải lịch sử (cập nhật đối thủ gần đây).
  componentDidMount() {
    this.props.fetchMatches();
  }

  componentWillUnmount() {
    // Tránh navigate sang GameScreen sau khi rời màn.
    if (this.vsTimeout) clearTimeout(this.vsTimeout);
  }

  /* ---------------- Avatar đối thủ ---------------- */

  /** Lưu avatar P2 vào Redux (slice opponents). */
  applyAvatar = (avatar) => {
    this.props.setPlayer2Avatar(avatar);
  };

  /** Chụp selfie → data URI → lưu làm avatar P2. */
  handleCamera = async () => {
    const uri = await pickAvatarFromCamera();
    if (uri) this.applyAvatar(uri);
  };

  /** Chọn ảnh trong thư viện → data URI → lưu làm avatar P2. */
  handleLibrary = async () => {
    const uri = await pickAvatarFromLibrary();
    if (uri) this.applyAvatar(uri);
  };

  /** Alert 4 lựa chọn: camera / thư viện / emoji / đóng. */
  openAvatarMenu = () => {
    Alert.alert(
      'Avatar Người chơi 2',
      'Chọn cách đặt ảnh đại diện',
      [
        { text: 'Chụp selfie', onPress: this.handleCamera },
        { text: 'Chọn từ thư viện', onPress: this.handleLibrary },
        { text: 'Chọn Emoji', onPress: () => this.setState({ showEmojiPicker: true }) },
        { text: 'Đóng', style: 'cancel' },
      ]
    );
  };

  /* ---------------- Bắt đầu ván ---------------- */

  /** Từ state local + props Redux, tạo config đầy đủ cho Redux game. */
  buildConfig = () => {
    const { mode, difficulty, boardKey, misere, firstTurn, player2Name } = this.state;
    const { currentUser, player2Avatar } = this.props;
    // Bot thì tên tự động "Bot (Độ khó)", không thì dùng tên user nhập.
    const opponentName = mode === 'bot'
      ? `Bot (${DIFFICULTY_LABELS[difficulty]})`
      : (player2Name.trim() || 'Player 2');

    // Mảng mới từ preset/random.
    const board = getBoardFromPreset(boardKey);
    return {
      mode,
      difficulty: mode === 'bot' ? difficulty : null,
      opponentName,
      player1Name: currentUser ? currentUser.displayName : 'Khách',
      player1Avatar: currentUser ? currentUser.avatar : '👤',
      player2Avatar: mode === 'bot' ? '🤖' : (player2Avatar || '🧑'),
      board,
      boardInit: board.slice(),
      boardKey,
      rule: misere ? 'misere' : 'normal',
      firstTurn: resolveFirstTurn(firstTurn),
      player2Name: opponentName,
    };
  };

  /** Reset ván cũ, tạo ván mới, hiện VS splash 1.5s rồi chuyển màn. */
  handleStart = () => {
    const config = this.buildConfig();
    // Lưu đối thủ gần đây (chỉ tên + avatar, không lưu moves/base64 nặng trùng lặp).
    if (config.mode === 'pvp') {
      this.props.addRecentOpponent({ name: config.opponentName, avatar: config.player2Avatar });
    }
    // Dọn state ván cũ trước.
    this.props.resetGame();
    // Tạo ván mới (active=true).
    this.props.startGame(config);
    this.setState({ showVs: true, vsBoard: config });
    this.vsTimeout = setTimeout(() => {
      this.vsTimeout = null;
      this.setState({ showVs: false });
      this.props.navigation.navigate('GameScreen');
    }, 1500);
  };

  /* ---------------- Render ---------------- */

  /** 1 thẻ chế độ (hiện chỉ có PvP). */
  renderModeCard = (item, t) => {
    const active = this.state.mode === item.key;
    return (
      <TouchableOpacity
        key={item.key}
        style={[
          styles.modeCard,
          { borderColor: active ? item.color : t.border, backgroundColor: active ? t.surfaceAlt : t.surface },
        ]}
        onPress={() => this.setState({ mode: item.key })}
        activeOpacity={0.8}
      >
        <Text style={{ fontSize: 22 }}>{item.emoji}</Text>
        <Text style={[styles.modeTitle, { color: active ? t.text : t.textMuted }]}>{item.title}</Text>
      </TouchableOpacity>
    );
  };

  /** Chip đối thủ gần đây: chạm → điền tên + avatar vào state/store. */
  renderRecentOpponents = (t) => {
    const { recentOpponents } = this.props;
    if (!recentOpponents || recentOpponents.length === 0) return null;
    return (
      <View style={styles.recentWrap}>
        <Text style={[styles.recentLabel, { color: t.textMuted }]}>Bạn chơi gần đây</Text>
        <View style={styles.recentRow}>
          {recentOpponents.map((o) => (
            <TouchableOpacity
              key={o.name}
              style={styles.recentItem}
              onPress={() => {
                this.setState({ player2Name: o.name });
                this.applyAvatar(o.avatar);
              }}
            >
              <PlayerAvatar avatar={o.avatar} size={36} fallback="🧑" backgroundColor={t.surfaceAlt} />
              <Text numberOfLines={1} style={[styles.recentName, { color: t.textMuted }]}>{o.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  /** Modal chọn emoji avatar cho P2 (grid AVATARS). */
  renderEmojiPicker = (t) => (
    <Modal
      visible={this.state.showEmojiPicker}
      transparent
      animationType="fade"
      onRequestClose={() => this.setState({ showEmojiPicker: false })}
    >
      <View style={[styles.modalOverlay, { backgroundColor: t.overlay }]}>
        <View style={[styles.emojiCard, { backgroundColor: t.surface }]}>
          <Text style={[styles.emojiTitle, { color: t.text }]}>Chọn Emoji avatar</Text>
          <View style={styles.emojiGrid}>
            {AVATARS.map((a) => (
              <TouchableOpacity
                key={a}
                style={[styles.emojiChip, { backgroundColor: t.surfaceAlt }]}
                onPress={() => {
                  this.applyAvatar(a);
                  this.setState({ showEmojiPicker: false });
                }}
              >
                <Text style={{ fontSize: 24 }}>{a}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Button
            title="Đóng"
            type="outline"
            onPress={() => this.setState({ showEmojiPicker: false })}
            buttonStyle={{ borderColor: t.primary, borderRadius: 12, height: 44, marginTop: 12 }}
            titleStyle={{ color: t.primary, fontWeight: '700' }}
          />
        </View>
      </View>
    </Modal>
  );

  /** VS splash: 2 avatar + chữ VS + luật + người đi trước (hiện 1.5s). */
  renderVsSplash = (t) => {
    const cfg = this.state.vsBoard;
    // Chưa bấm Bắt đầu → không render.
    if (!cfg) return null;
    return (
      <Modal visible={this.state.showVs} transparent animationType="fade">
        <View style={[styles.vsOverlay, { backgroundColor: t.overlay }]}>
          <View style={styles.vsRow}>
            <Animatable.View animation="fadeInLeft" duration={700} style={styles.vsSide}>
              <PlayerAvatar avatar={cfg.player1Avatar} size={84} fallback="👤" borderColor={t.primary} backgroundColor={t.surfaceAlt} />
              <Text style={[styles.vsName, { color: t.text }]} numberOfLines={1}>{cfg.player1Name}</Text>
            </Animatable.View>
            <Animatable.Text animation="zoomIn" duration={900} style={[styles.vsText, { color: t.primary }]}>VS</Animatable.Text>
            <Animatable.View animation="fadeInRight" duration={700} style={styles.vsSide}>
              <PlayerAvatar avatar={cfg.player2Avatar} size={84} fallback="🧑" borderColor={t.warning} backgroundColor={t.surfaceAlt} />
              <Text style={[styles.vsName, { color: t.text }]} numberOfLines={1}>{cfg.opponentName}</Text>
            </Animatable.View>
          </View>
          <Text style={[styles.vsHint, { color: t.textMuted }]}>
            {cfg.rule === 'misere' ? 'Misère · lấy đĩa cuối THUA' : 'Normal · lấy đĩa cuối THẮNG'}
            {' · '}Đi trước: {cfg.firstTurn === 'player' ? cfg.player1Name : cfg.opponentName}
          </Text>
        </View>
      </Modal>
    );
  };

  render() {
    const { mode, difficulty, boardKey, misere, firstTurn, player2Name } = this.state;
    const { darkMode, player2Avatar } = this.props;
    const t = getTheme(darkMode);

    return (
      <ScrollView style={{ flex: 1, backgroundColor: t.background }} contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Text style={{ fontSize: 34 }}>🎮</Text>
          <Text style={[styles.heroTitle, { color: t.text }]}>TẠO VÁN MỚI</Text>
          <Text style={[styles.heroSub, { color: t.textMuted }]}>3 cột · lấy đĩa từ trên xuống · ai lấy cuối thua (Misère)</Text>
        </View>

        <Card containerStyle={[styles.card, { backgroundColor: t.surface }]}>
          <Card.Title style={[styles.cardTitle, { color: t.primary }]}>1. Chế độ chơi</Card.Title>
          <View style={styles.modeRow}>{MODES.map((m) => this.renderModeCard(m, t))}</View>

          {mode === 'bot' ? (
            <View style={styles.field}>
              <Text style={[styles.label, { color: t.text }]}>Độ khó Bot</Text>
              <View style={[styles.pickerBox, { backgroundColor: t.background, borderColor: t.border }]}>
                <Picker
                  selectedValue={difficulty}
                  onValueChange={(v) => this.setState({ difficulty: v })}
                  style={[styles.picker, { color: t.text }]}
                  dropdownIconColor={t.primary}
                  itemStyle={{ color: t.text, height: 120 }}
                >
                  <Picker.Item label="Dễ — đi ngẫu nhiên" value="easy" />
                  <Picker.Item label="Trung bình — 50% tối ưu" value="medium" />
                  <Picker.Item label="Khó — luôn tối ưu XOR" value="hard" />
                </Picker>
              </View>
            </View>
          ) : (
            <View style={styles.field}>
              <Text style={[styles.label, { color: t.text }]}>Người chơi 2</Text>
              <View style={styles.playerRow}>
                <TouchableOpacity onPress={this.openAvatarMenu} style={styles.avatarBtn}>
                  <PlayerAvatar avatar={player2Avatar} size={46} fallback="🧑" borderColor={t.primary} backgroundColor={t.surfaceAlt} />
                  <View style={[styles.camBadge, { backgroundColor: t.primary }]}>
                    <Text style={{ fontSize: 10 }}>📷</Text>
                  </View>
                </TouchableOpacity>
                <Input
                  placeholder="Player 2"
                  value={player2Name}
                  onChangeText={(v) => this.setState({ player2Name: v })}
                  containerStyle={[styles.inputWrap, { flex: 1 }]}
                  inputStyle={{ color: t.text }}
                  placeholderTextColor={t.placeholder}
                />
              </View>
              {this.renderRecentOpponents(t)}
            </View>
          )}
        </Card>

        <Card containerStyle={[styles.card, { backgroundColor: t.surface }]}>
          <Card.Title style={[styles.cardTitle, { color: t.primary }]}>2. Bộ cột</Card.Title>
          <View style={[styles.pickerBox, { backgroundColor: t.background, borderColor: t.border }]}>
            <Picker
              selectedValue={boardKey}
              onValueChange={(v) => this.setState({ boardKey: v })}
              style={[styles.picker, { color: t.text }]}
              dropdownIconColor={t.primary}
              itemStyle={{ color: t.text, height: 120 }}
            >
              {Object.keys(BOARD_LABELS).map((key) => (
                <Picker.Item key={key} label={BOARD_LABELS[key]} value={key} />
              ))}
            </Picker>
          </View>
        </Card>

        <Card containerStyle={[styles.card, { backgroundColor: t.surface }]}>
          <Card.Title style={[styles.cardTitle, { color: t.primary }]}>3. Luật chơi</Card.Title>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: t.text }]}>{misere ? 'Misère (mặc định)' : 'Normal'}</Text>
              <Text style={{ color: t.textMuted, fontSize: 12, marginTop: 4 }}>
                {misere ? 'Lấy đĩa cuối cùng → THUA' : 'Lấy đĩa cuối cùng → THẮNG'}
              </Text>
            </View>
            <Switch
              value={misere}
              onValueChange={(v) => this.setState({ misere: v })}
              trackColor={{ false: '#0ea5e9', true: '#6366f1' }}
              thumbColor="#f8fafc"
            />
          </View>
          <Text style={[styles.switchEndLabel, { color: t.placeholder }]}>
            {misere ? '↔ Tắt để chuyển sang Normal' : '↔ Bật để chuyển sang Misère'}
          </Text>
        </Card>

        <Card containerStyle={[styles.card, { backgroundColor: t.surface }]}>
          <Card.Title style={[styles.cardTitle, { color: t.primary }]}>4. Người đi trước</Card.Title>
          <View style={[styles.pickerBox, { backgroundColor: t.background, borderColor: t.border }]}>
            <Picker
              selectedValue={firstTurn}
              onValueChange={(v) => this.setState({ firstTurn: v })}
              style={[styles.picker, { color: t.text }]}
              dropdownIconColor={t.primary}
              itemStyle={{ color: t.text, height: 120 }}
            >
              <Picker.Item label="Người chơi 1" value="player" />
              <Picker.Item label="Người chơi 2 / Đối thủ" value="opponent" />
              <Picker.Item label="Ngẫu nhiên" value="random" />
            </Picker>
          </View>
        </Card>

        <Button
          title="▶  BẮT ĐẦU CHƠI"
          onPress={this.handleStart}
          buttonStyle={[styles.startButton, { backgroundColor: t.primaryStrong }]}
          titleStyle={styles.startTitle}
        />

        {this.renderEmojiPicker(t)}
        {this.renderVsSplash(t)}
      </ScrollView>
    );
  }
}

// mapStateToProps: lấy user, darkMode và dữ liệu opponents từ store.
const mapStateToProps = (state) => ({
  currentUser: state.auth.currentUser,
  darkMode: state.settings.darkMode,
  player2Avatar: state.opponents.player2Avatar,
  recentOpponents: state.opponents.recentOpponents,
});

// connect: inject props + action creators vào HomeComponent.
export default connect(mapStateToProps, {
  startGame, resetGame, fetchMatches, setPlayer2Avatar, addRecentOpponent,
})(HomeComponent);

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  hero: { alignItems: 'center', paddingVertical: 16 },
  heroTitle: { marginTop: 8, fontSize: 22, fontWeight: '800', letterSpacing: 1 },
  heroSub: { marginTop: 4, fontSize: 12, textAlign: 'center' },
  card: { borderRadius: 16, borderWidth: 0, padding: 14, marginHorizontal: 0, marginBottom: 14, elevation: 2 },
  cardTitle: { fontSize: 15, fontWeight: '700', textAlign: 'left', paddingBottom: 8 },
  modeRow: { flexDirection: 'row' },
  modeCard: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14, marginHorizontal: 4,
    borderRadius: 12, borderWidth: 2,
  },
  modeTitle: { marginTop: 8, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  field: { marginTop: 12 },
  label: { fontSize: 14, fontWeight: '600' },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  switchEndLabel: { fontSize: 11, marginTop: 8, textAlign: 'right' },
  pickerBox: { borderRadius: 10, marginTop: 8, borderWidth: 1, overflow: 'hidden' },
  picker: { height: Platform.OS === 'ios' ? 140 : 52 },
  inputWrap: { paddingHorizontal: 0, marginTop: 4, marginBottom: 0 },
  playerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  avatarBtn: { marginRight: 10 },
  camBadge: {
    position: 'absolute', right: -2, bottom: -2, width: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center',
  },
  recentWrap: { marginTop: 12 },
  recentLabel: { fontSize: 11, fontWeight: '600', marginBottom: 6 },
  recentRow: { flexDirection: 'row', flexWrap: 'wrap' },
  recentItem: { alignItems: 'center', marginRight: 14, width: 56 },
  recentName: { fontSize: 10, marginTop: 4, textAlign: 'center' },
  startButton: { borderRadius: 16, height: 56, marginTop: 6 },
  startTitle: { fontWeight: '800', fontSize: 17, letterSpacing: 1, color: '#fff' },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  emojiCard: { width: '100%', borderRadius: 20, padding: 20 },
  emojiTitle: { fontSize: 18, fontWeight: '800', marginBottom: 14 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  emojiChip: {
    width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', margin: 4,
  },
  vsOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  vsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  vsSide: { flex: 1, alignItems: 'center' },
  vsName: { marginTop: 10, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  vsText: { fontSize: 34, fontWeight: '900', marginHorizontal: 8 },
  vsHint: { marginTop: 30, fontSize: 12, textAlign: 'center' },
});
