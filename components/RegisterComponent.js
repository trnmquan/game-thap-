/**
 * components/RegisterComponent.js — Class Component, react-redux connect.
 * Validate rỗng / độ dài / trùng username (thực hiện trong register thunk).
 */
import React from 'react';
import {
  View, Text, ScrollView, KeyboardAvoidingView, Platform,
  StyleSheet, Alert, TouchableOpacity,
} from 'react-native';
import { Input, Button, Icon } from 'react-native-elements';
import { connect } from 'react-redux';
import { register, loginGuest } from '../redux/ActionCreators';
import { AVATARS } from '../shared/avatars';

class RegisterComponent extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      username: '',
      password: '',
      confirm: '',
      displayName: '',
      avatar: AVATARS[0],
    };
  }

  componentDidUpdate(prevProps) {
    // RootNavigation tự swap sang drawer; không reset navigation ở đây.
    if (!prevProps.currentUser && this.props.currentUser && __DEV__) {
      console.log('[Register] authenticated -> root navigator swapped');
    }
  }

  validate = () => {
    const { username, password, confirm, displayName } = this.state;
    if (!username.trim() || !password.trim() || !displayName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng điền tên đăng nhập, mật khẩu và tên hiển thị.');
      return false;
    }
    if (username.trim().length < 3) {
      Alert.alert('Tên đăng nhập quá ngắn', 'Tối thiểu 3 ký tự.');
      return false;
    }
    if (password.length < 6) {
      Alert.alert('Mật khẩu quá ngắn', 'Tối thiểu 6 ký tự.');
      return false;
    }
    if (password !== confirm) {
      Alert.alert('Mật khẩu không khớp', 'Vui lòng nhập lại mật khẩu xác nhận.');
      return false;
    }
    return true;
  };

  handleRegister = async () => {
    if (!this.validate()) return;
    const { username, password, displayName, avatar } = this.state;
    const result = await this.props.register({
      username: username.trim(),
      password,
      displayName: displayName.trim(),
      avatar,
    });
    if (!result.ok) Alert.alert('Đăng ký thất bại', result.errMess);
  };

  renderAvatarPicker = () => (
    <View style={styles.avatarRow}>
      {AVATARS.slice(0, 8).map((a) => (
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
    const { loading, errMess, currentUser } = this.props;
    const { username, password, confirm, displayName } = this.state;
    // Nếu vừa đăng ký xong, componentDidUpdate đã reset; tránh render nháy.
    if (currentUser && currentUser.username !== 'guest') return null;

    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Icon name="user" type="font-awesome" size={34} color="#a5b4fc" />
            <Text style={styles.title}>TẠO TÀI KHOẢN</Text>
          </View>

          <Input
            placeholder="Tên đăng nhập (tối thiểu 3 ký tự)"
            value={username}
            onChangeText={(text) => this.setState({ username: text })}
            leftIcon={{ type: 'font-awesome', name: 'user', color: '#94a3b8' }}
            autoCapitalize="none"
            containerStyle={styles.input}
            inputStyle={styles.inputText}
            placeholderTextColor="#64748b"
          />
          <Input
            placeholder="Tên hiển thị"
            value={displayName}
            onChangeText={(text) => this.setState({ displayName: text })}
            leftIcon={{ type: 'font-awesome', name: 'user', color: '#94a3b8' }}
            containerStyle={styles.input}
            inputStyle={styles.inputText}
            placeholderTextColor="#64748b"
          />
          <Input
            placeholder="Mật khẩu (tối thiểu 6 ký tự)"
            value={password}
            onChangeText={(text) => this.setState({ password: text })}
            leftIcon={{ type: 'font-awesome', name: 'lock', color: '#94a3b8' }}
            secureTextEntry
            autoCapitalize="none"
            containerStyle={styles.input}
            inputStyle={styles.inputText}
            placeholderTextColor="#64748b"
          />
          <Input
            placeholder="Xác nhận mật khẩu"
            value={confirm}
            onChangeText={(text) => this.setState({ confirm: text })}
            leftIcon={{ type: 'font-awesome', name: 'lock', color: '#94a3b8' }}
            secureTextEntry
            autoCapitalize="none"
            containerStyle={styles.input}
            inputStyle={styles.inputText}
            placeholderTextColor="#64748b"
          />

          <Text style={styles.sectionLabel}>Chọn avatar</Text>
          {this.renderAvatarPicker()}

          {errMess ? <Text style={styles.error}>{errMess}</Text> : null}

          <Button
            title={loading ? 'Đang tạo...' : 'ĐĂNG KÝ'}
            onPress={this.handleRegister}
            loading={loading}
            disabled={loading}
            buttonStyle={styles.primaryButton}
            titleStyle={styles.buttonTitle}
          />

          <TouchableOpacity
            style={styles.guestLink}
            onPress={() => this.props.loginGuest()}
          >
            <Text style={styles.linkText}>Hoặc chơi ngay với tư cách Khách</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backLink}
            onPress={() => this.props.navigation.goBack()}
          >
            <Text style={styles.linkText}>← Quay lại đăng nhập</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }
}

const mapStateToProps = (state) => ({
  loading: state.auth.loading,
  errMess: state.auth.errMess,
  currentUser: state.auth.currentUser,
});

export default connect(mapStateToProps, { register, loginGuest })(RegisterComponent);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  scroll: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 24 },
  title: { marginTop: 10, color: '#f8fafc', fontSize: 24, fontWeight: '800', letterSpacing: 1 },
  input: { marginBottom: 2, paddingHorizontal: 0 },
  inputText: { color: '#f8fafc' },
  sectionLabel: { color: '#94a3b8', fontSize: 13, marginTop: 12, marginBottom: 8 },
  avatarRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 },
  avatarChip: {
    width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#1e293b', margin: 4, borderWidth: 2, borderColor: 'transparent',
  },
  avatarChipActive: { borderColor: '#818cf8', backgroundColor: '#312e81' },
  avatarEmoji: { fontSize: 24 },
  error: { color: '#f87171', marginBottom: 8, fontSize: 13 },
  primaryButton: { backgroundColor: '#6366f1', borderRadius: 14, height: 52, marginTop: 12 },
  buttonTitle: { fontWeight: '700', fontSize: 16 },
  guestLink: { alignSelf: 'center', marginTop: 18, padding: 6 },
  backLink: { alignSelf: 'center', marginTop: 6, padding: 6 },
  linkText: { color: '#94a3b8', fontSize: 13 },
});
