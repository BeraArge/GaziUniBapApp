import axios from 'axios';
import {API_URL, DELETE_ACCOUNT_PATH} from '../config';

export async function deleteAccount(userId: number, password: string, token: string) {
  const accessToken = token.trim().replace(/^Bearer\s+/i, '').trim();
  if (!accessToken) {
    throw new Error('Oturum bilgisi bulunamadı. Lütfen tekrar giriş yapın.');
  }
  try {
    const response = await axios.post(`${API_URL}${DELETE_ACCOUNT_PATH}`, {userId, password}, {
      headers: {Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json'},
      timeout: 30000,
    });
    if (__DEV__) console.log('[delete-profile] HTTP', response.status);
    if (response.data?.isSuccess !== true) {
      throw new Error(response.data?.message || `Hesap silme işlemi sunucu tarafından doğrulanamadı (HTTP ${response.status}).`);
    }
  } catch (error: unknown) {
    if (!axios.isAxiosError(error)) throw error;
    const status = error.response?.status;
    const data = error.response?.data;
    const message = typeof data?.message === 'string' ? data.message : typeof data === 'string' && status && status < 500 && !data.includes('<') ? data : '';
    if (__DEV__) console.log('[delete-profile] HTTP', status ?? 'no response', 'Authorization configured:', Boolean(accessToken));
    if (status === 401) throw new Error(`Yetkilendirme hatası (401). ${message || 'Oturumunuz geçersiz olabilir. Tekrar giriş yapıp deneyin.'}`);
    if (status === 403) throw new Error(`Yetki hatası (403). ${message || 'Bu işlem için yetkiniz bulunmuyor.'}`);
    if (status && status >= 500) throw new Error(`Sunucu hatası (${status}). Lütfen daha sonra tekrar deneyin.`);
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') throw new Error('Sunucu yanıt vermedi. İşlemin sonucunu kontrol edin.');
    throw new Error(status ? `Hesap silme başarısız (${status}). ${message}` : 'Sunucuya ulaşılamadı. Bağlantınızı kontrol edin.');
  }
}
