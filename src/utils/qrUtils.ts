import { QR_CONSTANTS } from '@/src/constants/qr';

export interface FriendQrPayload {
  type: string;
  userId: string;
  email?: string;
  name?: string;
}

/**
 * Utility helpers for generating and parsing Kharcha friend QR codes.
 */
export class QrUtils {
  static getEmailInitial(email?: string, name?: string, fallback: string = 'K'): string {
    return (email?.[0] || name?.[0] || fallback).toUpperCase();
  }

  static buildFriendQrPayload(user?: {
    id?: string;
    email?: string;
    name?: string;
  } | null): string {
    const payload: FriendQrPayload = {
      type: QR_CONSTANTS.FRIEND_PAYLOAD_TYPE,
      userId: user?.id || '',
      email: user?.email || '',
      name: user?.name || '',
    };
    return JSON.stringify(payload);
  }

  static parseFriendQrUserId(rawData: string): string {
    if (!rawData) return '';
    try {
      const parsed = JSON.parse(rawData) as Partial<FriendQrPayload>;
      if (parsed?.type === QR_CONSTANTS.FRIEND_PAYLOAD_TYPE && parsed?.userId) {
        return String(parsed.userId);
      }
    } catch {
      if (rawData.includes('userId=')) {
        return rawData.split('userId=')[1]?.split('&')[0] || '';
      }
    }
    return '';
  }
}
