import React, { useEffect, useRef } from 'react';
import {
    Animated,
    Dimensions,
    Easing,
    Image,
    Platform,
    StyleSheet,
    Text,
    View,
} from 'react-native';

const { width: W, height: H } = Dimensions.get('window');

// Mosaic tile config — mimics Pinterest's staggered grid
const COLS = 3;
const TILE_W = Math.floor(W / COLS);
const TILE_HEIGHTS = [160, 120, 180, 140, 100, 170, 150, 130, 190, 110, 160, 140];
const TILE_COLORS = [
  '#FBEAF0', '#F4C0D1', '#fff0f5',
  '#F5C4B3', '#FAECE7', '#fff8f0',
  '#FBEAF0', '#F0997B', '#F4C0D1',
  '#fff0f5', '#FAECE7', '#FBEAF0',
];

interface Props {
  onFinish: () => void;
}

export default function SplashScreen({ onFinish }: Props) {
  const tileAnims = useRef(
    TILE_HEIGHTS.map(() => new Animated.Value(0))
  ).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.85)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const exitOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Stagger tiles popping in
    const tileAnimations = tileAnims.map((anim, i) =>
      Animated.timing(anim, {
        toValue: 1,
        duration: 400,
        delay: i * 60,
        easing: Easing.out(Easing.back(1.2)),
        useNativeDriver: true,
      })
    );

    Animated.sequence([
      // 1. Tiles stagger in
      Animated.stagger(60, tileAnimations),

      // 2. Logo fades + scales in
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 350,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 6,
          tension: 80,
          useNativeDriver: true,
        }),
      ]),

      // 3. Hold
      Animated.delay(900),

      // 4. Fade overlay white then exit
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 400,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      onFinish();
    });
  }, []);

  // Build columns for masonry layout
  const columns: number[][] = [[], [], []];
  TILE_HEIGHTS.forEach((_, i) => columns[i % COLS].push(i));

  return (
    <View style={styles.root}>
      {/* Masonry mosaic */}
      <View style={styles.mosaic}>
        {columns.map((colIndices, colIdx) => (
          <View key={colIdx} style={styles.column}>
            {colIndices.map((tileIdx) => (
              <Animated.View
                key={tileIdx}
                style={[
                  styles.tile,
                  {
                    height: TILE_HEIGHTS[tileIdx],
                    backgroundColor: TILE_COLORS[tileIdx],
                    opacity: tileAnims[tileIdx],
                    transform: [
                      {
                        translateY: tileAnims[tileIdx].interpolate({
                          inputRange: [0, 1],
                          outputRange: [30, 0],
                        }),
                      },
                      {
                        scale: tileAnims[tileIdx].interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.92, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                {/* Subtle inner detail */}
                <View style={styles.tileInner} />
              </Animated.View>
            ))}
          </View>
        ))}
      </View>

      {/* Frosted overlay so logo reads clearly */}
      <View style={styles.frosted} />

      {/* Logo */}
      <Animated.View
        style={[
          styles.logoWrap,
          {
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          },
        ]}
      >
        <View style={styles.logoCard}>
          <Image
            source={require('@/assets/images/logo.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={styles.logoSub}>loading your experience</Text>
          <View style={styles.dotsRow}>
            {[0, 1, 2].map((i) => (
              <PulseDot key={i} delay={i * 180} />
            ))}
          </View>
        </View>
      </Animated.View>

      {/* Exit fade overlay */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.exitOverlay,
          { opacity: overlayOpacity },
        ]}
        pointerEvents="none"
      />
    </View>
  );
}

function PulseDot({ delay }: { delay: number }) {
  const anim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration: 500,
          delay,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0.3,
          duration: 500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  return (
    <Animated.View style={[styles.dot, { opacity: anim }]} />
  );
}

const PINK = '#D4537E';
const MONO = Platform.select({ web: "'DM Mono', monospace", default: 'monospace' });
const SERIF = Platform.select({ web: "'Playfair Display', serif", default: 'serif' });

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#fff8f0',
    overflow: 'hidden',
  },
  mosaic: {
    flexDirection: 'row',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  column: {
    flex: 1,
    flexDirection: 'column',
    gap: 6,
    padding: 3,
  },
  tile: {
    borderRadius: 8,
    overflow: 'hidden',
  },
  tileInner: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    height: 8,
    backgroundColor: 'rgba(212,83,126,0.08)',
    borderRadius: 4,
  },
  frosted: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,248,240,0.72)',
  },
  logoWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoCard: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 36,
    paddingHorizontal: 48,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#F4C0D1',
  },
  logoImage: {
    width: 200,
    height: 80,
    marginBottom: 4,
  },
  logoSub: {
    fontSize: 11,
    color: '#B4B2A9',
    letterSpacing: 2,
    fontFamily: MONO,
    textTransform: 'lowercase',
    marginTop: 2,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: PINK,
  },
  exitOverlay: {
    backgroundColor: '#fff8f0',
  },
});
