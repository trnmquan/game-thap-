/**
 * components/ProfileComponent.js — Class Component.
 * Sửa displayName/avatar (emoji hoặc ảnh chụp), Dark Mode, timer.
 */
import React from 'react';
import {
  View, Text, ScrollView, Switch, StyleSheet, Alert, TouchableOpacity, Platform,
} from 'react-native';
import { Card, Input, Button } from 'react-native-elements';
import { connect } from 'react-redux';
import {
  updateProfile, toggleDarkMode, toggleTimer,
} from '../redux/ActionCreators';
import { AVATARS } from '../shared/avatars';
import { getTheme } from '../shared/theme';
import { pickAvatarFromCamera, pickAvatarFromLibrary } from '../shared/avatarPicker';
import PlayerAvatar from './PlayerAvatar';

class ProfileComponent extends React.Component {
  // State local khởi tạo từ currentUser (guest): tên, avatar, cờ saving.
  constructor(props) {
    super(props);
    const user = props.currentUser;
    this.state = {
      displayName: user ? user.displayName : '',
      avatar: user && user.avatar ? user.avatar : AVATARS[0],
      saving: false,
    };
  }

  // Khi currentUser đổi (vd. vừa updateProfile) → đồng bộ lại state local.
  componentDidUpdate(prevProps) {
    if (prevProps.currentUser !== this.props.currentUser && this.props.currentUser) {
      this.setState({
        displayName: this.props.currentUser.displayName,
        avatar: this.props.currentUser.avatar || AVATARS[0],
      });
    }
  }

// Guest: ô tên bị khóa cứng là 'Khách' (editable=!isGuest); chỉ đổi avatar.
  /** Validate tên → dispatch updateProfile → Alert kết quả. */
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

  /** Chụp selfie → data URI → set vào state (chưa lưu, đợi bấm Lưu). */
  handleCamera = async () => {
    const uri = await pickAvatarFromCamera();
    if (uri) this.setState({ avatar: uri });
  };

  /** Chọn ảnh thư viện → data URI → set vào state. */
  handleLibrary = async () => {
    const uri = await pickAvatarFromLibrary();
    if (uri) this.setState({ avatar: uri });
  };

  /** Grid 16 emoji AVATARS, chạm chọn → set state. */
  renderAvatarGrid = (t) => (
    <View style={styles.avatarGrid}>
      {AVATARS.map((a) => (
        <TouchableOpacity
          key={a}
          style={[
            styles.avatarChip,
            { backgroundColor: t.surfaceAlt, borderColor: this.state.avatar === a ? t.primary : 'transparent' },
          ]}
          onPress={() => this.setState({ avatar: a })}
        >
          <Text style={styles.avatarEmoji}>{a}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  render() {
    const { currentUser, darkMode, timerEnabled, errMess } = this.props;
    const { displayName, saving, avatar } = this.state;
    const isGuest = !currentUser || currentUser.isGuest;
    const t = getTheme(darkMode);

    return (
      <ScrollView
        style={[styles.container, { backgroundColor: t.background }]}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <PlayerAvatar
            avatar={avatar}
            size={84}
            fallback="🙂"
            borderColor={t.primary}
            backgroundColor={t.surfaceAlt}
          />
          <Text style={[styles.title, { color: t.text }]}>
            {currentUser ? currentUser.displayName : 'Khách'}
          </Text>
          <Text style={[styles.subtitle, { color: t.textMuted }]}>
            {isGuest ? 'Chế độ Khách — lưu cục bộ' : `@${currentUser.username}`}
          </Text>
        </View>

        <Card containerStyle={[styles.card, { backgroundColor: t.surface }]}>
          <Card.Title style={[styles.cardTitle, { color: t.primary }]}>Hồ sơ</Card.Title>
          <Input
            placeholder={isGuest ? 'Khách (cố định)' : 'Tên hiển thị'}
            value={isGuest ? 'Khách' : displayName}
            onChangeText={(v) => this.setState({ displayName: v })}
            editable={!isGuest}
            containerStyle={styles.inputWrap}
            inputStyle={{ color: t.text }}
            placeholderTextColor={t.placeholder}
          />

          <View style={styles.photoButtons}>
            <TouchableOpacity style={[styles.photoBtn, { backgroundColor: t.primary }]} onPress={this.handleCamera}>
              <Text style={styles.photoBtnText}>📷 Chụp mặt</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.photoBtn, { backgroundColor: t.surfaceAlt }]} onPress={this.handleLibrary}>
              <Text style={[styles.photoBtnText, { color: t.text }]}>🖼️ Chọn ảnh</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.sectionLabel, { color: t.textMuted }]}>Hoặc chọn avatar emoji</Text>
          {this.renderAvatarGrid(t)}
          <Text style={[styles.photoNote, { color: t.placeholder }]}>
            📌 Ảnh chụp được lưu cục bộ trên máy, phục vụ chơi trực tiếp.
          </Text>
          {errMess ? <Text style={styles.error}>{errMess}</Text> : null}
          <Button
            title={saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            onPress={this.handleSave}
            loading={saving}
            disabled={saving}
            buttonStyle={[styles.saveButton, { backgroundColor: t.primaryStrong }]}
            titleStyle={styles.saveTitle}
          />
        </Card>

        <Card containerStyle={[styles.card, { backgroundColor: t.surface }]}>
          <Card.Title style={[styles.cardTitle, { color: t.primary }]}>Cài đặt</Card.Title>

          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.settingLabel, { color: t.text }]}>Dark Mode</Text>
              <Text style={[styles.settingHint, { color: t.placeholder }]}>Giao diện tối / sáng toàn app</Text>
            </View>
            <Switch
              value={darkMode}
              onValueChange={() => this.props.toggleDarkMode()}
              trackColor={{ false: t.switchTrackOff, true: '#6366f1' }}
              thumbColor="#f8fafc"
            />
          </View>

          <View style={[styles.separator, { backgroundColor: t.border }]} />

          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.settingLabel, { color: t.text }]}>Đồng hồ 15s/lượt</Text>
              <Text style={[styles.settingHint, { color: t.placeholder }]}>Hết giờ tự cắt ngẫu nhiên</Text>
            </View>
            <Switch
              value={timerEnabled}
              onValueChange={() => this.props.toggleTimer()}
              trackColor={{ false: t.switchTrackOff, true: '#6366f1' }}
              thumbColor="#f8fafc"
            />
          </View>
        </Card>

        <Text style={[styles.note, { color: t.placeholder }]}>
          Chế độ khách — hồ sơ và lịch sử lưu cục bộ trên máy.
        </Text>
      </ScrollView>
    );
  }
}

// mapStateToProps: lấy user, darkMode, timerEnabled, errMess từ store.
const mapStateToProps = (state) => ({
  currentUser: state.auth.currentUser,
  darkMode: state.settings.darkMode,
  timerEnabled: state.settings.timerEnabled,
  errMess: state.auth.errMess,
});

export default connect(mapStateToProps, {
  updateProfile, toggleDarkMode, toggleTimer,
})(ProfileComponent);

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  header: { alignItems: 'center', paddingVertical: 16 },
  title: { marginTop: 12, fontSize: 21, fontWeight: '800' },
  subtitle: { fontSize: 12, marginTop: 4 },
  card: { borderRadius: 16, borderWidth: 0, padding: 14, marginHorizontal: 0, marginBottom: 14 },
  cardTitle: { fontSize: 15, fontWeight: '700', textAlign: 'left', paddingBottom: 6 },
  inputWrap: { paddingHorizontal: 0, marginBottom: 6 },
  photoButtons: { flexDirection: 'row', marginBottom: 8 },
  photoBtn: {
    flex: 1, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginHorizontal: 3,
  },
  photoBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  sectionLabel: { fontSize: 12, marginBottom: 6 },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  avatarChip: {
    width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    margin: 4, borderWidth: 2,
  },
  avatarEmoji: { fontSize: 24 },
  photoNote: { fontSize: 10, marginTop: 8 },
  error: { color: '#f87171', fontSize: 12, marginVertical: 6 },
  saveButton: { borderRadius: 12, height: 44, marginTop: 10 },
  saveTitle: { fontWeight: '700' },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  settingLabel: { fontSize: 14, fontWeight: '600' },
  settingHint: { fontSize: 11, marginTop: 2 },
  separator: { height: 1, marginVertical: 4 },
  note: { fontSize: 11, textAlign: 'center', marginTop: 18 },
});
