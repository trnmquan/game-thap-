// PHẢI import đầu tiên — yêu cầu của react-navigation.
import 'react-native-gesture-handler';

import React from 'react';
import { View } from 'react-native';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { configureStore } from './redux/ConfigureStore';
import MainComponent from './components/MainComponent';
import LoadingComponent from './components/LoadingComponent';

const { store, persistor } = configureStore();

export default class App extends React.Component {
  render() {
    return (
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
