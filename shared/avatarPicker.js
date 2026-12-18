/**
 * shared/avatarPicker.js
 * Helper dùng chung: chụp ảnh / chọn ảnh từ thư viện làm avatar.
 * Trả về data URI base64 (ổn định, không bị OS xóa file tạm trong cache).
 */
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

function toDataUri(asset) {
  if (!asset) return null;
  if (asset.base64) return `data:image/jpeg;base64,${asset.base64}`;
  return asset.uri || null;
}

/** Mở camera trước, crop vuông, nén mạnh để không phình AsyncStorage. */
export async function pickAvatarFromCamera() {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Không có quyền Camera',
        'Bạn cần cho phép truy cập Camera trong Cài đặt để chụp ảnh face avatar.'
      );
      return null;
    }
    const result = await ImagePicker.launchCameraAsync({
      cameraType: ImagePicker.CameraType.front,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.3,
      base64: true,
    });
    if (result.canceled) return null;
    return toDataUri(result.assets && result.assets[0]);
  } catch (e) {
    Alert.alert('Lỗi Camera', e.message || 'Không mở được camera.');
    return null;
  }
}

/** Chọn ảnh có sẵn trong thư viện ảnh. */
export async function pickAvatarFromLibrary() {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Không có quyền Thư viện ảnh',
        'Bạn cần cho phép truy cập Thư viện ảnh trong Cài đặt để chọn avatar.'
      );
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.3,
      base64: true,
    });
    if (result.canceled) return null;
    return toDataUri(result.assets && result.assets[0]);
  } catch (e) {
    Alert.alert('Lỗi Thư viện ảnh', e.message || 'Không mở được thư viện ảnh.');
    return null;
  }
}

export default { pickAvatarFromCamera, pickAvatarFromLibrary };
