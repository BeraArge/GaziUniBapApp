import React, {useState} from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import DeleteAccountScreen from '../../screens/DeleteAccountScreen';
import {colors} from '../../theme/colors';

export default function DeleteAccountButton({onVisibilityChange}: {onVisibilityChange?: (open: boolean) => void}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const change = (value: boolean) => {setOpen(value); onVisibilityChange?.(value);};
  const close = () => {if (!busy) change(false);};
  return <View>
    <Pressable accessibilityRole="button" onPress={() => change(true)} style={styles.button}>
      <Text style={styles.text}>Hesabımı Sil</Text>
    </Pressable>
    {open && <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={close}>
      <DeleteAccountScreen onClose={close} onBusy={setBusy} />
    </Modal>}
  </View>;
}
const styles = StyleSheet.create({
  button: {backgroundColor: colors.danger, borderRadius: 8, paddingHorizontal: 10, minHeight: 40, justifyContent: 'center'},
  text: {color: colors.white, fontSize: 13, fontWeight: '700'},
});
