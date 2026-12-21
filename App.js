// PHẢI import đầu tiên — yêu cầu của react-navigation (đăng ký gesture handler global).
import 'react-native-gesture-handler';
// React dùng để định nghĩa class component App.
import React from 'react';
// View: container flex:1 chiếm toàn màn hình.
import { View } from 'react-native';
// Provider: đưa Redux store xuống mọi component con qua context.
import { Provider } from 'react-redux';
// PersistGate: trì hoãn render app cho tới khi redux-persist đọc xong AsyncStorage.
import { PersistGate } from 'redux-persist/integration/react';
// SafeAreaProvider: cung cấp thông tin vùng an toàn (notch/status bar) cho SafeAreaView.
import { SafeAreaProvider } from 'react-native-safe-area-context';
// configureStore: tạo store + persistor (gọi 1 lần ở module scope, không tạo lại khi render).
import { configureStore } from './redux/ConfigureStore';
// MainComponent: root navigation (Drawer + auto tạo user khách).
import MainComponent from './components/MainComponent';
// LoadingComponent: màn hình hiện trong lúc chờ rehydrate state.
import LoadingComponent from './components/LoadingComponent';
// Destructuring store (Redux) và persistor (redux-persist) từ hàm configureStore.
const { store, persistor } = configureStore();
// App là class component gốc được expo đăng ký ở index.js.
export default class App extends React.Component {
  // render: dựng cây component từ ngoài vào trong.
  render() {
    return (
      // Provider: mọi connect(...) trong app đều thấy store này.
      <Provider store={store}>
        <PersistGate loading={<LoadingComponent />} persistor={persistor}>
          <SafeAreaProvider>
            <View style={{ flex: 1 }}>
              <MainComponent />
            </View>
          </SafeAreaProvider>
        </PersistGate>
      </Provider>
    );
  }
}
