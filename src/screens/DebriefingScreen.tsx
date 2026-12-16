import {DEV_TEST_MODE} from '../config';
import React, {useEffect, useRef, useState} from 'react';
import {Alert, StyleSheet, Text, View} from 'react-native';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import ScreenContainer from '../components/ui/ScreenContainer';
import TextField from '../components/ui/TextField';
import {MainScreenProps} from '../navigation/types';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {submitCozumlemeCevap} from '../store/questionsSlice';
import {readDebriefing, saveDebriefingPhase} from '../services/debriefingProgress';
import {useAuth} from '../store/useAuth';
import {colors, spacing} from '../theme/colors';

const INTRO = `Sevgili öğrenciler,

Simülasyon sırasında karşılaştığınız olaylar; ilaç güvenliği, kan transfüzyonu güvenliği, enfeksiyonların önlenmesi, hasta düşmelerinin önlenmesi, hasta değerlendirmeleri, güvenli hasta devri, ekip içi iletişim, kayıt süreçleri ve hataların bildirilmesi gibi gerçek klinik uygulamalarda sıklıkla karşılaşılan hasta güvenliği durumlarını yansıtmaktadır. Şimdi yaşadığınız bu deneyimleri ekrana gelecek soruları yanıtlayarak bizimle paylaşabilirsiniz.`;

const CLOSING = `Sevgili öğrenciler,

Video tabanlı simülasyon uygulaması tamamlanmıştır. Bir sonraki aşamada, simülasyon deneyimlerinizi değerlendireceğiniz yüz yüze çözümleme oturumuna geçilecektir.

Teşekkür ederiz.

Araştırma Ekibi.`;

type Phase = {
  asama: string; // API'ye gönderilecek aşama adı
  questions: string[];
};

const PHASES: Phase[] = [
  {
    asama: 'Tanımlama',
    questions: [
      'İzlediğiniz simülasyon senaryosunda dikkatinizi çeken olay veya durumu kısaca belirtiniz.',
    ],
  },
  {
    asama: 'Reaksiyon',
    questions: [
      'Simülasyon senaryosunu izlerken neler hissettiniz?',
    ],
  },
];

export default function DebriefingScreen({
  navigation,
}: MainScreenProps<'Debriefing'>) {
  const {logout, user} = useAuth();
  const userId = user?.id as number | undefined;
  const busyRef = useRef(false);
  const [ready, setReady] = useState(false);
  const dispatch = useAppDispatch();
  const {submitting} = useAppSelector(s => s.questions);

  // Cevaplar "phaseIndex-questionIndex" anahtarıyla saklanır.
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [savedPhases, setSavedPhases] = useState<Record<number, boolean>>({});
  const [activePhase, setActivePhase] = useState<number | null>(null);

  const allSaved = PHASES.every((_, i) => savedPhases[i]);
  useEffect(() => {
    if (DEV_TEST_MODE) { setReady(true); return; }
    let live = true;
    if (userId != null) readDebriefing(userId).then(v => { if (live) { setSavedPhases(v); setReady(true); } }).catch(() => { if (live) Alert.alert('Hata', 'İlerleme okunamadı. Ekranı tekrar açın.'); });
    return () => { live = false; };
  }, [userId]);

  const setAnswer = (key: string, value: string) =>
    setAnswers(prev => ({...prev, [key]: value}));

  const submitPhase = async (phaseIndex: number) => {
    if (!ready || busyRef.current || savedPhases[phaseIndex] || userId == null) return;
    const phase = PHASES[phaseIndex];
    const soruCevap = phase.questions.map((soru, i) => ({
      soru,
      cevap: (answers[`${phaseIndex}-${i}`] ?? '').trim(),
    }));

    if (soruCevap.some(sc => !sc.cevap)) {
      Alert.alert(
        'Eksik cevap',
        'Lütfen ilgili soruları yanıtlayın.',
      );
      return;
    }

    if (DEV_TEST_MODE) {
      setSavedPhases(prev => ({...prev, [phaseIndex]: true}));
      Alert.alert('Test kaydı', 'Cevap yalnızca ekranda kaydedildi. Sunucuya gönderilmedi.');
      return;
    }
    busyRef.current = true;
    setActivePhase(phaseIndex);
    const result: any = await dispatch(
      submitCozumlemeCevap({asama: phase.asama, soruCevap}),
    );


    if (result?.meta?.requestStatus === 'fulfilled') {
      setSavedPhases(prev => ({...prev, [phaseIndex]: true}));
      try { await saveDebriefingPhase(userId, phaseIndex); } catch { Alert.alert('Uyarı', 'Cevap sunucuya kaydedildi ancak cihazdaki ilerleme kaydedilemedi.'); }
      Alert.alert('Kaydedildi', 'Cevabınız kaydedildi.');
    } else {
      Alert.alert(
        'Kaydedilemedi',
        String(result?.payload ?? 'Bir hata oluştu, lütfen tekrar deneyin.'),
      );
    }
    setActivePhase(null);
    busyRef.current = false;
  };

  return (
    <ScreenContainer
      contentStyle={styles.content}
      footer={allSaved && ready ? <Button title="Çıkış Yap" onPress={logout} /> : <Text style={styles.subtitle}>Çıkış yapmak için tüm çözümleme cevaplarını kaydediniz.</Text>}>
      <View style={styles.header}>
        <Text style={styles.emoji}>🤝</Text>
        <Text style={styles.title}>Çözümleme Oturumu</Text>
        <Text style={styles.subtitle}>{DEV_TEST_MODE ? "TEST MODU — kayıt yapılmaz" : "Debriefing"}</Text>
      </View>

      <Card>
        <Text style={styles.body}>{INTRO}</Text>
      </Card>

      {PHASES.map((phase, phaseIndex) => {
        const saved = savedPhases[phaseIndex];
        const busy = submitting && activePhase === phaseIndex;
        return (
          <Card key={phase.asama} style={styles.phaseCard}>
            {phase.questions.map((q, i) => (
              <View key={i} style={styles.questionBlock}>
                <Text style={styles.questionText}>
                  {phaseIndex + 1}. {q}
                </Text>
                <TextField
                  value={answers[`${phaseIndex}-${i}`] ?? ''}
                  onChangeText={t => setAnswer(`${phaseIndex}-${i}`, t)}
                  placeholder="Cevabınızı yazın…"
                  multiline
                  editable={ready && !saved && activePhase === null}
                />
              </View>
            ))}
            <Button
              title={saved ? 'Kaydedildi ✓' : 'Cevabı Kaydet'}
              onPress={() => submitPhase(phaseIndex)}
              loading={busy}
              disabled={!ready || saved || activePhase !== null}
            />
          </Card>
        );
      })}

      {PHASES.every((_, index) => savedPhases[index]) && (
        <Card>
          <Text style={styles.body}>{CLOSING}</Text>
        </Card>
      )}

      <Button
        title={DEV_TEST_MODE ? "Test Menüsüne Dön" : "Sonuçlara Dön"}
        variant="outline"
        onPress={() => DEV_TEST_MODE ? navigation.navigate("PreBriefing") : navigation.goBack()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: spacing.lg,
  },
  header: {
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  emoji: {
    fontSize: 48,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textMuted,
  },
  body: {
    fontSize: 16,
    lineHeight: 25,
    color: colors.text,
  },
  phaseCard: {
    gap: spacing.md,
  },
  questionBlock: {
    gap: spacing.xs,
  },
  questionText: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
    fontWeight: '500',
  },
});
