/**
 * components/MainComponent.js
 * Navigation root: AuthStack (Login -> Register) hoặc MainDrawer.
 * CustomDrawerContent với avatar, tên, stats nhanh và nút Đăng xuất.
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createDrawerNavigator, DrawerContentScrollView, DrawerItemList } from '@react-navigation/drawer';
import { Avatar, Icon } from 'react-native-elements';
import { connect } from 'react-redux';
import { logout, fetchMatches } from '../redux/ActionCreators';

import LoginComponent from './LoginComponent';
import RegisterComponent from './RegisterComponent';
import HomeComponent from './HomeComponent';
import GameComponent from './GameComponent';
import HistoryComponent from './HistoryComponent';
import LeaderboardComponent from './LeaderboardComponent';
import ProfileComponent from './ProfileComponent';

const Stack = createStackNavigator();
const Drawer = createDrawerNavigator();

class CustomDrawerContent extends React.Component {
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

  render() {
    const { user, matches, ...rest } = this.props;
    const me = user ? user.displayName : 'Khách';
    const mine = matches.filter((m) => m.player1Name === me || (user && user.isGuest && m.player1Id === 'guest'));
    const wins = mine.filter((m) => m.winner === me).length;
    const winRate = mine.length ? Math.round((wins / mine.length) * 100) : 0;
    const name = user ? user.displayName : 'Khách';

    return (
      <View style={{ flex: 1, backgroundColor: '#0f172a' }}>
        <DrawerContentScrollView {...rest} contentContainerStyle={styles.scroll}>
          <View style={styles.header}>
            <Avatar
              size={64}
              rounded
              title={user && user.avatar ? user.avatar : '👤'}
              containerStyle={styles.avatar}
              titleStyle={styles.avatarEmoji}
            />
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.role}>{user && user.isGuest ? 'Chế độ Khách' : 'Người chơi'}</Text>

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{mine.length}</Text>
                <Text style={styles.statLabel}>Trận</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{winRate}%</Text>
                <Text style={styles.statLabel}>Win rate</Text>
              </View>
            </View>
          </View>

          <DrawerItemList {...rest} />
        </DrawerContentScrollView>

        <TouchableOpacity style={styles.logoutButton} onPress={this.handleLogout}>
          <Icon name="sign-out" type="font-awesome" size={16} color="#fca5a5" />
          <Text style={styles.logoutText}>Đăng xuất</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const ConnectedDrawerContent = connect((state) => ({
  user: state.auth.currentUser,
  matches: state.matches.matches,
}), { logout })(CustomDrawerContent);

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginComponent} />
      <Stack.Screen name="Register" component={RegisterComponent} />
    </Stack.Navigator>
  );
}

class MainDrawer extends React.Component {
  componentDidMount() {
    // Tải sẵn lịch sử để drawer có stats ngay khi vào app.
    this.props.fetchMatches();
  }

  render() {
    const dark = this.props.darkMode;
    return (
      <Drawer.Navigator
        drawerContent={(props) => <ConnectedDrawerContent {...props} />}
        screenOptions={{
          headerStyle: { backgroundColor: dark ? '#0f172a' : '#ffffff' },
          headerTintColor: dark ? '#f8fafc' : '#0f172a',
          drawerStyle: { backgroundColor: dark ? '#0f172a' : '#ffffff', width: 280 },
          drawerActiveTintColor: '#818cf8',
          drawerInactiveTintColor: dark ? '#94a3b8' : '#64748b',
        }}
      >
        <Drawer.Screen
          name="HomeScreen"
          component={HomeComponent}
          options={{ title: 'Trang chủ / Tạo ván', drawerIcon: ({ color }) => <Icon name="home" type="font-awesome" size={16} color={color} /> }}
        />
        <Drawer.Screen
          name="GameScreen"
          component={GameComponent}
          options={{ title: 'Bàn chơi', drawerIcon: ({ color }) => <Icon name="star" type="font-awesome" size={16} color={color} /> }}
        />
        <Drawer.Screen
          name="HistoryScreen"
          component={HistoryComponent}
          options={{ title: 'Lịch sử trận', drawerIcon: ({ color }) => <Icon name="history" type="font-awesome" size={16} color={color} /> }}
        />
        <Drawer.Screen
          name="LeaderboardScreen"
          component={LeaderboardComponent}
          options={{ title: 'Bảng xếp hạng', drawerIcon: ({ color }) => <Icon name="trophy" type="font-awesome" size={16} color={color} /> }}
        />
        <Drawer.Screen
          name="ProfileScreen"
          component={ProfileComponent}
          options={{ title: 'Hồ sơ & Cài đặt', drawerIcon: ({ color }) => <Icon name="user" type="font-awesome" size={16} color={color} /> }}
        />
      </Drawer.Navigator>
    );
  }
}

const ConnectedDrawer = connect((state) => ({ darkMode: state.settings.darkMode }), { fetchMatches })(MainDrawer);

class RootNavigation extends React.Component {
  render() {
    const { currentUser } = this.props;
    return (
      <NavigationContainer>
        {currentUser ? <ConnectedDrawer /> : <AuthStack />}
      </NavigationContainer>
    );
  }
}

const ConnectedRoot = connect((state) => ({ currentUser: state.auth.currentUser }))(RootNavigation);

export default class MainComponent extends React.Component {
  render() {
    return <ConnectedRoot />;
  }
}
