/**
 * components/LoginComponent.js — Class Component, react-redux connect.
 * Mock auth: password chỉ dùng để gọi API, KHÔNG lưu vào store/AsyncStorage.
 */
import React from 'react';
import {
  View, Text, ScrollView, KeyboardAvoidingView, Platform,
  TouchableOpacity, StyleSheet, Alert, Switch,
} from 'react-native';
import { Input, Button, Icon } from 'react-native-elements';
import { connect } from 'react-redux';
import { login, loginGuest, setRememberMe } from '../redux/ActionCreators';

class LoginComponent extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      username: '',
      password: '',
      showPassword: false,
    };
  }

  componentDidUpdate(prevProps) {
    // RootNavigation tự đổi nhánh AuthStack -> MainDrawer khi currentUser có giá trị.
    // Không gọi navigation.reset() ở đây vì AuthStack không có route 'MainDrawer'.
    if (!prevProps.currentUser && this.props.currentUser && __DEV__) {
      console.log('[Login] authenticated -> root navigator swapped');
    }
  }

  validate = () => {
    const { username, password } = this.state;
    if (!username.trim() || !password.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập đủ tên đăng nhập và mật khẩu.');
      return false;
    }
    if (username.trim().length < 3) {
      Alert.alert('Tên đăng nhập quá ngắn', 'Tên đăng nhập phải có ít nhất 3 ký tự.');
      return false;
    }
    if (password.length < 6) {
      Alert.alert('Mật khẩu quá ngắn', 'Mật khẩu phải có ít nhất 6 ký tự.');
      return false;
    }
    return true;
  };

  handleLogin = async () => {
    if (!this.validate()) return;
    const result = await this.props.login(this.state.username.trim(), this.state.password);
    if (!result.ok) {
      Alert.alert('Đăng nhập thất bại', result.errMess);
    }
    // Thành công -> componentDidUpdate reset navigation.
  };

  handleGuest = () => {
    this.props.loginGuest();
    // componentDidUpdate sẽ reset sang MainDrawer.
  };

  render() {
    const { loading, errMess, rememberMe } = this.props;
    const { username, password, showPassword } = this.state;

    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.logoBox}>
            <Icon name="star" type="font-awesome" size={46} color="#a5b4fc" />
            <Text style={styles.title}>MISÈRE NIM</Text>
            <Text style={styles.subtitle}>Lấy đĩa cuối cùng... thì THUA!</Text>
          </View>

          <Input
            placeholder="Tên đăng nhập"
            value={username}
            onChangeText={(text) => this.setState({ username: text })}
            leftIcon={{ type: 'font-awesome', name: 'user', color: '#94a3b8' }}
            autoCapitalize="none"
            containerStyle={styles.input}
            inputStyle={styles.inputText}
            placeholderTextColor="#64748b"
          />

          <Input
            placeholder="Mật khẩu"
            value={password}
            onChangeText={(text) => this.setState({ password: text })}
            leftIcon={{ type: 'font-awesome', name: 'lock', color: '#94a3b8' }}
            rightIcon={{
              type: 'font-awesome',
              name: showPassword ? 'eye-slash' : 'eye',
              color: '#94a3b8',
              onPress: () => this.setState({ showPassword: !showPassword }),
            }}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            containerStyle={styles.input}
            inputStyle={styles.inputText}
            placeholderTextColor="#64748b"
            onSubmitEditing={this.handleLogin}
          />

          {errMess ? <Text style={styles.error}>{errMess}</Text> : null}

          <View style={styles.rememberRow}>
            <Text style={styles.rememberText}>Ghi nhớ đăng nhập</Text>
            <Switch
              value={rememberMe}
              onValueChange={(value) => this.props.setRememberMe(value)}
              trackColor={{ false: '#475569', true: '#6366f1' }}
              thumbColor="#f8fafc"
            />
          </View>

          <Button
            title={loading ? 'Đang kết nối...' : 'ĐĂNG NHẬP'}
            onPress={this.handleLogin}
            loading={loading}
            disabled={loading}
            buttonStyle={styles.primaryButton}
            titleStyle={styles.buttonTitle}
            icon={{ type: 'font-awesome', name: 'sign-in', color: '#fff', size: 14 }}
            iconRight
          />

          <Button
            title="Chơi ngay (Khách)"
            type="outline"
            onPress={this.handleGuest}
            disabled={loading}
            buttonStyle={styles.guestButton}
            titleStyle={styles.guestTitle}
            icon={{ type: 'font-awesome', name: 'bolt', color: '#a5b4fc', size: 14 }}
          />

          <TouchableOpacity
            style={styles.registerLink}
            onPress={() => this.props.navigation.navigate('Register')}
          >
            <Text style={styles.linkText}>
              Chưa có tài khoản? <Text style={styles.linkBold}>Đăng ký ngay</Text>
            </Text>
          </TouchableOpacity>

          <Text style={styles.note}>
            Mock auth cho bài tập — không dùng JWT. Tắt "Ghi nhớ" để không lưu phiên.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }
}

const mapStateToProps = (state) => ({
  loading: state.auth.loading,
  errMess: state.auth.errMess,
  rememberMe: state.auth.rememberMe,
  currentUser: state.auth.currentUser,
});

export default connect(mapStateToProps, {
  login,
  loginGuest,
  setRememberMe,
})(LoginComponent);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logoBox: { alignItems: 'center', marginBottom: 32 },
  title: { marginTop: 12, color: '#f8fafc', fontSize: 30, fontWeight: '800', letterSpacing: 2 },
  subtitle: { marginTop: 6, color: '#94a3b8', fontSize: 14 },
  input: { marginBottom: 4, paddingHorizontal: 0 },
  inputText: { color: '#f8fafc' },
  error: { color: '#f87171', marginBottom: 8, fontSize: 13 },
  rememberRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginVertical: 12, paddingHorizontal: 4,
  },
  rememberText: { color: '#cbd5e1', fontSize: 14 },
  primaryButton: {
    backgroundColor: '#6366f1', borderRadius: 14, height: 52, marginTop: 8,
    shadowColor: '#6366f1', shadowOpacity: 0.4, shadowRadius: 10, elevation: 6,
  },
  buttonTitle: { fontWeight: '700', fontSize: 16 },
  guestButton: {
    borderColor: '#4f46e5', borderRadius: 14, height: 48, marginTop: 14,
  },
  guestTitle: { color: '#a5b4fc', fontWeight: '700' },
  registerLink: { alignSelf: 'center', marginTop: 22, padding: 8 },
  linkText: { color: '#94a3b8', fontSize: 14 },
  linkBold: { color: '#a5b4fc', fontWeight: '700' },
  note: { marginTop: 24, color: '#475569', fontSize: 11, textAlign: 'center' },
});
