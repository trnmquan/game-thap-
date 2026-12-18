/**
 * components/LeaderboardComponent.js — tổng hợp trực tiếp từ matches Redux.
 * Top 1–2–3 có huy chương font-awesome, RefreshControl.
 */
import React from 'react';
import {
  View, Text, StyleSheet, RefreshControl,
} from 'react-native';
import { VirtualizedView } from 'react-native-virtualized-view';
import * as Animatable from 'react-native-animatable';
import { Avatar, Card, Icon } from 'react-native-elements';
import { connect } from 'react-redux';
import { fetchMatches } from '../redux/ActionCreators';

const MEDALS = [
  { icon: 'trophy', color: '#fbbf24', rank: '1' },
  { icon: 'medal', color: '#cbd5e1', rank: '2' },
  { icon: 'medal', color: '#d97706', rank: '3' },
];

function computeStats(matches) {
  const map = new Map();
  matches.forEach((m) => {
    const name = m.player1Name || 'Khách';
    const entry = map.get(name) || { name, wins: 0, total: 0, streak: 0, bestStreak: 0, last: '' };
    entry.total += 1;
    if (m.winner === name) {
      entry.wins += 1;
      entry.streak += 1;
      entry.bestStreak = Math.max(entry.bestStreak, entry.streak);
    } else {
      entry.streak = 0;
    }
    if (String(m.createdAt) > entry.last) entry.last = String(m.createdAt);
    map.set(name, entry);
  });

  // Sắp theo createdAt trước để tính chuỗi thắng dài nhất theo thời gian.
  const ordered = matches.slice().sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const streaks = new Map();
  ordered.forEach((m) => {
    const name = m.player1Name || 'Khách';
    const cur = streaks.get(name) || { run: 0, best: 0 };
    if (m.winner === name) {
      cur.run += 1;
      cur.best = Math.max(cur.best, cur.run);
    } else {
      cur.run = 0;
    }
    streaks.set(name, cur);
  });

  return Array.from(map.values())
    .map((e) => ({
      ...e,
      bestStreak: streaks.get(e.name) ? streaks.get(e.name).best : e.bestStreak,
      rate: e.total ? Math.round((e.wins / e.total) * 100) : 0,
    }))
    .sort((a, b) => b.wins - a.wins || b.rate - a.rate || b.bestStreak - a.bestStreak);
}

class LeaderboardComponent extends React.Component {
  componentDidMount() {
    this.props.fetchMatches();
  }

  renderRow = (entry, index) => {
    const medal = index < 3 ? MEDALS[index] : null;
    const { darkMode } = this.props;
    return (
      <AnimatableCard
        key={entry.name}
        entry={entry}
        index={index}
        medal={medal}
        darkMode={darkMode}
      />
    );
  };

  render() {
    const { matches, loading, errMess, darkMode } = this.props;
    const ranked = computeStats(matches);

    return (
      <View style={[styles.container, { backgroundColor: darkMode ? '#0f172a' : '#f8fafc' }]}>
        <VirtualizedView
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => this.props.fetchMatches()}
              tintColor="#818cf8"
              colors={['#818cf8']}
            />
          }
          contentContainerStyle={styles.content}
        >
          <Text style={styles.title}>BẢNG XẾP HẠNG</Text>
          <Text style={styles.subtitle}>Tổng hợp từ {matches.length} trận đã lưu</Text>

          {ranked.length === 0 ? (
            <View style={styles.empty}>
              <Icon name="trophy" type="font-awesome" size={42} color="#475569" />
              <Text style={styles.emptyText}>Chưa có dữ liệu. Hãy chơi vài trận!</Text>
            </View>
          ) : ranked.map(this.renderRow)}

          {errMess ? <Text style={styles.error}>{errMess}</Text> : null}
        </VirtualizedView>
      </View>
    );
  }
}

/** Card từng người — Function Component gọn nhẹ. */
function AnimatableCard({ entry, index, medal, darkMode }) {
  return (
    <Animatable.View animation={medal ? 'bounceIn' : 'fadeIn'} duration={500} delay={index * 80}>
      <Card containerStyle={[
        styles.card,
        { backgroundColor: darkMode ? '#1e293b' : '#ffffff' },
        index === 0 && styles.cardFirst,
      ]}
      >
        <View style={styles.row}>
          <Text style={[styles.rank, { color: medal ? medal.color : '#64748b' }]}>
            {medal ? <Icon name={medal.icon} type="font-awesome" size={20} color={medal.color} /> : `#${index + 1}`}
          </Text>
          <Avatar
            rounded
            title={entry.name.charAt(0).toUpperCase()}
            size={44}
            containerStyle={{ backgroundColor: '#4f46e5', marginHorizontal: 12 }}
            titleStyle={{ color: '#fff', fontWeight: '700' }}
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: darkMode ? '#f8fafc' : '#0f172a' }]} numberOfLines={1}>
              {entry.name}
            </Text>
            <Text style={styles.detail}>
              {entry.wins}/{entry.total} thắng · {entry.rate}% win rate
            </Text>
          </View>
          <View style={styles.streakBox}>
            <Text style={styles.streakValue}>{entry.bestStreak}</Text>
            <Text style={styles.streakLabel}>chuỗi</Text>
          </View>
        </View>
      </Card>
    </Animatable.View>
  );
}

const mapStateToProps = (state) => ({
  matches: state.matches.matches,
  loading: state.matches.loading,
  errMess: state.matches.errMess,
  darkMode: state.settings.darkMode,
});

export default connect(mapStateToProps, { fetchMatches })(LeaderboardComponent);

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 30 },
  title: { color: '#a5b4fc', fontSize: 22, fontWeight: '800', letterSpacing: 1 },
  subtitle: { color: '#64748b', fontSize: 12, marginTop: 4, marginBottom: 16 },
  card: { borderRadius: 16, borderWidth: 0, padding: 12, marginHorizontal: 0, marginBottom: 10, elevation: 3 },
  cardFirst: { borderWidth: 2, borderColor: '#fbbf24' },
  row: { flexDirection: 'row', alignItems: 'center' },
  rank: { width: 30, alignItems: 'center', fontSize: 16, fontWeight: '800' },
  name: { fontSize: 15, fontWeight: '700' },
  detail: { color: '#94a3b8', fontSize: 12, marginTop: 3 },
  streakBox: { alignItems: 'center', marginLeft: 8 },
  streakValue: { color: '#a5b4fc', fontSize: 18, fontWeight: '800' },
  streakLabel: { color: '#64748b', fontSize: 10 },
  empty: { alignItems: 'center', padding: 50 },
  emptyText: { color: '#64748b', fontSize: 13, marginTop: 14, textAlign: 'center' },
  error: { color: '#f87171', fontSize: 12, textAlign: 'center', marginTop: 10 },
});
