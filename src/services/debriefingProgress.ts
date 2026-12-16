import AsyncStorage from '@react-native-async-storage/async-storage';
const key = (id: number, phase: number) => `debriefing:v1:${id}:${phase}`;
export async function readDebriefing(id: number): Promise<Record<number, boolean>> {
  const values = await Promise.all([0, 1].map(i => AsyncStorage.getItem(key(id, i))));
  return {0: values[0] === '1', 1: values[1] === '1'};
}
export async function saveDebriefingPhase(id: number, phase: number) {
  await AsyncStorage.setItem(key(id, phase), '1');
}
