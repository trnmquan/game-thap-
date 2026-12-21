// registerRootComponent từ expo: đăng ký App làm component gốc (tương đương AppRegistry.registerComponent('main', ...)).
import { registerRootComponent } from 'expo';

// App: component gốc được định nghĩa trong App.js.
import App from './App';

// Gọi đăng ký khi file index.js được Metro load — đây là entry point thực sự của app.
registerRootComponent(App);
