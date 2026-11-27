import React, {useRef, useState} from 'react';
import {Alert, StyleSheet, Text, View} from 'react-native';
import axios from 'axios';
import Button from '../components/ui/Button';
import TextField from '../components/ui/TextField';
import ScreenContainer from '../components/ui/ScreenContainer';
import {useAuth} from '../store/useAuth';
import {deleteAccount} from '../services/deleteAccount';
import {clearSimulationProgress} from '../services/simulationProgress';
import {colors, spacing, radius} from '../theme/colors';

export default function DeleteAccountScreen({onClose, onBusy}: {onClose: () => void; onBusy: (busy: boolean) => void}) {
  const {user, token, logout} = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const submit = async () => {
    if (lock.current) return;
    const id = Number(user?.id);
    if (!Number.isSafeInteger(id) || id <= 0 || !token) {
      setError('Oturum bilgisi bulunamadı. Lütfen tekrar giriş yapın.');
      return;
    }
    lock.current = true;
    setBusy(true); onBusy(true); setError('');
    try {
      await deleteAccount(id, password, token);
      try { await clearSimulationProgress(id); } catch { /* Sunucu başarısını geri alma. */ }
      setPassword('');
      logout();
      Alert.alert('Hesap silindi', 'Hesabınız başarıyla silindi.');
    } catch (e: unknown) {
      const message = axios.isAxiosError(e) ? e.response?.data?.message : e instanceof Error ? e.message : null;
      setError(typeof message === 'string' && message ? message : 'İşlem doğrulanamadı. Lütfen bağlantınızı kontrol edin.');
      setBusy(false); onBusy(false); lock.current = false;
    }
  };
  const confirm = () => {
    if (!password.trim() || lock.current) return;
    Alert.alert('Son onay', 'Hesabınızı kalıcı olarak silmek istediğinizden emin misiniz?', [
      {text: 'Vazgeç', style: 'cancel'},
      {text: 'Hesabımı Sil', style: 'destructive', onPress: () => void submit()},
    ], {cancelable: true});
  };
  return <ScreenContainer>
    <Text style={styles.title}>Hesabımı Sil</Text>
    <View style={styles.warning}>
      <Text style={styles.warningTitle}>Dikkat: Bu işlem geri alınamaz.</Text>
      <Text style={styles.body}>Hesabınız silindiğinde hesabınıza ve simülasyon geçmişinize erişiminizi kaybedebilirsiniz. Devam etmek için mevcut şifrenizi girin.</Text>
    </View>
    <TextField label="Mevcut şifreniz" placeholder="Şifrenizi girin" secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!busy} value={password} onChangeText={setPassword} />
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <Button title="Hesabımı Kalıcı Olarak Sil" onPress={confirm} loading={busy} disabled={!password.trim()} style={{backgroundColor: colors.danger}} />
    <Button title="Vazgeç" variant="outline" disabled={busy} onPress={onClose} />
  </ScreenContainer>;
}
const styles = StyleSheet.create({
  title: {fontSize: 26, fontWeight: '800', color: colors.text, marginTop: spacing.md},
  warning: {backgroundColor: colors.dangerBg, padding: spacing.md, borderRadius: radius.md, gap: spacing.sm},
  warningTitle: {color: colors.danger, fontWeight: '800', fontSize: 17},
  body: {color: colors.text, fontSize: 15, lineHeight: 23},
  error: {color: colors.danger, fontSize: 15},
});
