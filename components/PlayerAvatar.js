/**
 * components/PlayerAvatar.js
 * Avatar dùng chung: hỗ trợ ảnh (data:image base64, file://, http) lẫn emoji.
 * Nếu không có avatar -> hiển thị emoji fallback (không bao giờ để vòng tròn trống).
 */
import React from 'react';
import { View, Text, Image } from 'react-native';

export default class PlayerAvatar extends React.Component {
  isImage(value) {
    if (!value || typeof value !== 'string') return false;
    return (
      value.startsWith('data:image') ||
      value.startsWith('file://') ||
      value.startsWith('http://') ||
      value.startsWith('https://')
    );
  }

  render() {
    const {
      avatar, size = 40, fallback = '🙂', borderColor = 'transparent', backgroundColor = '#334155',
    } = this.props;
    const radius = size / 2;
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
          overflow: 'hidden',
        }}
      >
        {showImage ? (
          <Image
            source={{ uri: avatar }}
            style={{ width: size, height: size }}
            resizeMode="cover"
          />
        ) : (
          <Text style={{ fontSize: size * 0.5 }}>{avatar || fallback}</Text>
        )}
      </View>
    );
  }
}
