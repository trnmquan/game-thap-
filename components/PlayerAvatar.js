/**
 * components/PlayerAvatar.js
 * Avatar dùng chung: hỗ trợ ảnh (data:image base64, file://, http) lẫn emoji.
 * Nếu không có avatar -> hiển thị emoji fallback (không bao giờ để vòng tròn trống).
 */
import React from 'react';
import { View, Text, Image } from 'react-native';

export default class PlayerAvatar extends React.Component {
  /** Kiểm tra giá trị avatar có phải chuỗi ảnh hay không. */
  isImage(value) {
    if (!value || typeof value !== 'string') return false;
    return (
      value.startsWith('data:image') || // Ảnh chụp/chọn nén base64.
      value.startsWith('file://') ||    // File ảnh tạm.
      value.startsWith('http://') ||    // Ảnh từ server http.
      value.startsWith('https://')      // Ảnh từ server https.
    );
  }

  render() {
    const {
      avatar,                    // Giá trị ảnh/emoji cần hiển thị.
      size = 40,                 // Đường kính (mặc định 40px).
      fallback = '🙂',           // Emoji khi avatar rỗng.
      borderColor = 'transparent', // Màu viền (thường là t.primary).
      backgroundColor = '#334155', // Nền khi là emoji.
    } = this.props;
    const radius = size / 2;           // Bo tròn thành hình tròn.
    const showImage = this.isImage(avatar);

    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth: 2,
          borderColor,
          backgroundColor,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden', // Cắt ảnh theo khung tròn.
        }}
      >
        {showImage ? (
          // Ảnh thật: render <Image>, tỉ lệ cover để không méo.
          <Image
            source={{ uri: avatar }}
            style={{ width: size, height: size }}
            resizeMode="cover"
          />
        ) : (
          // Emoji (hoặc fallback): render <Text> với cỡ chữ nửa đường kính.
          <Text style={{ fontSize: size * 0.5 }}>{avatar || fallback}</Text>
        )}
      </View>
    );
  }
}
