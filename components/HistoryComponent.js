/**
 * components/HistoryComponent.js — SwipeListView + RefreshControl + Picker lọc.
 * Không lồng FlatList trong ScrollView: dùng ListHeaderComponent của SwipeListView.
 */
import React from 'react';
import {
  View, Text, StyleSheet, Alert, RefreshControl, TouchableOpacity,
} from 'react-native';
import { SwipeListView } from 'react-native-swipe-list-view';
import { Picker } from '@react-native-picker/picker';
import { ListItem, Avatar, Icon } from 'react-native-elements';
import { format, isValid, parseISO } from 'date-fns';
import { connect } from 'react-redux';
import { fetchMatches, deleteMatch } from '../redux/ActionCreators';

function formatDate(value) {
  try {
    const date = typeof value === 'string' ? parseISO(value) : new Date(value);
    return isValid(date) ? format(date, 'dd/MM/yyyy - HH:mm') : String(value);
  } catch (e) {
    return String(value);
  }
}

class HistoryComponent extends React.Component {
  constructor(props) {
    super(props);
    this.state = { filter: 'all' };
  }

  componentDidMount() {
    this.props.fetchMatches();
  }

  handleDelete = (id, name) => {
    Alert.alert(
      'Xóa trận đấu?',
      `Trận "${name}" sẽ bị xóa vĩnh viễn${String(id).startsWith('local-') ? ' (dữ liệu cục bộ)' : ''}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'OK',
          style: 'destructive',
          onPress: async () => {
            const result = await this.props.deleteMatch(id);
            if (!result.ok) Alert.alert('Lỗi', result.errMess);
          },
        },
      ]
    );
  };

  renderHiddenItem = (data, rowMap) => (
    <View style={styles.rowBack}>
      <View style={styles.backSpacer} />
      <TouchableOpacity style={styles.deleteButton} onPress={() => this.handleDelete(data.item.id, data.item.opponentName)}>
        <Icon name="trash" type="font-awesome" size={18} color="#fff" />
        <Text style={styles.deleteText}>Xóa</Text>
      </TouchableOpacity>
    </View>
  );

  renderHeader = () => (
    <View style={styles.header}>
      <Text style={styles.title}>LỊCH SỬ TRẬN</Text>
      <View style={styles.pickerBox}>
        <Picker
          selectedValue={this.state.filter}
          onValueChange={(value) => this.setState({ filter: value })}
          style={styles.picker}
          dropdownIconColor="#a5b4fc"
        >
          <Picker.Item label="Tất cả" value="all" />
          <Picker.Item label="Đấu Bot" value="bot" />
          <Picker.Item label="2 Người" value="pvp" />
        </Picker>
      </View>
    </View>
  );

  renderItem = ({ item }) => (
    <ListItem containerStyle={styles.listItem}>
          <Avatar
            rounded
            icon={{ type: 'font-awesome', name: 'user', color: '#fff' }}
            containerStyle={{ backgroundColor: item.mode === 'bot' ? '#6366f1' : '#0ea5e9' }}
            size={38}
          />
      <ListItem.Content>
        <ListItem.Title style={styles.itemTitle}>
          {item.winner ? `🏆 ${item.winner}` : 'Trận đấu'}
        </ListItem.Title>
        <ListItem.Subtitle style={styles.itemSub}>
          {item.player1Name} vs {item.opponentName}
        </ListItem.Subtitle>
        <ListItem.Subtitle style={styles.itemMeta}>
          {formatDate(item.createdAt)} · {item.totalMoves} lượt · {item.rule === 'misere' ? 'Misère' : 'Normal'}
        </ListItem.Subtitle>
        <ListItem.Subtitle style={styles.itemMeta}>
          Cột {Array.isArray(item.boardInit) ? item.boardInit.join('-') : '?'} · {item.mode === 'bot' ? `Bot ${item.difficulty || ''}` : 'PvP'}
        </ListItem.Subtitle>
      </ListItem.Content>
      <Icon name="chevron-right" type="font-awesome" color="#64748b" size={14} />
    </ListItem>
  );

  render() {
    const { matches, loading, errMess, darkMode } = this.props;
    const { filter } = this.state;
    const data = filter === 'all' ? matches : matches.filter((m) => m.mode === filter);

    return (
      <View style={[styles.container, { backgroundColor: darkMode ? '#0f172a' : '#f8fafc' }]}>
        <SwipeListView
          data={data}
          keyExtractor={(item) => String(item.id)}
          renderItem={this.renderItem}
          renderHiddenItem={this.renderHiddenItem}
          rightOpenValue={-84}
          disableRightSwipe
          ListHeaderComponent={this.renderHeader()}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => this.props.fetchMatches()}
              tintColor="#818cf8"
              colors={['#818cf8']}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Icon name="history" type="font-awesome" size={38} color="#475569" />
              <Text style={styles.emptyText}>Chưa có trận nào. Kéo xuống để tải lại.</Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 24 }}
        />
        {errMess ? <Text style={styles.error}>{errMess}</Text> : null}
        <Text style={styles.tip}> Vuốt sang trái một trận để xóa.</Text>
      </View>
    );
  }
}

const mapStateToProps = (state) => ({
  matches: state.matches.matches,
  loading: state.matches.loading,
  errMess: state.matches.errMess,
  darkMode: state.settings.darkMode,
});

export default connect(mapStateToProps, { fetchMatches, deleteMatch })(HistoryComponent);

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: 16 },
  title: { color: '#a5b4fc', fontSize: 20, fontWeight: '800', letterSpacing: 1 },
  pickerBox: {
    marginTop: 12, borderRadius: 12, backgroundColor: '#1e293b',
    borderWidth: 1, borderColor: '#334155', overflow: 'hidden',
  },
  picker: { color: '#e2e8f0', height: 48 },
  listItem: {
    backgroundColor: '#1e293b', borderRadius: 12, marginVertical: 5,
    marginHorizontal: 12, borderWidth: 0,
  },
  itemTitle: { color: '#f8fafc', fontSize: 14, fontWeight: '700' },
  itemSub: { color: '#cbd5e1', fontSize: 12, marginTop: 2 },
  itemMeta: { color: '#64748b', fontSize: 11, marginTop: 2 },
  rowBack: { alignItems: 'center', backgroundColor: '#7f1d1d', flex: 1, flexDirection: 'row', borderRadius: 12, marginVertical: 5, marginHorizontal: 12 },
  backSpacer: { flex: 1 },
  deleteButton: { width: 84, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: '#fff', fontSize: 11, marginTop: 2 },
  empty: { alignItems: 'center', padding: 40 },
  emptyText: { color: '#64748b', fontSize: 13, marginTop: 12, textAlign: 'center' },
  error: { color: '#f87171', fontSize: 12, textAlign: 'center', padding: 8 },
  tip: { color: '#475569', fontSize: 11, textAlign: 'center', padding: 6 },
});
