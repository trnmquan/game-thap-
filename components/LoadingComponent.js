import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';

export default class LoadingComponent extends React.Component {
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
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
  },
  text: {
    marginTop: 16,
    color: '#cbd5e1',
    fontSize: 15,
    fontWeight: '600',
  },
});
