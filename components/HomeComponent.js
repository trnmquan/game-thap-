/**
 * components/HomeComponent.js — Class Component.
 * Trang chủ & thiết lập trước trận: mode, difficulty, board, rule, first turn.
 */
import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Switch, StyleSheet,
} from 'react-native';
import { Card, Button, Icon, Input } from 'react-native-elements';
import { Picker } from '@react-native-picker/picker';
import { connect } from 'react-redux';
import {
  startGame, resetGame, fetchMatches,
} from '../redux/ActionCreators';
import { getBoardFromPreset, resolveFirstTurn } from '../shared/nimAI';

const MODES = [
  { key: 'bot', title: 'Đấu với Bot', icon: 'android', color: '#6366f1' },
  { key: 'pvp', title: '2 Người (Pass & Play)', icon: 'users', color: '#0ea5e9' },
];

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
      mode: 'bot',
      difficulty: 'medium',
      boardKey: 'classic',
      misere: true,
      firstTurn: 'player',
      player2Name: 'Player 2',
    };
  }

  componentDidMount() {
    this.props.fetchMatches();
  }

  handleStart = () => {
    const { mode, difficulty, boardKey, misere, firstTurn, player2Name } = this.state;
    const { currentUser } = this.props;
    const opponentName = mode === 'bot'
      ? `Bot (${DIFFICULTY_LABELS[difficulty]})`
      : (player2Name.trim() || 'Player 2');

    const board = getBoardFromPreset(boardKey); // random chỉ gọi 1 lần ở đây
    const config = {
      mode,
      difficulty: mode === 'bot' ? difficulty : null,
      opponentName,
      player1Name: currentUser ? currentUser.displayName : 'Khách',
      board,
      boardInit: board.slice(),
      boardKey,
      rule: misere ? 'misere' : 'normal',
      firstTurn: resolveFirstTurn(firstTurn),
      player2Name: opponentName,
    };
    this.props.resetGame();
    this.props.startGame(config);
    this.props.navigation.navigate('GameScreen');
  };

  renderModeCard = (item) => {
    const active = this.state.mode === item.key;
    return (
      <TouchableOpacity
        key={item.key}
        style={[styles.modeCard, active && { borderColor: item.color, backgroundColor: '#1e293b' }]}
        onPress={() => this.setState({ mode: item.key })}
        activeOpacity={0.8}
      >
        <Icon name={item.icon} type="font-awesome" size={22} color={active ? item.color : '#64748b'} />
        <Text style={[styles.modeTitle, active && { color: '#f8fafc' }]}>{item.title}</Text>
      </TouchableOpacity>
    );
  };

  render() {
    const {
      mode, difficulty, boardKey, misere, firstTurn, player2Name,
    } = this.state;

    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Icon name="star" type="font-awesome" size={30} color="#a5b4fc" />
          <Text style={styles.heroTitle}>TẠO VÁN MỚI</Text>
          <Text style={styles.heroSub}>3 cột · lấy đĩa từ trên xuống · ai lấy cuối thua (Misère)</Text>
        </View>

        <Card containerStyle={styles.card}>
          <Card.Title style={styles.cardTitle}>1. Chế độ chơi</Card.Title>
          <View style={styles.modeRow}>{MODES.map(this.renderModeCard)}</View>

          {mode === 'bot' ? (
            <View style={styles.field}>
              <Text style={styles.label}>Độ khó Bot</Text>
              <View style={styles.pickerBox}>
                <Picker
                  selectedValue={difficulty}
                  onValueChange={(v) => this.setState({ difficulty: v })}
                  style={styles.picker}
                  dropdownIconColor="#a5b4fc"
                >
                  <Picker.Item label="Dễ — đi ngẫu nhiên" value="easy" />
                  <Picker.Item label="Trung bình — 50% tối ưu" value="medium" />
                  <Picker.Item label="Khó — luôn tối ưu XOR" value="hard" />
                </Picker>
              </View>
            </View>
          ) : (
            <View style={styles.field}>
              <Text style={styles.label}>Tên Người chơi 2</Text>
              <Input
                placeholder="Player 2"
                value={player2Name}
                onChangeText={(v) => this.setState({ player2Name: v })}
                containerStyle={styles.inputWrap}
                inputStyle={styles.inputText}
                placeholderTextColor="#64748b"
                leftIcon={{ type: 'font-awesome', name: 'user', color: '#64748b' }}
              />
            </View>
          )}
        </Card>

        <Card containerStyle={styles.card}>
          <Card.Title style={styles.cardTitle}>2. Bộ cột</Card.Title>
          <View style={styles.pickerBox}>
            <Picker
              selectedValue={boardKey}
              onValueChange={(v) => this.setState({ boardKey: v })}
              style={styles.picker}
              dropdownIconColor="#a5b4fc"
            >
              {Object.keys(BOARD_LABELS).map((key) => (
                <Picker.Item key={key} label={BOARD_LABELS[key]} value={key} />
              ))}
            </Picker>
          </View>
        </Card>

        <Card containerStyle={styles.card}>
          <Card.Title style={styles.cardTitle}>3. Luật chơi</Card.Title>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{misere ? 'Misère (mặc định)' : 'Normal'}</Text>
              <Text style={styles.hintText}>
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
          <Text style={styles.switchEndLabel}>
            {misere ? '↔ Tắt để chuyển sang Normal' : '↔ Bật để chuyển sang Misère'}
          </Text>
        </Card>

        <Card containerStyle={styles.card}>
          <Card.Title style={styles.cardTitle}>4. Người đi trước</Card.Title>
          <View style={styles.pickerBox}>
            <Picker
              selectedValue={firstTurn}
              onValueChange={(v) => this.setState({ firstTurn: v })}
              style={styles.picker}
              dropdownIconColor="#a5b4fc"
            >
              <Picker.Item label="Người chơi" value="player" />
              <Picker.Item label="Đối thủ" value="opponent" />
              <Picker.Item label="Ngẫu nhiên" value="random" />
            </Picker>
          </View>
        </Card>

        <Button
          title="BẮT ĐẦU CHƠI"
          onPress={this.handleStart}
          buttonStyle={styles.startButton}
          titleStyle={styles.startTitle}
          icon={{ type: 'font-awesome', name: 'play', color: '#fff', size: 15 }}
          iconRight
        />
      </ScrollView>
    );
  }
}

const mapStateToProps = (state) => ({ currentUser: state.auth.currentUser });

export default connect(mapStateToProps, { startGame, resetGame, fetchMatches })(HomeComponent);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  content: { padding: 16, paddingBottom: 40 },
  hero: { alignItems: 'center', paddingVertical: 16 },
  heroTitle: { marginTop: 8, color: '#f8fafc', fontSize: 22, fontWeight: '800', letterSpacing: 1 },
  heroSub: { marginTop: 4, color: '#94a3b8', fontSize: 12, textAlign: 'center' },
  card: {
    backgroundColor: '#1e293b', borderRadius: 16, borderWidth: 0,
    padding: 14, marginHorizontal: 0, marginBottom: 14,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, elevation: 4,
  },
  cardTitle: { color: '#a5b4fc', fontSize: 15, fontWeight: '700', textAlign: 'left', paddingBottom: 8 },
  modeRow: { flexDirection: 'row' },
  modeCard: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14, marginHorizontal: 4,
    borderRadius: 12, borderWidth: 2, borderColor: '#334155', backgroundColor: '#0f172a',
  },
  modeTitle: { marginTop: 8, color: '#94a3b8', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  field: { marginTop: 12 },
  label: { color: '#e2e8f0', fontSize: 14, fontWeight: '600' },
  hintText: { color: '#64748b', fontSize: 12, marginTop: 4 },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  switchEndLabel: { color: '#475569', fontSize: 11, marginTop: 8, textAlign: 'right' },
  pickerBox: {
    backgroundColor: '#0f172a', borderRadius: 10, marginTop: 8,
    borderWidth: 1, borderColor: '#334155', overflow: 'hidden',
  },
  picker: { color: '#e2e8f0', height: 52 },
  inputWrap: { paddingHorizontal: 0, marginTop: 4 },
  inputText: { color: '#f8fafc' },
  startButton: {
    backgroundColor: '#4f46e5', borderRadius: 16, height: 56, marginTop: 6,
    shadowColor: '#6366f1', shadowOpacity: 0.5, shadowRadius: 12, elevation: 8,
  },
  startTitle: { fontWeight: '800', fontSize: 17, letterSpacing: 1 },
});
