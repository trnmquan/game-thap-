# 🎮 Misère Nim (game-thap)

Game mobile Nim / Misère Nim viết bằng **React Native + Expo**, 2 người chơi chung 1 máy (Pass & Play).

Luật: 3 cột đĩa, mỗi lượt chọn 1 đĩa và cắt nó cùng mọi đĩa phía trên trong cùng cột.
- **Misère** (mặc định): ai lấy đĩa cuối cùng thì **THUA**.
- **Normal**: ai lấy đĩa cuối cùng thì **THẮNG**.

---

## 1. Yêu cầu môi trường

- Node.js 18+ (khuyến nghị 20+) và npm
- Điện thoại có **Expo Go** (iOS: App Store, Android: CH Play) hoặc emulator
- (Tùy chọn) `json-server` để có backend API lưu lịch sử trận

## 2. Clone & cài đặt trên máy mới

```bash
git clone https://github.com/trnmquan/game-thap-.git
cd game-thap-
npm install --legacy-peer-deps
```

> ⚠️ Bắt buộc dùng `--legacy-peer-deps` vì project có xung đột peer dependency
> (ví dụ `redux-thunk` yêu cầu `redux@5` trong khi project dùng `redux@4`).

## 3. Chạy app

```bash
npx expo start
```

Mở Expo Go trên điện thoại và quét QR. Các chế độ:

| Lệnh | Khi nào dùng |
|---|---|
| `npx expo start` | Máy tính và điện thoại **cùng một mạng WiFi** |
| `npx expo start --tunnel ngrok` | Khác mạng / WiFi chặn nhau / mạng công cộng (không cần login Expo) |
| `npx expo start --tunnel` | Cần đăng nhập Expo (`npx expo login`) trước |

> 💡 Nếu quét QR mà điện thoại không kết nối được: kiểm tra điện thoại **cùng WiFi**,
> tắt 4G/VPN, hoặc chuyển sang `--tunnel`.

---

## 4. Chạy trên MÁY KHÁC có IP khác (điểm quan trọng nhất)

Địa chỉ API backend được cấu hình trong **`shared/baseUrl.js`**:

```js
const API_MODE = 'lan'; // 'lan' hoặc 'render'
const LAN_URL = 'http://192.168.1.115:3000'; // <-- IP LAN của máy chạy json-server
const RENDER_URL = 'https://misere-nim-api.onrender.com';
```

### Bước 1: Lấy IP LAN hiện tại của máy bạn

- **Windows**: `ipconfig` → dòng `IPv4 Address` của adapter WiFi
- **macOS / Linux**: `ifconfig` hoặc `ip addr` → địa chỉ `inet` của WiFi (dạng `192.168.x.x`)

### Bước 2: Sửa `LAN_URL` trong `shared/baseUrl.js`

```js
const LAN_URL = 'http://<IP_LAN_CUA_MAY_BAN>:3000';
```

> ❗ KHÔNG dùng `localhost` / `127.0.0.1` ở đây — điện thoại sẽ gọi vào chính nó,
> không phải vào máy tính. Cũng đừng dùng cổng `8081` (đó là cổng của Expo/Metro);
> json-server chạy ở cổng **3000**.

### Bước 3: Chạy json-server (backend giả lập)

Trên máy tính, trong thư mục project:

```bash
npm run server
# tương đương: json-server --watch db.json --host 0.0.0.0 --port 3000
```

- `--host 0.0.0.0` để máy khác trong mạng truy cập được.
- Mở trình duyệt điện thoại thử `http://<IP>:3000/matches` để kiểm tra.

### Bước 4: Mở firewall (Windows)

Cho phép Node.js nhận kết nối vào (cổng 3000 và 8081), hoặc tạm thời:

```powershell
netsh advfirewall firewall add rule name="Expo Metro" dir=in action=allow protocol=TCP localport=8081
netsh advfirewall firewall add rule name="json-server" dir=in action=allow protocol=TCP localport=3000
```

### Bước 5: Chạy app

```bash
npx expo start
```

### Lưu ý về IP thay đổi

IP LAN thường **đổi khi đổi mạng WiFi** hoặc khởi động lại router. Mỗi lần vậy:
1. Chạy lại `ipconfig` / `ifconfig` lấy IP mới
2. Cập nhật `LAN_URL` trong `shared/baseUrl.js`
3. Khởi động lại Expo (`npx expo start`)

Nếu không có server, app vẫn chạy được ở chế độ **Khách**: dữ liệu lưu cục bộ
(AsyncStorage) và màn Lịch sử hiện badge "Đang xem dữ liệu trên máy".

---

## 5. Cấu trúc project

```
game-thap-/
├── App.js                      # Entry: Redux Provider + PersistGate + SafeAreaProvider
├── index.js                    # expo registerRootComponent
├── app.json                    # Cấu hình Expo
├── db.json                     # Dữ liệu json-server (users, matches)
├── package.json
│
├── components/                 # Các màn hình (Class Component)
│   ├── MainComponent.js        #   Drawer navigation + CustomDrawerContent (theme toggle)
│   ├── HomeComponent.js        #   Tạo ván: chế độ, bộ cột, luật, avatar đối thủ, VS splash
│   ├── GameComponent.js        #   Bàn chơi: đĩa 3D, timer, undo, hint, kết quả
│   ├── HistoryComponent.js     #   Lịch sử trận + Modal chi tiết (Move Log)
│   ├── ProfileComponent.js     #   Hồ sơ: avatar (chụp/chọn ảnh/emoji), cài đặt
│   ├── PlayerAvatar.js         #   Avatar dùng chung (ảnh base64 hoặc emoji)
│   └── LoadingComponent.js     #   Splash khi rehydrate redux-persist
│
├── redux/
│   ├── ConfigureStore.js       # createStore + thunk + logger + persist (AsyncStorage)
│   ├── ActionTypes.js          # Action type constants
│   ├── ActionCreators.js       # Thunk gọi API json-server (Fetch API)
│   └── reducers/
│       ├── auth.js             #   Người dùng hiện tại
│       ├── game.js             #   Trạng thái ván chơi + move log
│       ├── matches.js          #   Lịch sử trận
│       ├── opponents.js        #   Avatar đối thủ + đối thủ gần đây
│       └── settings.js         #   Dark mode, timer
│
└── shared/
    ├── baseUrl.js              # ⚠️ Cấu hình IP/URL API (sửa khi đổi máy/mạng)
    ├── nimAI.js                # Logic Nim: nước đi hợp lệ, XOR, gợi ý, đánh giá thế thắng
    ├── theme.js                # Bảng màu DARK_THEME / LIGHT_THEME
    ├── avatars.js              # Danh sách emoji + helper
    └── avatarPicker.js         # expo-image-picker: chụp/chọn ảnh avatar
```

## 6. Công nghệ sử dụng

React Native (Expo) · Redux (`createStore` + thunk + logger + persist/AsyncStorage) ·
React Navigation (stack + drawer) · react-native-elements · react-native-animatable ·
react-native-swipe-list-view · @react-native-picker/picker · date-fns ·
expo-image-picker · Fetch API + json-server

## 7. Lỗi thường gặp

| Triệu chứng | Cách xử lý |
|---|---|
| `npm install` báo ERESOLVE | Dùng `npm install --legacy-peer-deps` |
| Quét QR không kết nối | Cùng WiFi chưa? Thử `npx expo start --tunnel ngrok` |
| App gọi API bị timeout | Sai IP trong `shared/baseUrl.js`, json-server chưa chạy, hoặc firewall chặn cổng 3000 |
| Lịch sử trống + badge offline | Bình thường khi không có server — dữ liệu trên máy vẫn xem được |
| Expo Go báo lỗi khi mở project | Expo Go phải hỗ trợ đúng SDK của project (xem `package.json` → `expo`) |

## 8. Build APK Android bằng EAS

Yêu cầu: tài khoản [expo.dev](https://expo.dev) (miễn phí). File `eas.json` đã được cấu hình sẵn (profile `preview` xuất ra **APK**).

Bước 1: cài EAS CLI và đăng nhập

```powershell
npm install -g eas-cli
eas login
```

Bước 2: cấu hình project (chọn **y** khi hỏi tạo EAS project, chọn **All** cho platforms)

```powershell
npx cross-env EAS_NO_VCS=1 eas build:configure
```

Bước 3: build APK cho Android

```powershell
npx cross-env EAS_NO_VCS=1 eas build --platform android --profile preview --clear-cache
```

- Khi hỏi `What would you like your Android application id to be?` → nhấn **Enter** (dùng `com.trnmquan.miserenim` trong `app.json`).
- Khi hỏi `Generate a new Android Keystore?` → chọn **y**.
- Build chạy trên cloud của Expo; khi xong sẽ có link tải file `.apk`, cài trực tiếp lên điện thoại Android.

> Lưu ý: EAS build chạy trên cloud nên không phụ thuộc IP máy bạn. Nhưng nếu app gọi API json-server thì server phải chạy cùng mạng với điện thoại (xem mục cấu hình `shared/baseUrl.js`).
