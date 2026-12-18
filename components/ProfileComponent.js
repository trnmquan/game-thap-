/**
 * components/ProfileComponent.js — Class Component.
 * Sửa displayName/avatar PATCH /users/:id, Dark Mode, timer, đăng xuất.
 */
import React from 'react';
import {
  View, Text, ScrollView, Switch, StyleSheet, Alert, TouchableOpacity,
} from 'react-native';
import { Card, Input, Button, Avatar, Icon } from 'react-native-elements';
import { connect } from 'react-redux';
import {
  updateProfile, toggleDarkMode, toggleTimer, setRememberMe, logout,
} from '../redux/ActionCreators';
import { AVATARS } from '../shared/avatars';

class ProfileComponent extends React.Component {
  constructor(props) {
    super(props);
    const user = props.currentUser;
    this.state = {
      displayName: user ? user.displayName : '',
      avatar: user && user.avatar ? user.avatar : AVATARS[0],
      saving: false,
    };
  }

  componentDidUpdate(prevProps) {
    if (prevProps.currentUser !== this.props.currentUser && this.props.currentUser) {
      this.setState({
        displayName: this.props.currentUser.displayName,
        avatar: this.props.currentUser.avatar || AVATARS[0],
      });
    }
  }

  handleSave = async () => {
    const { displayName, avatar } = this.state;
    if (!displayName.trim()) {
      Alert.alert('Thiếu tên', 'Tên hiển thị không được để trống.');
      return;
    }
    const { currentUser, updateProfile } = this.props;
    if (!currentUser) return;
    this.setState({ saving: true });
    const result = await updateProfile(currentUser.id, {
      displayName: displayName.trim(),
      avatar,
    });
    this.setState({ saving: false });
    Alert.alert(
      result.ok ? 'Thành công' : 'Lỗi',
      result.ok
        ? (currentUser.isGuest ? 'Đã cập nhật hồ sơ cục bộ.' : 'Đã cập nhật hồ sơ.')
        : result.errMess
    );
  };

  handleLogout = () => {
    Alert.alert(
      'Đăng xuất?',
      'Bạn sẽ quay lại màn hình đăng nhập.',
      [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Đăng xuất', style: 'destructive', onPress: () => this.props.logout() },
      ]
    );
  };

  renderAvatarGrid = () => (
    <View style={styles.avatarGrid}>
      {AVATARS.map((a) => (
        <TouchableOpacity
          key={a}
          style={[styles.avatarChip, this.state.avatar === a && styles.avatarChipActive]}
          onPress={() => this.setState({ avatar: a })}
        >
          <Text style={styles.avatarEmoji}>{a}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  render() {
    const { currentUser, darkMode, timerEnabled, rememberMe, errMess } = this.props;
    const { displayName, saving } = this.state;
    const isGuest = !currentUser || currentUser.isGuest;

    return (
      <ScrollView
        style={[styles.container, { backgroundColor: darkMode ? '#0f172a' : '#f8fafc' }]}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <Avatar
            size={84}
            rounded
            title={this.state.avatar}
            titleStyle={{ fontSize: 42 }}
            containerStyle={{ backgroundColor: '#312e81', borderWidth: 2, borderColor: '#818cf8' }}
          />
          <Text style={[styles.title, { color: darkMode ? '#f8fafc' : '#0f172a' }]}>
            {currentUser ? currentUser.displayName : 'Khách'}
          </Text>
          <Text style={styles.subtitle}>
            {isGuest ? 'Chế độ Khách — lưu cục bộ' : `@${currentUser.username}`}
          </Text>
        </View>

        <Card containerStyle={[styles.card, { backgroundColor: darkMode ? '#1e293b' : '#ffffff' }]}>
          <Card.Title style={styles.cardTitle}>Hồ sơ</Card.Title>
          <Input
            placeholder={isGuest ? 'Khách (cố định)' : 'Tên hiển thị'}
            value={isGuest ? 'Khách' : displayName}
            onChangeText={(v) => this.setState({ displayName: v })}
            editable={!isGuest}
            containerStyle={styles.inputWrap}
            inputStyle={styles.inputText}
            placeholderTextColor="#64748b"
          />
          <Text style={styles.sectionLabel}>Chọn avatar</Text>
          {this.renderAvatarGrid()}
          {errMess ? <Text style={styles.error}>{errMess}</Text> : null}
          <Button
            title={saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            onPress={this.handleSave}
            loading={saving}
            disabled={saving}
            buttonStyle={styles.saveButton}
            titleStyle={styles.saveTitle}
          />
        </Card>

        <Card containerStyle={[styles.card, { backgroundColor: darkMode ? '#1e293b' : '#ffffff' }]}>
          <Card.Title style={styles.cardTitle}>Cài đặt</Card.Title>

          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.settingLabel, { color: darkMode ? '#f8fafc' : '#0f172a' }]}>Dark Mode</Text>
              <Text style={styles.settingHint}>Giao diện tối / sáng toàn app</Text>
            </View>
            <Switch
              value={darkMode}
              onValueChange={() => this.props.toggleDarkMode()}
              trackColor={{ false: '#cbd5e1', true: '#6366f1' }}
              thumbColor="#f8fafc"
            />
          </View>

          <View style={styles.separator} />

          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.settingLabel, { color: darkMode ? '#f8fafc' : '#0f172a' }]}>Đồng hồ 15s/lượt</Text>
              <Text style={styles.settingHint}>Hết giờ tự cắt ngẫu nhiên</Text>
            </View>
            <Switch
              value={timerEnabled}
              onValueChange={() => this.props.toggleTimer()}
              trackColor={{ false: '#475569', true: '#6366f1' }}
              thumbColor="#f8fafc"
            />
          </View>

          <View style={styles.separator} />

          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.settingLabel, { color: darkMode ? '#f8fafc' : '#0f172a' }]}>Ghi nhớ đăng nhập</Text>
              <Text style={styles.settingHint}>Tắt để không lưu phiên khi mở lại app</Text>
            </View>
            <Switch
              value={rememberMe}
              onValueChange={(v) => this.props.setRememberMe(v)}
              trackColor={{ false: '#475569', true: '#6366f1' }}
              thumbColor="#f8fafc"
            />
          </View>
        </Card>

        <Button
          title="Đăng xuất"
          onPress={this.handleLogout}
          buttonStyle={styles.logoutButton}
          titleStyle={styles.logoutTitle}
          icon={{ type: 'font-awesome', name: 'sign-out', color: '#fca5a5', size: 14 }}
        />

        <Text style={styles.note}>Mock auth — không dùng JWT. Mật khẩu không bao giờ được lưu ở client.</Text>
      </ScrollView>
    );
  }
}

const mapStateToProps = (state) => ({
  currentUser: state.auth.currentUser,
  darkMode: state.settings.darkMode,
  timerEnabled: state.settings.timerEnabled,
  rememberMe: state.auth.rememberMe,
  errMess: state.auth.errMess,
});

export default connect(mapStateToProps, {
  updateProfile, toggleDarkMode, toggleTimer, setRememberMe, logout,
})(ProfileComponent);

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  header: { alignItems: 'center', paddingVertical: 16 },
  title: { marginTop: 12, fontSize: 21, fontWeight: '800' },
  subtitle: { color: '#94a3b8', fontSize: 12, marginTop: 4 },
  card: { borderRadius: 16, borderWidth: 0, padding: 14, marginHorizontal: 0, marginBottom: 14 },
  cardTitle: { color: '#a5b4fc', fontSize: 15, fontWeight: '700', textAlign: 'left', paddingBottom: 6 },
  inputWrap: { paddingHorizontal: 0, marginBottom: 6 },
  inputText: { color: '#f8fafc' },
  sectionLabel: { color: '#94a3b8', fontSize: 12, marginBottom: 6 },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  avatarChip: {
    width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#0f172a', margin: 4, borderWidth: 2, borderColor: 'transparent',
  },
  avatarChipActive: { borderColor: '#818cf8', backgroundColor: '#312e81' },
  avatarEmoji: { fontSize: 24 },
  error: { color: '#f87171', fontSize: 12, marginVertical: 6 },
  saveButton: { backgroundColor: '#4f46e5', borderRadius: 12, height: 44, marginTop: 10 },
  saveTitle: { fontWeight: '700' },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  settingLabel: { fontSize: 14, fontWeight: '600' },
  settingHint: { color: '#64748b', fontSize: 11, marginTop: 2 },
  separator: { height: 1, backgroundColor: '#334155', marginVertical: 4 },
  logoutButton: { backgroundColor: '#7f1d1d', borderRadius: 12, height: 48 },
  logoutTitle: { fontWeight: '700', color: '#fee2e2' },
  note: { color: '#475569', fontSize: 11, textAlign: 'center', marginTop: 18 },
});
