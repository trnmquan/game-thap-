# 📘 PHÂN TÍCH TOÀN BỘ DỰ ÁN `game-thap-` (Misère Nim)

Tài liệu này được viết sau khi đọc **toàn bộ** source code của project. Mục tiêu: bạn hiểu app chạy thế nào, dữ liệu được lưu ở đâu, cấu trúc từng file, luồng từng màn hình, và cách đọc code (mọi dòng code đã được chèn comment giải thích bằng tiếng Việt).

> ⚠️ Phát hiện quan trọng ngay từ đầu: **chế độ Bot ("Đấu Bot") không còn được chọn được trên giao diện.** Trong `components/HomeComponent.js`, hằng `MODES` chỉ còn đúng 1 phần tử là `pvp`. Code Bot vẫn còn nguyên trong `shared/nimAI.js`, `GameComponent.js`, reducer và lịch sử (để tái đấu các trận bot cũ), nhưng người dùng hiện chỉ tạo được ván **2 người chung máy (Pass & Play)**. Xem thêm mục 7.

---

## 1. Tổng quan

| Thuộc tính | Giá trị |
|---|---|
| Tên app | Misère Nim (slug `misere-nim-expo`) |
| Nền tảng | React Native + Expo SDK 58.1.4, React 19.3.0, React Native 0.88.2 |
| Ngôn ngữ | JavaScript (JSX), **Class Component** là chính (không dùng hook trong các màn hình) |
| Thể loại | Game Nim / Misère Nim: 3 cột đĩa, mỗi lượt cắt 1 đĩa + các đĩa phía trên nó trong cùng cột |
| Luật mặc định | `misere`: ai lấy đĩa cuối cùng thì **thua** (`normal`: lấy cuối cùng thì thắng) |
| Quản lý state | Redux (`createStore` classic) + `redux-thunk` + `redux-logger` (chỉ `__DEV__`) |
| Lưu trữ | `redux-persist` + AsyncStorage (toàn bộ 5 slice) + json-server qua `db.json` (tùy chọn) |
| Điều hướng | React Navigation v7: Drawer với 4 màn hình |
| Backend | json-server (`npm run server`, cổng 3000) hoặc Render; **hiện app đang cấu hình dùng Render** `https://misere-nim-api.onrender.com` (xem mục 7) |
| Auth | **Chế độ Khách (guest) tự động** khi mở app. Code login/register/PATCH vẫn còn nhưng không còn UI đăng nhập |
| Build | EAS (`eas.json`), profile `preview` ra APK Android |

---

## 2. Cấu trúc thư mục và vai trò từng file

```
game-thap-/
├── index.js                      Entry Expo: registerRootComponent(App)
├── App.js                        Provider → PersistGate → SafeAreaProvider → MainComponent
├── app.json                      Cấu hình Expo: tên, bundle id, quyền camera/ảnh, EAS projectId
├── eas.json                      Cấu hình build EAS (development / preview APK / production)
├── package.json                  Dependencies + scripts (start, android, ios, web, server)
├── package-lock.json             Khóa phiên bản npm
├── .npmrc                        legacy-peer-deps=true (bắt buộc để cài được)
├── .gitignore / .easignore       Loại node_modules, .expo, dist, .env... khỏi git/EAS
├── db.json                       "Database" json-server: users[] + matches[]
├── HUONG_DAN.md                  Hướng dẫn cài đặt, đổi IP LAN, chạy server, build APK (có sẵn)
├── PHAN_TICH_DU_AN.md            ← file bạn đang đọc (phân tích + giải thích code)
│
├── components/                   7 file UI (đều là class component, trừ helper)
│   ├── MainComponent.js          Root navigation: Drawer + CustomDrawerContent + auto-login guest
│   ├── HomeComponent.js          Màn tạo ván: chế độ, bộ cột, luật, first turn, avatar P2, VS splash
│   ├── GameComponent.js          Bàn chơi: đĩa, PanResponder, timer 15s, undo, hint, bot, modal kết quả
│   ├── HistoryComponent.js       Lịch sử: filter chip, swipe xóa, modal chi tiết + move log
│   ├── ProfileComponent.js       Hồ sơ guest: avatar (emoji/camera/thư viện), dark mode, timer toggle
│   ├── PlayerAvatar.js           Component avatar dùng chung (ảnh base64/file/http hoặc emoji)
│   └── LoadingComponent.js       Màn hình chờ trong lúc redux-persist rehydrate
│
├── redux/
│   ├── ConfigureStore.js         combineReducers + persistReducer(AsyncStorage) + thunk + logger
│   ├── ActionTypes.js            45 hằng action type (đã comment từng nhóm)
│   ├── ActionCreators.js         Action thuần + thunk Fetch API (auth, matches)
│   └── reducers/
│       ├── auth.js               currentUser (guest), loading, errMess, rememberMe, restored
│       ├── game.js               Toàn bộ trạng thái ván: config, piles, history, moves, winner...
│       ├── matches.js            Danh sách trận + merge local/server + loading/errMess
│       ├── opponents.js          player2Avatar + recentOpponents (tối đa 5)
│       └── settings.js           darkMode (mặc định true), timerEnabled (mặc định false)
│
└── shared/
    ├── nimAI.js                  Toàn bộ toán học Nim: XOR, Misère endgame, bot, hint, preset
    ├── theme.js                  Bảng màu DARK_THEME / LIGHT_THEME + getTheme(isDark)
    ├── avatars.js                Danh sách emoji AVATARS + helper isImageAvatar/getAvatar
    ├── avatarPicker.js           expo-image-picker: chụp/chọn ảnh → data URI base64 (nén quality 0.3)
    └── baseUrl.js                ⚠️ Chuyển API_MODE 'lan' / 'render', IP LAN cần sửa khi đổi mạng
```

File `.expo/` (`devices.json`, `settings.json`, `README.md`) là cache do Expo tạo ra, nằm trong `.gitignore`, **không phải source** — nhưng vẫn đã được đọc và comment để bạn biết nó là gì.

---

## 3. Kiến trúc & luồng khởi động (đọc `App.js` trước)

```
index.js  →  registerRootComponent(App)
   │
   ▼
App.js
   ├─ import 'react-native-gesture-handler'   (phải import đầu tiên cho react-navigation)
   ├─ configureStore() → { store, persistor } (tạo store 1 lần, ngoài class App)
   └─ render:
        <Provider store>                       Redux tới mọi component
          <PersistGate persistor loading={<LoadingComponent/>}>
              ↑ chờ AsyncStorage đọc xong state cũ mới render app (hiện "Đang chuẩn bị bàn chơi...")
            <SafeAreaProvider>
              <View flex:1><MainComponent/></View>
   │
   ▼
MainComponent.js
   ├─ RootNavigation.componentDidMount():
   │     if (!currentUser) loginGuest()        ← KHÔNG có màn đăng nhập; tự tạo user "Khách"
   ├─ render(): currentUser ? <ConnectedDrawer/> : null
   └─ MainDrawer.componentDidMount(): fetchMatches()  ← tải lịch sử ngay (stats cho drawer)
        │
        ▼
      NavigationContainer (theme theo darkMode)
        Drawer.Navigator (4 screen)
          ├─ HomeScreen     → HomeComponent
          ├─ GameScreen     → GameComponent
          ├─ HistoryScreen  → HistoryComponent
          └─ ProfileScreen  → ProfileComponent
        drawerContent = ConnectedDrawerContent
          ├─ avatar + tên + role + stats (số trận, win rate) từ state.matches
          ├─ DrawerItemList (4 mục)
          └─ nút ☀️/🌙 gọi toggleDarkMode()
```

**Điểm dễ nhầm:** `persistConfig.whitelist` lưu cả 5 slice, nhưng transform `authSessionTransform.in` chủ động xóa `currentUser` khi `rememberMe === false`, và luôn xóa `errMess`/`loading` cũ khi rehydrate. Vì vậy sau khi mở lại app: nếu user trước đó là guest, guest được khôi phục; nếu không có user, `RootNavigation` tạo guest mới.

---

## 4. Quản lý dữ liệu: "lưu những gì, ở đâu"

### 4.1. AsyncStorage (qua redux-persist) — nguồn dữ liệu chính trên máy

Key persist: `persist:root`. Mọi thay đổi Redux được ghi xuống AsyncStorage.

| Slice | Nội dung lưu được | Ghi chú |
|---|---|---|
| `auth` | `currentUser` (guest: `id:'guest'`, `displayName:'Khách'`, `avatar:'👤'`, `isGuest:true`), `rememberMe`, `restored` | `password` bị `sanitizeUser()` cắt bỏ trước khi vào store. Avatar có thể là **data URI base64** (ảnh chụp) |
| `matches` | Toàn bộ `matches[]` (trận local lẫn trận server), `errMess`, `pendingDeleteId` | Trận local có id dạng `local-<timestamp>-<random>`; trận server có id số của json-server |
| `game` | `config`, `piles`, `history`, `moves`, `turn`, `hintsUsed`, `startedAt`, `result`... | Ván đang chơi được **khôi phục sau khi tắt app** (redux-persist). `RESTORE_GAME` giúp inject lại đủ field khi đọc state cũ |
| `settings` | `darkMode` (mặc định `true`), `timerEnabled` (mặc định `false`) | Toggle ở Profile hoặc Drawer |
| `opponents` | `player2Avatar` (emoji hoặc base64), `recentOpponents[]` (tối đa 5, chỉ `{name, avatar}`) | Chọn lại đối thủ nhanh ở màn Home |

### 4.2. json-server (`db.json`) — backend giả lập, **không bắt buộc**

- File `db.json` có 2 collection: `users` (3 user mẫu, password plaintext — chỉ demo) và `matches` (6 trận mẫu, **chưa có `moves`**).
- `ActionCreators.fetchMatches()` gọi `GET /matches?_sort=createdAt&_order=desc`.
- `addMatch()`:
  - luôn `dispatch(ADD_MATCH)` để lưu local trước;
  - nếu user là guest → `return { ok: true, localOnly: true }`, **không gọi API**;
  - nếu user thật → `POST /matches`, khi server trả id mới thì xóa bản tạm `local-...` rồi thêm bản có id server (để nút xóa gọi đúng `DELETE /matches/:id`).
  - tránh lưu chuỗi base64 avatar vào match record (comment nhấn mạnh trong `GameComponent.persistMatch`) để `db.json`/AsyncStorage không phình.
- `deleteMatch(id)`: nếu id không bắt đầu bằng `local-` thì gọi `DELETE /matches/:id` trước;.fail thì báo lỗi, không xóa local.
- Nếu server không kết nối được: `FETCH_MATCHES_FAILURE` → `errMess` → `HistoryComponent` hiện banner "Đang xem dữ liệu trên máy" + nút "Thử lại". Dữ liệu local vẫn dùng được.
- URL được chọn trong `shared/baseUrl.js` qua `API_MODE`: **hiện đang là `'render'`** → `https://misere-nim-api.onrender.com`. Nhánh `'lan'` (`http://192.168.1.115:3000`, phải sửa IP) vẫn giữ lại để đổi lại khi cần. Free tier Render có cold start & reset db. ⚠️ Kiểm tra ngày 21/12/2026: cả `/users` và `/matches` trên link Render này đều trả **404** (xem mục 7).

### 4.3. Avatar (camera / thư viện)

`shared/avatarPicker.js`: xin quyền → `launchCameraAsync` (camera trước) hoặc `launchImageLibraryAsync` → crop vuông `aspect:[1,1]`, `quality:0.3`, `base64:true` → trả `data:image/jpeg;base64,...`. `PlayerAvatar` nhận diện chuỗi bắt đầu `data:image`/`file://`/`http(s)://` để render `<Image>`, ngược lại render emoji (fallback luôn có). Avatar tạm trong `GameComponent.state.quickAvatars` chỉ dùng trong ván, **không ghi vào match record**.

### 4.4. Bảng kiểu dữ liệu quan trọng

```js
// state.game.config (tạo ở HomeComponent.buildConfig / History.handleRematch)
{
  mode: 'pvp',              // chỉ còn pvp ở UI hiện tại; 'bot' vẫn được hỗ trợ trong engine
  difficulty: null,         // 'easy' | 'medium' | 'hard' (khi bot)
  opponentName, player1Name,
  player1Avatar, player2Avatar,
  board: [3,5,7],           // mảng đang chơi (sẽ bị mutate logic qua reducer)
  boardInit: [3,5,7],       // bản sao dùng để gán nhãn DISK 01..15
  boardKey: 'classic',      // classic | quick | tense | random
  rule: 'misere',           // misere | normal
  firstTurn: 'player',      // đã resolve thành 'player' | 'opponent'
  player2Name,
}

// state.game.history[i]  (dùng cho undo)
{ pilesBefore: [3,5,7], move: { pile: 0, count: 2 }, by: 'player', pilesAfter: [1,5,7] }

// state.game.moves[i]    (dùng cho Modal chi tiết lịch sử)
{ turn: 1, player: 'player', col: 1, cutCount: 2, boardAfter: [1,5,7] }

// record trận được lưu
{
  id: 'local-...' | '<server id>', player1Id: 'guest' | '<id>',
  player1Name, opponentName, mode, difficulty, boardInit, rule,
  winner: '<tên người thắng>', totalMoves, duration, moves, createdAt,
}
```

---

## 5. Luồng từng màn hình

### 5.1. HomeComponent — tạo ván

1. `componentDidMount()` → `fetchMatches()` (cập nhật danh sách đối thủ gần đây & stats).
2. State local: `mode` (cố định `pvp` qua `MODES`), `difficulty`, `boardKey`, `misere:true`, `firstTurn`, `player2Name`, `showVs`, `vsBoard`, `showEmojiPicker`.
3. Avatar P2: chạm vào avatar → `Alert` 3 lựa chọn (camera / thư viện / emoji grid `AVATARS`) → `setPlayer2Avatar()` lưu vào slice `opponents`.
4. Đối thủ gần đây: chip trong `renderRecentOpponents`, chạm → điền tên + avatar cũ vào state/store.
5. `buildConfig()`: lấy board theo preset (`getBoardFromPreset`), resolve first turn (`resolveFirstTurn`), copy `boardInit`, gán tên/avatar.
6. `handleStart()`: `addRecentOpponent()` → `resetGame()` → `startGame(config)` → hiện VS splash (`Animatable` fadeInLeft/zoomIn/fadeInRight) trong **1500 ms** → `navigation.navigate('GameScreen')`.
   - `componentWillUnmount()` clear `vsTimeout` để không navigate sau khi rời màn.
7. UI còn có Picker độ khó/difficulty và board (code vẫn giữ, nhưng Picker difficulty chỉ hiện khi `mode==='bot'` — hiện không bao giờ đúng).

### 5.2. GameComponent — bàn chơi (file lớn nhất, ~950 dòng)

**State cục bộ quan trọng:** `selected` (`{pile,index}`, index tính từ đáy), `hint`, `isAnimating`, `botThinking`, `showHelp`, `showResult`, `seconds`, `statusText`, `quickAvatars`.

**Ref chống race condition (đây là phần "khó đọc" nhất — đã comment kỹ trong code):**
- `animatingRef`: lock ngay khi bắt đầu animation, trước cả `setState` (chặn double-tap).
- `botScheduledFor`: lưu `game.totalMoves` của lượt bot đã lên lịch, tránh schedule trùng.
- `finishing` / `resultSaved`: đảm bảo `finishGame` và `persistMatch` chạy **đúng 1 lần**.
- `lastTimerKey = ${turn}-${totalMoves}-${firstTurn}`: mỗi lượt mới reset timer & selection.
- `secondsRef`: đồng bộ số giây với interval (tránh stale closure).
- `mounted`, `swiped`: chặn setState sau unmount / phân biệt vuốt vs chạm.

**Lifecycle:**
- `componentDidMount`: đăng ký listener `focus`/`blur` của navigation; `syncTurnTimer(true)`; `maybeScheduleBot()` (bot đi trước nếu có).
- `componentDidUpdate`: thứ tự **cực kỳ quan trọng** — khối "hết đĩa → finish" phải đặt **trước** `if (!game.active) return;` vì `FINISH_GAME` đặt `active=false`. Sau đó nếu `winner` và chưa lưu → `persistMatch()` + mở modal. Mỗi lượt mới reset timer. Khi animation/botThinking đổi → thử schedule bot lại.
- `componentWillUnmount`: clear timer, bot timeout, hint timeout, subscription, dọn `diskValues`/`responders`.

**Tương tác:**
- `makeResponder(pile,index)` (PanResponder): vuốt ngang >60px (`|dx| > |dy|*1.2`) → cắt ngay từ disk đó trở lên; nếu release gần chỗ cũ (<10px) → `handleTap`.
- `handleTap`: chạm lần 1 → chọn (disk đỏ + badge "Cắt N đĩa"); chạm lại cùng disk hoặc nhấn "Xác nhận cắt" → `executeMove`.
- `executeMove`: validate → lock → tạo `Animated.timing` cho từng đĩa bị cắt (delay `order*80` ms, fade-out + translateY -48, `useNativeDriver`) → `Animated.parallel(...).start(finish)` → dispatch `applyMove(move, by)` → reset timer.
- `handleUndo`: nếu đang đấu bot và 2 move cuối là `player` rồi `opponent` → undo **cả cặp**, ngược lại undo 1 nước; reset `botScheduledFor`.
- `handleHint`: tối đa 2 lần/ván (`HINT_LIMIT`), dùng `getHint` (XOR tối ưu), nhấp nháy disk 2600ms.
- `handleTimeout` (khi bật timer): sau 15s tự cắt ngẫu nhiên `randomMove`.
- Bot: `scheduleBotMove` delay 700–1000ms, `getBotMove(piles, rule, difficulty)`.

**Kết thúc ván:**
- `finishCurrentGame()`: người lấy đĩa cuối lấy từ `history` cuối; `misere` → đảo ngược (`taker==='player'` thì opponent thắng), `normal` → chính là taker. Dispatch `finishGame({winner, totalMoves, duration, rule, boardInit})`.
- `persistMatch()`: dispatch `addMatch({...})` với tên thắng, board, rule, moves, duration (không lưu base64 avatar).
- Modal kết quả: avatar thắng (bounceIn + 👑) / thua (shake + mờ), stats, "Chơi lại ngay" (`handleReplay`: start lại config, random lại nếu firstTurn='random', reset mọi ref) / "Đổi thiết lập" (`resetGame` + navigate Home).

### 5.3. HistoryComponent — lịch sử

- `componentDidMount` → `fetchMatches()`; kéo xuống → RefreshControl gọi lại.
- Filter chip: `all` / `bot` / `pvp`.
- `SwipeListView`: vuốt trái 84px hiện nút 🗑️ Xóa → Alert xác nhận → `deleteMatch(id)`.
- Chạm 1 trận → Modal slide-up chi tiết:
  - avatar, tên 2 bên, winner, tổng lượt, thời lượng (`formatDuration`), luật, bộ cột, chế độ, ngày (`date-fns` format `dd/MM/yyyy - HH:mm`).
  - **Move log** với `annotateMoves()`: với mỗi nước, suy lại `boardBefore` (nước đầu lấy `boardAfter` + cộng lại `cutCount` vào cột), so sánh `isWinningPosition(before)` và `isWinningPosition(after)` — nếu "đang thắng mà đi xong vẫn để đối thủ thắng" → gắn `blunder:true`, hiện cảnh báo "⚠ Nước bước ngoặt — đánh mất thế thắng".
  - Nút "🔁 Tái đấu": `resetGame()` + `startGame({...})` lấy lại board/luật/mode, `firstTurn:'random'`, avatar mặc định → navigate GameScreen.
- Trận mẫu trong `db.json` không có `moves` → hiện text "Trận cũ chưa có dữ liệu nhật ký nước đi".

### 5.4. ProfileComponent — hồ sơ & cài đặt

- Khởi tạo state từ `currentUser` (guest). `componentDidUpdate` đồng bộ lại khi user đổi.
- Guest: ô tên bị khóa cứng là "Khách" (`editable={!isGuest}`). `updateProfile` thunk với guest **chỉ đổi avatar**, giữ tên để stats/lịch sử không lệch.
- Chọn avatar: grid emoji `AVATARS` hoặc 2 nút camera/thư viện. Ảnh lưu dạng base64 trong AsyncStorage (comment nhắc trong UI).
- Toggle Dark Mode (`toggleDarkMode`) và đồng hồ 15s (`toggleTimer`) — cả 2 nằm trong slice `settings` (persist).
- Nút "Lưu thay đổi" → Alert báo thành công/lỗi; errMess lấy từ `state.auth.errMess`.

---

## 6. Thuật toán Nim (`shared/nimAI.js`) — giải thích để đọc code

Một nước đi = `{ pile: chỉ số cột (0-based), count: số đĩa lấy }`. Mỗi lượt chỉ lấy được từ **1 cột**, từ đỉnh trở xuống, nên `count` bất kỳ từ 1 đến chiều cao cột là hợp lệ.

- `nimSum(piles)` = XOR tất cả chiều cao cột.
- **Normal play**: thế thắng khi `nimSum !== 0`; nước tối ưu đưa XOR về 0.
- **Misère play** (mặc định): giống normal ở giữa ván, nhưng có **ngoại lệ cuối ván**: khi sau nước đi mọi cột còn `<= 1` đĩa, thế thắng là để lại **số lẻ cột 1 đĩa** (`isWinningPosition`: `ones % 2 === 0` nghĩa là người *sắp đi* đang thắng khi số cột 1-đĩa chẵn; vì vậy người đi phải tạo ra số lẻ cho đối thủ). `getOptimalMove` ưu tiên các nước vào `endgameMoves` và lọc theo điều kiện `ones % 2 === 1`. Nếu không có nước thắng → random.
- `isWinningPosition(piles, rule)` trả `true` nếu **người tới lượt** đang có thế thắng (dùng lại ở `annotateMoves` để phát hiện blunder).
- `getBotMove`: `easy` = random, `medium` = 50/50 random hoặc tối ưu, `hard` = luôn tối ưu.
- `getHint` = `getOptimalMove` (dùng chung với bot hard).
- `resolveFirstTurn('opponent'|'random'|'player')` trả `'player'|'opponent'`.
- Preset: `classic=[3,5,7]`, `quick=[1,3,5]`, `tense=[4,6,8]`, `random` = 3 cột mỗi cột 2–8 đĩa.

**Ví dụ:** `[3,5,7]` → XOR = `3^5^7 = 1` (thế thắng). Nước tối ưu: cột 2 (5) → 4 vì `3^4^7 = 0`.

---

## 7. Điểm cần lưu ý / "điểm lạ" trong code hiện tại

1. **Chỉ còn chế độ PvP trên UI.** `MODES` trong `HomeComponent.js` chỉ có `{key:'pvp'}`. Dù code bot, difficulty picker và lịch sử bot còn nguyên, người dùng không tạo được ván bot mới. Muốn bật lại: thêm `{ key:'bot', title:'Đấu Bot', emoji:'🤖', color:'#8b5cf6' }` vào `MODES`.
2. **Không còn màn hình đăng nhập/đăng ký.** `ActionCreators` vẫn có `login`, `register`, `updateProfile` (user thật PATCH `/users/:id`) nhưng `MainComponent` luôn `loginGuest()`. Vì vậy `addMatch` luôn đi nhánh `localOnly` với user guest.
3. **Guest không đổi được tên** (cố định "Khách"), chỉ đổi avatar. Stats trong drawer lọc trận theo `m.player1Name === 'Khách'` hoặc (`user.isGuest && m.player1Id==='guest'`) — trận mẫu có tên khác sẽ không được tính vào stats.
4. **Trận mẫu trong `db.json` có `createdAt` tháng 3/2026** trong khi hôm nay là 12/2026 — chỉ là dữ liệu seed, không ảnh hưởng logic.
5. **Password plaintext trong `db.json`** (`123456`, `nim2026`) — chỉ phù hợp demo json-server, không dùng cho production.
6. **App hiện dùng Render** (`API_MODE = 'render'` trong `shared/baseUrl.js`). Tuy nhiên khi kiểm tra ngày 21/12/2026, `https://misere-nim-api.onrender.com/users` và `/matches` **đều trả 404** — backend Render có thể đã bị xóa/service ngủ vĩnh viễn hoặc chưa deploy đúng. Hệ quả: `fetchMatches()` vào nhánh failure → màn Lịch sử hiện banner "Đang xem dữ liệu trên máy" và lịch sử chỉ là trận local trên AsyncStorage. Muốn dùng lại server LAN: đổi `API_MODE` thành `'lan'`, sửa `LAN_URL` theo IP máy chạy `npm run server` (xem `HUONG_DAN.md` mục 4). Hoặc deploy lại json-server lên Render và cập nhật `RENDER_URL` bằng URL mới. **Cấu hình Render đã được sửa trong commit `4abd898`**: khai báo `json-server@0.17.4` trong `dependencies` (npx sẽ dùng binary local, không tải nhầm bản v1 cần thư mục `public` gây lỗi `ENOENT /opt/render/project/src/public` → SIGTERM), và đổi script `start` thành `json-server --watch db.json --host 0.0.0.0 --port ${PORT:-3000}`. Trên Render dùng Start Command `npm start` (Render tự truyền biến môi trường `PORT`, không được hard-code 3000). Sau mỗi push lên `main`, vào Manual Deploy → Deploy latest commit rồi thử lại `/matches`.
7. `React Navigation v7` + `react-native-gesture-handler` import đầu tiên trong `App.js` là bắt buộc; nếu thiếu sẽ lỗi runtime.
8. Redux logger chỉ chạy khi `__DEV__`; thunk dùng cú pháp `import { thunk } from 'redux-thunk'` (redux-thunk v3), `redux@4` — đây là lý do `.npmrc` bật `legacy-peer-deps`.
9. `app.json` đã bỏ `edgeToEdgeEnabled`/`newArchEnabled` để `expo-doctor` pass (xem git log). Quyền Android chỉ khai báo `RECORD_AUDIO` (thừa, không dùng) — camera/ảnh được khai báo qua plugin `expo-image-picker`.
10. `react-native-elements@3.4.3` với React 19 là sự kết hợp cũ; nếu gặp warning peer deps thì vẫn dùng `--legacy-peer-deps`.
11. **⚠️ Bug tiềm ẩn trong `shared/nimAI.js`**: hàm `filterMisereEndgameMoves` gọi `random()` (biến không tồn tại trong scope — chỉ có `Math.random` hoặc biến local `random` trong `getOptimalMove`). Khi bot/gợi ý rơi đúng nhánh "Misère endgame có nhiều ứng viên", lời gọi này sẽ ném `ReferenceError: random is not defined`. Tôi **giữ nguyên** code gốc theo yêu cầu "chỉ thêm comment, không đổi logic" và đã ghi chú ngay tại dòng đó; nếu bạn muốn sửa sau này, đổi `random()` thành `Math.random()` (hoặc truyện biến `random` vào hàm).
12. `annotateMoves` trong `HistoryComponent` có biến `board` được gán nhưng không dùng lại — comment đã ghi chú để bạn không bối rối khi đọc.

---

## 8. Cách đọc code đã được comment

Tôi đã thêm comment tiếng Việt vào **tất cả file source**, theo nguyên tắc:

- Đầu mỗi file: khối mô tả vai trò (`/** ... */` hoặc `//`).
- Trước mỗi hàm/phương thức: comment mô tả mục đích, tham số, luồng.
- Trong thân hàm: comment giải thích **tại sao** (race condition, thứ tự dispatch, lock, fallback...), đặc biệt là các chỗ dễ hiểu nhầm trong `GameComponent` và `ActionCreators`.
- Các hằng/khái niệm (`MODES`, `BOARD_LABELS`, `TURN_SECONDS`, `MAX_RECENT`, transform persist...) đều có chú thích.
- Style object trong `StyleSheet.create` được giữ nguyên; chỉ có comment nhóm ở đầu `const styles = StyleSheet.create({...})`.
- **Không dùng JSX `{/* */}` trong các file đã comment** để giữ AST của code y hệt bản gốc (đã kiểm tra bằng Babel parser: AST của tất cả 22 file trùng hoàn toàn sau khi bỏ comment). Mọi giải thích nằm ở comment `//` ngay trước method/import/const tương ứng.
- Config JSON (`package.json`, `app.json`, `eas.json`, `db.json`, `.npmrc`, `.easignore`) **không chèn comment** vì JSON không cho phép comment (sẽ làm hỏng file). Nội dung giải thích của chúng nằm trong bảng mục 2 + mục 4 của tài liệu này. `HUONG_DAN.md` là tài liệu có sẵn của project, tôi không ghi đè mà chỉ bổ sung file phân tích này.

### Danh sách file đã được comment

| File | Comment chính |
|---|---|
| `App.js`, `index.js` | entry, thứ tự provider, registerRootComponent |
| `components/MainComponent.js` | 3 lớp component, auto guest, drawer stats, theme |
| `components/HomeComponent.js` | MODES, buildConfig, handleStart, VS splash, avatar picker |
| `components/GameComponent.js` | timer, bot scheduling, PanResponder, animation lock, undo cặp, finish/persist, replay |
| `components/HistoryComponent.js` | filter, swipe delete, annotateMoves/blunder, rematch |
| `components/ProfileComponent.js` | guest-locked name, avatar, toggles |
| `components/PlayerAvatar.js`, `LoadingComponent.js` | nhận diện ảnh vs emoji, splash PersistGate |
| `redux/ActionTypes.js` | nhóm action type |
| `redux/ActionCreators.js` | sanitizeUser, fetch/add/delete match, thunk auth, merge local/server |
| `redux/ConfigureStore.js` | persist transform, whitelist, thunk/logger |
| `redux/reducers/*.js` (5) | từng case của reducer |
| `shared/nimAI.js` | XOR, Misère endgame, bot, hint, preset |
| `shared/theme.js`, `avatars.js`, `avatarPicker.js`, `baseUrl.js` | bảng màu, emoji, data URI, IP LAN/Render |
| `.gitignore`, `.easignore`, `.expo/README.md`, `HUONG_DAN.md` | giải thích file cấu hình/cache (file md/text) |

---

## 9. Tóm tắt một vòng đời dữ liệu (end-to-end)

```
Mở app → PersistGate đọc AsyncStorage → RootNavigation tạo guest nếu chưa có
→ MainDrawer fetchMatches() → Home: chọn board/luật/tên P2/avatar → Bắt đầu
→ startGame(config) ghi state.game (được persist) → VS splash 1.5s → GameScreen
→ chạm/vuốt đĩa → executeMove (animation) → APPLY_MOVE (piles/history/moves đổi, đổi lượt)
→ (bot tự đi nếu có) → hết đĩa → FINISH_GAME → persistMatch → addMatch:
      guest  → chỉ dispatch ADD_MATCH → lưu trong AsyncStorage (id local-...)
      user   → ADD_MATCH local → POST /matches → thay bằng id server trong db.json
→ History: fetchMatches → merge server + local → xem move log / tái đấu / xóa
→ Profile: đổi avatar (base64) / dark mode / timer → persist ngay AsyncStorage
```

Đọc xong tài liệu này, bạn có thể mở bất kỳ file nào trong danh sách mục 8: mỗi dòng đều đã có comment tiếng Việt giải thích nó làm gì.
