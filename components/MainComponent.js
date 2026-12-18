/**
 * components/MainComponent.js
 * Navigation root: MainDrawer (không cần đăng nhập).
 * CustomDrawerContent: SafeArea + avatar + stats + nút chuyển Sáng/Tối.
 */
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import {
  createDrawerNavigator, DrawerContentScrollView, DrawerItemList,
} from '@react-navigation/drawer';
import { SafeAreaView } from 'react-native-safe-area-context';
import { connect } from 'react-redux';
import { fetchMatches, loginGuest, toggleDarkMode } from '../redux/ActionCreators';
import { getTheme } from '../shared/theme';

import HomeComponent from './HomeComponent';
import GameComponent from './GameComponent';
import HistoryComponent from './HistoryComponent';
import ProfileComponent from './ProfileComponent';
import PlayerAvatar from './PlayerAvatar';

const Drawer = createDrawerNavigator();

class CustomDrawerContent extends React.Component {
  render() {
    const { user, matches, darkMode, toggleDarkMode, ...rest } = this.props;
    const t = getTheme(darkMode);
    const me = user ? user.displayName : 'Khách';
    const mine = matches.filter((m) => m.player1Name === me || (user && user.isGuest && m.player1Id === 'guest'));
    const wins = mine.filter((m) => m.winner === me).length;
    const winRate = mine.length ? Math.round((wins / mine.length) * 100) : 0;
    const name = user ? user.displayName : 'Khách';

    return (
      <View style={{ flex: 1, backgroundColor: t.drawerBg }}>
        <DrawerContentScrollView {...rest} contentContainerStyle={{ paddingTop: 0 }}>
          <View style={styles.header}>
            <PlayerAvatar
              avatar={user && user.avatar ? user.avatar : '👤'}
              size={64}
              fallback="👤"
              borderColor={t.primary}
              backgroundColor={t.surfaceAlt}
            />
            <Text style={[styles.name, { color: t.text }]}>{name}</Text>
            <Text style={[styles.role, { color: t.textMuted }]}>
              {user && user.isGuest ? 'Chế độ Khách' : 'Người chơi'}
            </Text>

            <View style={styles.statsRow}>
              <View style={[styles.statBox, { backgroundColor: t.surfaceAlt }]}>
                <Text style={[styles.statValue, { color: t.primary }]}>{mine.length}</Text>
                <Text style={[styles.statLabel, { color: t.textMuted }]}>Trận</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: t.surfaceAlt }]}>
                <Text style={[styles.statValue, { color: t.primary }]}>{winRate}%</Text>
                <Text style={[styles.statLabel, { color: t.textMuted }]}>Win rate</Text>
              </View>
            </View>
          </View>

          <DrawerItemList {...rest} />
        </DrawerContentScrollView>

        <TouchableOpacity
          style={[styles.themeToggle, { borderTopColor: t.border }]}
          onPress={toggleDarkMode}
        >
          <Text style={{ fontSize: 18 }}>{darkMode ? '☀️' : '🌙'}</Text>
          <Text style={[styles.themeText, { color: t.text }]}>
            {darkMode ? 'Chuyển sang Sáng' : 'Chuyển sang Tối'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const ConnectedDrawerContent = connect((state) => ({
  user: state.auth.currentUser,
  matches: state.matches.matches,
  darkMode: state.settings.darkMode,
}), { toggleDarkMode })(CustomDrawerContent);

class MainDrawer extends React.Component {
  componentDidMount() {
    // Tải sẵn lịch sử để drawer có stats ngay khi vào app.
    this.props.fetchMatches();
  }

  render() {
    const { darkMode } = this.props;
    const t = getTheme(darkMode);
    const navTheme = darkMode
      ? {
        ...DarkTheme,
        colors: { ...DarkTheme.colors, primary: t.primary, background: t.background, card: t.headerBg, text: t.headerTint, border: t.border },
      }
      : {
        ...DefaultTheme,
        colors: { ...DefaultTheme.colors, primary: t.primary, background: t.background, card: t.headerBg, text: t.headerTint, border: t.border },
      };

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.background }} edges={['top', 'left', 'right']}>
        <StatusBar barStyle={t.statusBarStyle} backgroundColor={t.headerBg} />
        <NavigationContainer theme={navTheme}>
          <Drawer.Navigator
            drawerContent={(props) => <ConnectedDrawerContent {...props} />}
            screenOptions={{
              headerStyle: { backgroundColor: t.headerBg },
              headerTintColor: t.headerTint,
              drawerStyle: { backgroundColor: t.drawerBg, width: 280 },
              drawerActiveBackgroundColor: t.drawerActiveBg,
              drawerActiveTintColor: t.drawerActiveTint,
              drawerInactiveTintColor: t.drawerInactiveTint,
              sceneContainerStyle: { backgroundColor: t.background },
            }}
          >
            <Drawer.Screen
              name="HomeScreen"
              component={HomeComponent}
              options={{ title: 'Trang chủ / Tạo ván', drawerIcon: () => <Text style={styles.drawerEmoji}>🏠</Text> }}
            />
            <Drawer.Screen
              name="GameScreen"
              component={GameComponent}
              options={{ title: 'Bàn chơi', drawerIcon: () => <Text style={styles.drawerEmoji}>🎯</Text> }}
            />
            <Drawer.Screen
              name="HistoryScreen"
              component={HistoryComponent}
              options={{ title: 'Lịch sử trận', drawerIcon: () => <Text style={styles.drawerEmoji}>📜</Text> }}
            />
            <Drawer.Screen
              name="ProfileScreen"
              component={ProfileComponent}
              options={{ title: 'Hồ sơ & Cài đặt', drawerIcon: () => <Text style={styles.drawerEmoji}>👤</Text> }}
            />
          </Drawer.Navigator>
        </NavigationContainer>
      </SafeAreaView>
    );
  }
}

const ConnectedDrawer = connect(
  (state) => ({ darkMode: state.settings.darkMode }),
  { fetchMatches }
)(MainDrawer);

class RootNavigation extends React.Component {
  componentDidMount() {
    // Không còn đăng nhập: tự tạo phiên khách ngay khi mở app.
    if (!this.props.currentUser) this.props.loginGuest();
  }

  render() {
    const { currentUser } = this.props;
    if (!currentUser) return null;
    return <ConnectedDrawer />;
  }
}

const ConnectedRoot = connect((state) => ({ currentUser: state.auth.currentUser }), { loginGuest })(RootNavigation);

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, alignItems: 'flex-start' },
  name: { fontSize: 18, fontWeight: 'bold', marginTop: 12 },
  role: { fontSize: 12, marginTop: 2 },
  statsRow: { flexDirection: 'row', marginTop: 16 },
  statBox: {
    flex: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginRight: 8,
  },
  statValue: { fontSize: 16, fontWeight: 'bold' },
  statLabel: { fontSize: 11, marginTop: 2 },
  drawerEmoji: { fontSize: 16 },
  themeToggle: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 14, paddingHorizontal: 20, borderTopWidth: 1,
  },
  themeText: { fontSize: 13, fontWeight: '600', marginLeft: 10 },
});

export default class MainComponent extends React.Component {
  render() {
    return <ConnectedRoot />;
  }
}
