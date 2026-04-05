import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const NUM_PHOTOS = 3;
const COUNTDOWN_FROM = 3;
const SCREEN_WIDTH = Dimensions.get('window').width;
const CAM_WIDTH = Math.min(SCREEN_WIDTH - 32, 480);
const CAM_HEIGHT = Math.round(CAM_WIDTH * 0.75);

type AppPhase = 'idle' | 'permission' | 'denied' | 'ready' | 'running' | 'done';

// ----------------------------------------------------------------
// Filter definitions
// Each filter is a stack of View layers rendered over the camera.
// On web we also inject a CSS filter string onto the <video> element.
// ----------------------------------------------------------------
type FilterLayer = {
  backgroundColor: string;
  opacity: number;
  mixBlendMode?: string; // web only
};

type Filter = {
  id: string;
  label: string;
  emoji: string;
  // Layers stacked over the camera (bottom → top)
  layers: FilterLayer[];
  // CSS filter applied to the <video> on web
  cssFilter?: string;
  // Tint applied to strip photo thumbnails so preview matches
  stripTint?: string;
};

const FILTERS: Filter[] = [
  {
    id: 'none',
    label: 'none',
    emoji: '○',
    layers: [],
    cssFilter: 'none',
    stripTint: undefined,
  },
  {
    // Instagram Paris: warm rose-gold bloom, lifted shadows, soft pink cast
    id: 'paris',
    label: 'paris',
    emoji: '🌸',
    layers: [
      { backgroundColor: '#c9826b', opacity: 0.18 }, // warm amber base
      { backgroundColor: '#f7c5d0', opacity: 0.22 }, // pink highlight
      { backgroundColor: '#ffffff', opacity: 0.08 }, // lifted shadows
    ],
    cssFilter: 'sepia(0.25) saturate(1.4) brightness(1.08) contrast(0.92) hue-rotate(-8deg)',
    stripTint: 'rgba(247,197,208,0.28)',
  },
  {
    // Retro camera: desaturated, high contrast, yellowed grain feel
    id: 'retro',
    label: 'retro',
    emoji: '📷',
    layers: [
      { backgroundColor: '#3a2a10', opacity: 0.22 }, // dark sepia base
      { backgroundColor: '#d4a84b', opacity: 0.14 }, // yellow grain tint
      { backgroundColor: '#000000', opacity: 0.12 }, // deepen blacks
    ],
    cssFilter: 'sepia(0.6) contrast(1.25) brightness(0.92) saturate(0.7) grayscale(0.2)',
    stripTint: 'rgba(212,168,75,0.22)',
  },
  {
    // Sakura — Japanese cherry blossom: soft pink, hazy, dreamy pastel
    id: 'sakura',
    label: 'sakura',
    emoji: '🌺',
    layers: [
      { backgroundColor: '#f9d0e0', opacity: 0.28 }, // blossom pink
      { backgroundColor: '#ffffff', opacity: 0.12 }, // haze
      { backgroundColor: '#f4a7c0', opacity: 0.10 }, // deeper petal
    ],
    cssFilter: 'saturate(0.85) brightness(1.12) contrast(0.88) hue-rotate(5deg) sepia(0.1)',
    stripTint: 'rgba(249,208,224,0.32)',
  },
  {
    // Wabi-sabi — Japanese muted earth: desaturated olive-green, aged warmth
    id: 'wabi',
    label: 'wabi-sabi',
    emoji: '🍵',
    layers: [
      { backgroundColor: '#5c5c3d', opacity: 0.20 }, // olive shadow
      { backgroundColor: '#c8b89a', opacity: 0.18 }, // warm parchment
      { backgroundColor: '#000000', opacity: 0.08 }, // aged depth
    ],
    cssFilter: 'sepia(0.35) saturate(0.65) contrast(1.1) brightness(0.95) grayscale(0.15)',
    stripTint: 'rgba(200,184,154,0.25)',
  },
  {
    // Ink wash — Chinese 水墨 (shuǐ mò): near-monochrome, cool blue-grey, misty
    id: 'suimo',
    label: 'ink wash',
    emoji: '🖌️',
    layers: [
      { backgroundColor: '#1a2535', opacity: 0.18 }, // deep ink blue
      { backgroundColor: '#8fafc7', opacity: 0.16 }, // mist
      { backgroundColor: '#e8f0f5', opacity: 0.10 }, // paper white
    ],
    cssFilter: 'grayscale(0.55) sepia(0.15) contrast(1.2) brightness(1.05) saturate(0.5) hue-rotate(195deg)',
    stripTint: 'rgba(143,175,199,0.28)',
  },
];

type Props = {
  route?: { params?: { overlayImageUri?: string } };
};

export default function CameraScreen({ route }: Props) {
  const overlayImageUri = route?.params?.overlayImageUri ?? null;
  const [phase, setPhase] = useState<AppPhase>('idle');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [smile, setSmile] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photosTaken, setPhotosTaken] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [flash, setFlash] = useState(false);
  const [activeFilter, setActiveFilter] = useState<Filter>(FILTERS[0]);

  // Native camera
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();

  // Web-only refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // ----------------------------------------------------------------
  // Apply CSS filter to web video whenever activeFilter changes
  // ----------------------------------------------------------------
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const vid = videoRef.current;
    if (vid && activeFilter.cssFilter) {
      vid.style.filter = activeFilter.cssFilter === 'none' ? '' : activeFilter.cssFilter;
    }
  }, [activeFilter]);

  // ----------------------------------------------------------------
  // Web: inject <video> element
  // ----------------------------------------------------------------
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const host = document.getElementById('__photobooth_video_host__');
    if (!host || host.querySelector('video')) return;

    const vid = document.createElement('video');
    vid.autoplay = true;
    vid.playsInline = true;
    vid.muted = true;
    vid.style.cssText =
      'width:100%;height:100%;object-fit:cover;transform:scaleX(-1);display:block;';
    if (activeFilter.cssFilter && activeFilter.cssFilter !== 'none') {
      vid.style.filter = activeFilter.cssFilter;
    }
    host.appendChild(vid);
    videoRef.current = vid;

    if (streamRef.current) vid.srcObject = streamRef.current;

    return () => {
      vid.remove();
      videoRef.current = null;
    };
  }, [phase]);

  // Web: stop stream on unmount
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // ----------------------------------------------------------------
  // Request camera permission
  // ----------------------------------------------------------------
  const requestCamera = useCallback(async () => {
    if (Platform.OS === 'web') {
      setPhase('permission');
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });
        streamRef.current = s;
        setPhase('ready');
        setStatusText('ready — hit start!');
      } catch {
        setPhase('denied');
      }
    } else {
      const result = await requestPermission();
      if (result.granted) {
        setPhase('ready');
        setStatusText('ready — hit start!');
      } else {
        setPhase('denied');
      }
    }
  }, [requestPermission]);

  // ----------------------------------------------------------------
  // Snap a single photo
  // ----------------------------------------------------------------
  const snapPhoto = useCallback(async (): Promise<string> => {
    if (Platform.OS === 'web') {
      const vid = videoRef.current;
      if (!vid) return '';
      const c = document.createElement('canvas');
      c.width = vid.videoWidth || 640;
      c.height = vid.videoHeight || 480;
      const ctx = c.getContext('2d');
      if (!ctx) return '';
      ctx.drawImage(vid, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.85);
    } else {
      if (!cameraRef.current) return '';
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.85 });
      return photo?.uri ?? '';
    }
  }, []);

  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

  const triggerFlash = useCallback(() => {
    setFlash(true);
    setTimeout(() => setFlash(false), 120);
  }, []);

  // ----------------------------------------------------------------
  // Main photobooth sequence
  // ----------------------------------------------------------------
  const startBooth = useCallback(async () => {
    if (phase === 'running') return;
    setPhase('running');
    setPhotos([]);
    setPhotosTaken(0);

    const snapped: string[] = [];

    for (let shot = 0; shot < NUM_PHOTOS; shot++) {
      setStatusText(`photo ${shot + 1} of ${NUM_PHOTOS}`);

      for (let c = COUNTDOWN_FROM; c >= 1; c--) {
        setCountdown(c);
        setSmile(false);
        await sleep(900);
      }

      setCountdown(null);
      setSmile(true);
      await sleep(300);

      const uri = await snapPhoto();
      snapped.push(uri);
      triggerFlash();

      setSmile(false);
      setPhotos([...snapped]);
      setPhotosTaken(shot + 1);

      if (shot < NUM_PHOTOS - 1) {
        setStatusText('get ready...');
        await sleep(1200);
      }
    }

    setCountdown(null);
    setSmile(false);
    setStatusText('done! save your strip below.');
    setPhase('done');
  }, [phase, snapPhoto, triggerFlash]);

  // ----------------------------------------------------------------
  // Download strip (web only)
  // ----------------------------------------------------------------
  const downloadStrip = useCallback(() => {
    if (Platform.OS !== 'web' || photos.length < NUM_PHOTOS) return;
    const W = 320, PAD = 12, GAP = 8;
    const H_each = Math.round(W * 0.75);
    const totalH = PAD * 2 + H_each * NUM_PHOTOS + GAP * (NUM_PHOTOS - 1) + 28;

    const c = document.createElement('canvas');
    c.width = W + PAD * 2;
    c.height = totalH;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#fff8f0';
    ctx.fillRect(0, 0, c.width, c.height);

    let y = PAD;
    const drawNext = (i: number, done: () => void) => {
      if (i >= NUM_PHOTOS) { done(); return; }
      const img = document.createElement('img');
      img.onload = () => {
        ctx.save();
        ctx.translate(PAD + W / 2, y + H_each / 2);
        ctx.scale(-1, 1);
        ctx.drawImage(img, -W / 2, -H_each / 2, W, H_each);
        ctx.restore();
        y += H_each + GAP;
        drawNext(i + 1, done);
      };
      img.src = photos[i];
    };

    drawNext(0, () => {
      ctx.fillStyle = '#D4537E';
      ctx.font = '500 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('photobooth', c.width / 2, totalH - 10);
      const a = document.createElement('a');
      a.download = 'photobooth_strip.jpg';
      a.href = c.toDataURL('image/jpeg', 0.92);
      a.click();
    });
  }, [photos]);

  const retake = useCallback(() => {
    setPhase('ready');
    setPhotos([]);
    setPhotosTaken(0);
    setCountdown(null);
    setSmile(false);
    setStatusText('ready — hit start!');
  }, []);

  // ----------------------------------------------------------------
  // Render helpers
  // ----------------------------------------------------------------
  const isRunning = phase === 'running';
  const isDone = phase === 'done';
  const showCamera = phase === 'ready' || phase === 'running' || phase === 'done';

  // Filter overlay layers rendered on top of the camera
  const renderFilterLayers = () =>
    activeFilter.layers.map((layer, i) => (
      <View
        key={i}
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: layer.backgroundColor,
            opacity: layer.opacity,
            zIndex: 2 + i,
          },
        ]}
        pointerEvents="none"
      />
    ));

  const renderViewfinder = () => {
    if (Platform.OS === 'web') {
      return (
        <View style={[styles.cameraWrap, { width: CAM_WIDTH, height: CAM_HEIGHT }]}>
          {/* @ts-ignore */}
          <div
            id="__photobooth_video_host__"
            style={{ width: '100%', height: '100%', overflow: 'hidden' }}
          />
          {renderFilterLayers()}
          {flash && <View style={[styles.flashOverlay, { zIndex: 20 }]} />}
          {countdown !== null && (
            <View style={[styles.countdownOverlay, { zIndex: 15 }]}>
              <Text style={styles.countdownNum}>{countdown}</Text>
            </View>
          )}
          {smile && (
            <View style={[styles.smileLabel, { zIndex: 15 }]}>
              <Text style={styles.smileText}>smile!</Text>
            </View>
          )}
        </View>
      );
    }

    return (
      <View style={[styles.cameraWrap, { width: CAM_WIDTH, height: CAM_HEIGHT }]}>
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="front"
        />
        {renderFilterLayers()}
        {flash && <View style={[styles.flashOverlay, { zIndex: 20 }]} />}
        {countdown !== null && (
          <View style={[styles.countdownOverlay, { zIndex: 15 }]}>
            <Text style={styles.countdownNum}>{countdown}</Text>
          </View>
        )}
        {smile && (
          <View style={[styles.smileLabel, { zIndex: 15 }]}>
            <Text style={styles.smileText}>smile!</Text>
          </View>
        )}
      </View>
    );
  };

  // ----------------------------------------------------------------
  // JSX
  // ----------------------------------------------------------------
  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>
        photo<Text style={styles.titleAccent}>booth</Text>
      </Text>

      {/* Permission / idle */}
      {(phase === 'idle' || phase === 'denied' || phase === 'permission') && (
        <View style={styles.permBox}>
          <Text style={styles.permText}>
            {phase === 'denied'
              ? 'camera access was denied.\nplease allow camera access in settings and try again.'
              : 'this photobooth needs your camera to take a 3-shot series with countdown.'}
          </Text>
          <Pressable
            style={({ pressed }) => [styles.btnPrimary, pressed && styles.btnPressed]}
            onPress={requestCamera}
          >
            <Text style={styles.btnTextLight}>
              {phase === 'denied' ? 'try again' : 'allow camera'}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Viewfinder */}
      {showCamera && renderViewfinder()}

      {/* Filter selector — shown when not running */}
      {showCamera && !isRunning && (
        <View style={styles.filterBar}>
          <Text style={styles.filterBarLabel}>filter</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            {FILTERS.map((f) => {
              const isActive = f.id === activeFilter.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setActiveFilter(f)}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                >
                  <Text style={styles.filterEmoji}>{f.emoji}</Text>
                  <Text style={[styles.filterLabel, isActive && styles.filterLabelActive]}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Controls */}
      {showCamera && (
        <View style={styles.controls}>
          <Pressable
            style={({ pressed }) => [
              styles.btnPrimary,
              isRunning && styles.btnDisabled,
              pressed && !isRunning && styles.btnPressed,
            ]}
            onPress={isDone ? retake : startBooth}
            disabled={isRunning}
          >
            <Text style={styles.btnTextLight}>
              {isDone ? 'retake' : 'start (3 photos)'}
            </Text>
          </Pressable>

          {isDone && Platform.OS === 'web' && (
            <Pressable
              style={({ pressed }) => [styles.btnOutline, pressed && styles.btnOutlinePressed]}
              onPress={downloadStrip}
            >
              <Text style={styles.btnTextDark}>save strip</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Status */}
      {!!statusText && <Text style={styles.status}>{statusText}</Text>}

      {/* Photo strip */}
      {showCamera && (
        <View style={[styles.stripWrap, { width: CAM_WIDTH }]}>
          <Text style={styles.stripLabel}>your photos</Text>
          <View style={styles.strip}>
            {Array.from({ length: NUM_PHOTOS }, (_, i) => {
              const uri = photos[i];
              if (uri) {
                return (
                  <View key={i} style={styles.stripPhotoWrap}>
                    <Image
                      source={{ uri }}
                      style={styles.stripPhoto}
                      resizeMode="cover"
                    />
                    {/* Filter tint on strip thumbnail */}
                    {activeFilter.stripTint && (
                      <View
                        style={[
                          StyleSheet.absoluteFill,
                          { backgroundColor: activeFilter.stripTint, borderRadius: 2 },
                        ]}
                        pointerEvents="none"
                      />
                    )}
                    {overlayImageUri && (
                      <Image
                        source={{ uri: overlayImageUri }}
                        style={styles.overlayImage}
                        resizeMode="contain"
                      />
                    )}
                  </View>
                );
              }
              return (
                <View key={i} style={styles.stripPlaceholder}>
                  <Text style={styles.placeholderText}>
                    {i < photosTaken ? '...' : ''}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const PINK = '#D4537E';
const MONO = Platform.select({ web: "'DM Mono', monospace", default: 'monospace' });
const SERIF = Platform.select({ web: "'Playfair Display', serif", default: 'serif' });

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#fff8f0',
    alignItems: 'center',
    paddingTop: 48,
    paddingBottom: 32,
    paddingHorizontal: 16,
    gap: 20,
  },
  title: {
    fontFamily: SERIF,
    fontSize: 32,
    fontWeight: '700',
    color: '#2C2C2A',
    letterSpacing: -0.5,
  },
  titleAccent: { color: PINK },

  permBox: {
    alignItems: 'center',
    gap: 16,
    padding: 32,
    backgroundColor: '#fff0f5',
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#F4C0D1',
    maxWidth: 360,
  },
  permText: {
    fontSize: 13,
    color: '#5F5E5A',
    textAlign: 'center',
    lineHeight: 22,
    fontFamily: MONO,
  },

  cameraWrap: {
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#F4C0D1',
  },
  flashOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'white',
  },
  countdownOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  countdownNum: {
    fontSize: 96,
    fontWeight: '700',
    color: 'white',
    fontFamily: SERIF,
    lineHeight: 96,
  },
  smileLabel: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    backgroundColor: PINK,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 2,
  },
  smileText: {
    color: 'white',
    fontSize: 13,
    letterSpacing: 1,
    fontFamily: MONO,
  },

  // Filter bar
  filterBar: {
    width: '100%',
    gap: 8,
  },
  filterBarLabel: {
    fontSize: 11,
    letterSpacing: 2,
    color: '#888780',
    textTransform: 'uppercase',
    fontFamily: MONO,
    paddingHorizontal: 2,
  },
  filterScroll: {
    gap: 8,
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  filterChip: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#F4C0D1',
    backgroundColor: 'white',
    minWidth: 64,
  },
  filterChipActive: {
    backgroundColor: PINK,
    borderColor: PINK,
  },
  filterEmoji: {
    fontSize: 18,
  },
  filterLabel: {
    fontSize: 10,
    letterSpacing: 0.5,
    color: '#888780',
    fontFamily: MONO,
  },
  filterLabelActive: {
    color: 'white',
  },

  controls: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  btnPrimary: {
    backgroundColor: PINK,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 2,
    borderWidth: 1.5,
    borderColor: PINK,
  },
  btnOutline: {
    backgroundColor: 'transparent',
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 2,
    borderWidth: 1.5,
    borderColor: '#B4B2A9',
  },
  btnPressed: { opacity: 0.75 },
  btnOutlinePressed: { backgroundColor: '#fff0f5' },
  btnDisabled: { opacity: 0.4 },
  btnTextLight: {
    color: 'white',
    fontSize: 13,
    letterSpacing: 0.5,
    fontFamily: MONO,
  },
  btnTextDark: {
    color: '#2C2C2A',
    fontSize: 13,
    letterSpacing: 0.5,
    fontFamily: MONO,
  },

  status: {
    fontSize: 12,
    color: '#888780',
    letterSpacing: 0.5,
    fontFamily: MONO,
    textAlign: 'center',
  },

  stripWrap: { gap: 8 },
  stripLabel: {
    fontSize: 11,
    letterSpacing: 2,
    color: '#888780',
    textTransform: 'uppercase',
    fontFamily: MONO,
  },
  strip: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#fff0f5',
    borderWidth: 1.5,
    borderColor: '#F4C0D1',
    borderRadius: 4,
    padding: 10,
  },
  stripPhotoWrap: {
    flex: 1,
    aspectRatio: 4 / 3,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: '#F4C0D1',
    overflow: 'hidden',
  },
  stripPhoto: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 2,
  },
  overlayImage: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 2,
  },
  stripPlaceholder: {
    flex: 1,
    aspectRatio: 4 / 3,
    backgroundColor: 'white',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#F4C0D1',
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    fontSize: 20,
    color: '#D3D1C7',
  },
});
