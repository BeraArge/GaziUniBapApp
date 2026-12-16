import {DEV_TEST_MODE} from '../config';
import React, {useEffect, useRef} from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import ScreenContainer from '../components/ui/ScreenContainer';
import {useAuth} from '../store/useAuth';
import {demoCase} from '../data/demoCase';
import {MainScreenProps} from '../navigation/types';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {fetchPreBriefing, fetchQuestions} from '../store/questionsSlice';
import {colors, spacing} from '../theme/colors';

export default function PreBriefingScreen({
  navigation,
}: MainScreenProps<'PreBriefing'>) {
  const {user} = useAuth();
  const dispatch = useAppDispatch();
  const {
    loaded,
    error,
    meta,
    preBriefingText,
    preBriefingTitle,
    preBriefingLoaded,
    preBriefingLoading,
  } = useAppSelector(s => s.questions);
  // preBriefingLoading sadece tekrar istek atmayı engellemek için kullanılır.
  const redirectedRef = useRef(false);

  // Girişte soruları ve ön bilgilendirme metnini çek.
  useEffect(() => {
    if (!loaded) {
      dispatch(fetchQuestions());
    }
  }, [dispatch, loaded]);

  useEffect(() => {
    if (!preBriefingLoaded && !preBriefingLoading) {
      dispatch(fetchPreBriefing());
    }
  }, [dispatch, preBriefingLoaded, preBriefingLoading]);

  // Simülasyon daha önce tamamlandıysa (ya da backend "tekrar başlayamazsınız"
  // diye reddettiyse) hiç başlatma; mesaj + skor için doğrudan Sonuç'a git.
  const blockedNote = meta.simulasyonTamamlandiMi
    ? 'Simülasyonu daha önce tamamladınız. Tekrar başlayamazsınız.'
    : null;

  useEffect(() => {
    if (!DEV_TEST_MODE && blockedNote && !redirectedRef.current && navigation.isFocused()) {
      redirectedRef.current = true;
      navigation.replace('Result', {correct: 0, total: 0, note: blockedNote});
    }
  }, [blockedNote, navigation]);

  // Sadece sorular yüklenirken / engellenmiş kullanıcı Sonuç'a yönlendirilirken
  // bekle. Ön bilgilendirme isteği ekranı KİLİTLEMEZ: gelene kadar statik metin
  // gösterilir, API yanıtı gelince güncellenir (istek takılırsa ekran donmaz).
  if (DEV_TEST_MODE) return <ScreenContainer>
    <Text style={{fontWeight: 'bold', color: colors.danger}}>TEST MODU — kayıt yapılmaz</Text>
    <Button title="Simülasyonu Test Et" onPress={() => navigation.navigate('Simulation')} />
    <Button title="Kan Glikoz Düzeylerine Git" onPress={() => navigation.navigate('Simulation', {testGlucose: true})} />
    <Button title="Sonuç Ekranına Git" onPress={() => navigation.navigate('Result', {correct: 0, total: 0, note: 'TEST MODU'})} />
    <Button title="Çözümleme Aşamasına Git" onPress={() => navigation.navigate('Debriefing')} />
  </ScreenContainer>;
  if (error && !blockedNote) {
    return <ScreenContainer><Text>{error}</Text><Button title="Tekrar Dene" onPress={() => dispatch(fetchQuestions())} /></ScreenContainer>;
  }
  if (!loaded || blockedNote) {
    return (
      <ScreenContainer contentStyle={styles.centerContent}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.loadingText}>Hazırlanıyor…</Text>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      footer={
        <Button
          title="Okudum, Başla"
          onPress={() => navigation.navigate('Simulation')}
        />
      }>
      <View style={styles.header}>
        <Text style={styles.greeting}>
          Hoş geldiniz
          {user?.adSoyad || user?.fullName ? `, ${user.adSoyad ?? user.fullName}` : ''}{' '}
          👋
        </Text>
      </View>

      <Card>
        <Text style={styles.sectionLabel}>
          {preBriefingTitle ?? 'ÖN BİLGİLENDİRME'}
        </Text>
        <Text style={styles.body}>
          {preBriefingText ?? demoCase.preBriefing}
        </Text>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  centerContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    fontSize: 15,
    color: colors.textMuted,
  },
  header: {
    gap: spacing.xs,
  },
  greeting: {
    fontSize: 16,
    color: colors.textMuted,
  },
  caseTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  body: {
    fontSize: 16,
    lineHeight: 25,
    color: colors.text,
  },
});
