/**
 * components/LoadingComponent.js
 * Màn hình hiện trong lúc PersistGate đọc AsyncStorage (rehydrate Redux state).
 * Đây là lý do App.js bọc toàn bộ app trong <PersistGate loading={...}>.
 */
import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';

export default class LoadingComponent extends React.Component {
  // render: vòng xoay + dòng chữ, căn giữa màn hình.
  render() {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#818cf8" />
        <Text style={styles.text}>Đang chuẩn bị bàn chơi...</Text>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,                    // Chiếm toàn màn hình.
    alignItems: 'center',       // Căn giữa ngang.
    justifyContent: 'center',   // Căn giữa dọc.
    backgroundColor: '#0f172a', // Nền tối cố định (lúc này chưa biết darkMode).
  },
  text: {
    marginTop: 16,
    color: '#cbd5e1',
    fontSize: 15,
    fontWeight: '600',
  },
});
