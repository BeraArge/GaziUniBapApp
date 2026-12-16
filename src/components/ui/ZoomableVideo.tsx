import React, { useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Video, { VideoRef } from 'react-native-video';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = { uri: string; paused: boolean; controlsEnabled: boolean; onEnd: () => void };
type Transform = { scale: number; x: number; y: number };
const initial = { scale: 1, x: 0, y: 0 };
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const clock = (v: number) => `${Math.floor(v / 60).toString().padStart(2, '0')}:${Math.floor(v % 60).toString().padStart(2, '0')}`;

export default function ZoomableVideo({ uri, paused, controlsEnabled, onEnd }: Props) {
  const video = useRef<VideoRef>(null);
  const loadingOpacity = useRef(new Animated.Value(1)).current;
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [watched, setWatched] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [transform, setTransform] = useState<Transform>(initial);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [panelVisible, setPanelVisible] = useState(true);
  const panelSwipe = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 12 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderRelease: (_, g) => { if (g.dy > 25) setPanelVisible(false); },
  })).current;
  const maxWatched = useRef(0);
  const pending = useRef<number | null>(null);
  const ended = useRef(false);
  const active = useRef(false);
  active.current = controlsEnabled && !paused && !ended.current;
  const bounds = useRef({ width: 0, height: 0 });
  const barWidth = useRef(0);
  const pose = useRef<Transform>(initial);
  const gesture = useRef<{ count: number; distance: number; x: number; y: number; base: Transform } | null>(null);
  const update = (next: Transform) => {
    const { width, height } = bounds.current;
    const scale = clamp(next.scale, 1, 4);
    const value = { scale, x: clamp(next.x, -width * (scale - 1) / 2, width * (scale - 1) / 2), y: clamp(next.y, -height * (scale - 1) / 2, height * (scale - 1) / 2) };
    pose.current = value;
    setTransform(value);
  };
  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponderCapture: () => active.current,
    onStartShouldSetPanResponder: () => active.current,
    onMoveShouldSetPanResponderCapture: () => active.current,
    onMoveShouldSetPanResponder: () => active.current,
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: () => { gesture.current = null; },
    onPanResponderMove: e => {
      if (!active.current) return;
      const touches = e.nativeEvent.touches;
      if (!touches.length) return;
      const a = touches[0], b = touches[1];
      const count = b ? 2 : 1;
      const x = b ? (a.pageX + b.pageX) / 2 : a.pageX;
      const y = b ? (a.pageY + b.pageY) / 2 : a.pageY;
      const distance = b ? Math.max(1, Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY)) : 1;
      const previous = gesture.current;
      if (!previous || previous.count !== count) {
        gesture.current = { count, distance, x, y, base: { ...pose.current } };
        return;
      }
      const scale = count === 2 ? previous.base.scale * distance / previous.distance : previous.base.scale;
      update({ scale, x: previous.base.x + x - previous.x, y: previous.base.y + y - previous.y });
    },
    onPanResponderRelease: (_, g) => {
      if (g.numberActiveTouches <= 1 && pose.current.scale === 1) {
        if (g.dy > 35 && Math.abs(g.dy) > Math.abs(g.dx)) setPanelVisible(false);
        else if (g.dy < -35 && Math.abs(g.dy) > Math.abs(g.dx)) setPanelVisible(true);
        else if (Math.abs(g.dx) < 8 && Math.abs(g.dy) < 8) setPanelVisible(v => !v);
      }
      gesture.current = null;
    },
    onPanResponderTerminate: () => { gesture.current = null; },
  })).current;
  const seek = (time: number) => {
    if (!active.current || pending.current !== null || !video.current || !Number.isFinite(time)) return;
    const target = clamp(time, 0, maxWatched.current);
    pending.current = target;
    video.current.seek(target, 0);
  };
  const onLayout = (e: LayoutChangeEvent) => {
    bounds.current = e.nativeEvent.layout;
    update(pose.current);
  };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={controlsEnabled ? 'auto' : 'none'}>
      <View style={styles.viewport} onLayout={onLayout}>
        <View pointerEvents="none" collapsable={false} style={[styles.videoLayer, transform.scale !== 1 && { transform: [{ translateX: transform.x }, { translateY: transform.y }, { scale: transform.scale }] }]}>
          <Video key={retry} ref={video} source={{ uri }} style={styles.video}
            resizeMode="contain" controls={false} viewType={0}
            paused={paused || userPaused || error} rate={1} repeat={false}
            playInBackground={false} playWhenInactive={false} progressUpdateInterval={250}
            onReadyForDisplay={() => { Animated.timing(loadingOpacity, {toValue: 0, duration: 200, useNativeDriver: true}).start(); }}
            onLoad={data => { setDuration(data.duration); setError(false); }}
            onProgress={data => {
              if (!active.current || pending.current !== null || !Number.isFinite(data.currentTime)) return;
              setCurrent(data.currentTime);
              if (!userPaused && data.currentTime > maxWatched.current) {
                maxWatched.current = data.currentTime;
                setWatched(data.currentTime);
              }
            }}
            onSeek={data => { pending.current = null; setCurrent(Math.min(data.currentTime, maxWatched.current)); }}
            onError={event => { console.warn("ZoomableVideo playback error", event); pending.current = null; setError(true); }}
            onEnd={() => {
              if (!active.current || pending.current !== null || ended.current) return;
              ended.current = true;
              update(initial);
              onEnd();
            }}
          />
        </View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {backgroundColor: '#000', opacity: loadingOpacity, zIndex: 1}]} />
        <View pointerEvents="auto" collapsable={false} style={styles.touchLayer} {...responder.panHandlers} />
      </View>
      {controlsEnabled && !paused && (panelVisible || error) && (
        <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.panel}>
          <View {...panelSwipe.panHandlers}>
            <Pressable accessibilityLabel="Video kontrollerini gizle" onPress={() => setPanelVisible(false)} style={{alignItems: 'center', paddingVertical: 5}}>
              <Text style={styles.text}>⌄</Text>
            </Pressable>
          </View>
          {error ? <Pressable onPress={() => { maxWatched.current = 0; pending.current = null; setWatched(0); setCurrent(0); setDuration(0); setUserPaused(false); setError(false); loadingOpacity.stopAnimation(); loadingOpacity.setValue(1); setRetry(v => v + 1); }}><Text style={styles.text}>Video yüklenemedi. Tekrar dene</Text></Pressable> : <>
            <Pressable accessibilityLabel="İzlenen bölümde konum seç" accessibilityRole="adjustable" accessibilityActions={[{name:'increment'}, {name:'decrement'}]} onAccessibilityAction={e => seek(current + (e.nativeEvent.actionName === 'increment' ? 10 : -10))} onLayout={e => { barWidth.current = e.nativeEvent.layout.width; }} onPress={e => { if (barWidth.current > 0) seek(e.nativeEvent.locationX / barWidth.current * duration); }} style={styles.trackHit}>
              <View pointerEvents="none" style={styles.track}>
                <View style={[styles.watched, { width: `${duration > 0 ? clamp(watched / duration * 100, 0, 100) : 0}%` }]} />
                <View style={[styles.progress, { width: `${duration > 0 ? clamp(current / duration * 100, 0, 100) : 0}%` }]} />
              </View>
            </Pressable>
            <View style={styles.row}>
              <Pressable style={styles.button} onPress={() => setUserPaused(v => !v)}><Text style={styles.text}>{userPaused ? 'Oynat' : 'Duraklat'}</Text></Pressable>
              <Pressable style={styles.button} onPress={() => seek(current - 10)}><Text style={styles.text}>−10 sn</Text></Pressable>
              <Text style={styles.text}>{clock(current)} / {clock(duration)}</Text>
              <Pressable accessibilityLabel="Uzaklaştır" style={styles.button} onPress={() => update({ ...pose.current, scale: pose.current.scale - 0.5 })}><Text style={styles.text}>−</Text></Pressable>
              <Pressable accessibilityLabel="Yakınlaştır" style={styles.button} onPress={() => update({ ...pose.current, scale: pose.current.scale + 0.5 })}><Text style={styles.text}>+</Text></Pressable>
            </View>
            <Text style={styles.hint}>İki parmakla yakınlaştır • Yalnızca izlenen bölümlere geçilebilir</Text>
          </>}
        </SafeAreaView>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  videoLayer: { flex: 1, width: "100%", height: "100%" },
  video: { width: "100%", height: "100%" },
  viewport: { ...StyleSheet.absoluteFill, overflow: 'hidden', backgroundColor: '#000' },
  touchLayer: { ...StyleSheet.absoluteFill, zIndex: 2, backgroundColor: 'rgba(0,0,0,0.001)' },
  panel: { zIndex: 3, position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.8)', paddingHorizontal: 12, paddingBottom: 8 },
  trackHit: { height: 30, justifyContent: 'center' },
  track: { height: 6, backgroundColor: '#555', borderRadius: 3, overflow: 'hidden' },
  watched: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#a0a0a0' },
  progress: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#43d6bd' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  button: { paddingVertical: 10, paddingHorizontal: 5 },
  text: { color: '#fff', fontSize: 13, fontWeight: '600' },
  hint: { color: '#ddd', fontSize: 11, textAlign: 'center' },
});
