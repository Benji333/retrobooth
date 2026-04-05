import { createNativeStackNavigator, NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import CameraScreen from './CameraScreen';
import SplashScreen from './SplashScreen';

// ----------------------------------------------------------------
// Navigation types
// ----------------------------------------------------------------
type RootStackParamList = {
  Home: undefined;
  Camera: { overlayImageUri?: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

// ----------------------------------------------------------------
// Home Screen
// ----------------------------------------------------------------
function HomeScreen({ navigation }: { navigation: HomeScreenNavigationProp }) {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.inner}>
        {/* Film strip top */}
        <View style={styles.filmStrip}>
          {Array.from({ length: 6 }).map((_, i) => (
            <View key={i} style={styles.filmHole} />
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.eyebrow}>est. 2025</Text>
          <Text style={styles.title}>
            photo<Text style={styles.titleAccent}>booth</Text>
          </Text>
          <Text style={styles.subtitle}>
            3 shots · countdown timer · instant strip
          </Text>

          <View style={styles.divider} />

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            onPress={() =>
              navigation.navigate('Camera', {})
            }
          >
            <Text style={styles.buttonText}>open booth</Text>
          </Pressable>

          <Text style={styles.hint}>smile for the camera</Text>
        </View>

        {/* Film strip bottom */}
        <View style={styles.filmStrip}>
          {Array.from({ length: 6 }).map((_, i) => (
            <View key={i} style={styles.filmHole} />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

// ----------------------------------------------------------------
// Root App — handles splash then navigator
// ----------------------------------------------------------------
export default function App() {
  const [splashDone, setSplashDone] = useState(false);

  if (!splashDone) {
    return <SplashScreen onFinish={() => setSplashDone(true)} />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Camera" component={CameraScreen} />
    </Stack.Navigator>
  );
}

// ----------------------------------------------------------------
// Styles
// ----------------------------------------------------------------
const PINK = '#D4537E';
const MONO = Platform.select({ web: "'DM Mono', monospace", default: 'monospace' });
const SERIF = Platform.select({ web: "'Playfair Display', serif", default: 'serif' });

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#fff8f0',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  inner: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 380,
    paddingHorizontal: 24,
  },

  filmStrip: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#2C2C2A',
    paddingVertical: 8,
    paddingHorizontal: 16,
    width: '100%',
    justifyContent: 'center',
  },
  filmHole: {
    width: 18,
    height: 12,
    backgroundColor: '#fff8f0',
    borderRadius: 2,
  },

  card: {
    backgroundColor: 'white',
    width: '100%',
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 28,
    gap: 12,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#F4C0D1',
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 3,
    color: '#B4B2A9',
    textTransform: 'uppercase',
    fontFamily: MONO,
  },
  title: {
    fontSize: 42,
    fontWeight: '700',
    color: '#2C2C2A',
    fontFamily: SERIF,
    letterSpacing: -1,
    lineHeight: 48,
  },
  titleAccent: { color: PINK },
  subtitle: {
    fontSize: 12,
    color: '#888780',
    letterSpacing: 0.5,
    fontFamily: MONO,
    textAlign: 'center',
  },
  divider: {
    width: 40,
    height: 1.5,
    backgroundColor: '#F4C0D1',
    marginVertical: 4,
  },

  // Upload
  uploadSection: {
    width: '100%',
    gap: 8,
    alignItems: 'center',
  },
  uploadLabel: {
    fontSize: 11,
    letterSpacing: 2,
    color: '#888780',
    textTransform: 'uppercase',
    fontFamily: MONO,
    alignSelf: 'flex-start',
  },
  uploadHint: {
    fontSize: 11,
    color: '#B4B2A9',
    fontFamily: MONO,
    alignSelf: 'flex-start',
    marginTop: -4,
  },
  uploadBox: {
    width: '100%',
    height: 90,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#F4C0D1',
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff0f5',
    gap: 4,
  },
  uploadBoxPressed: { backgroundColor: '#FBEAF0' },
  uploadIcon: {
    fontSize: 22,
    color: PINK,
    fontFamily: MONO,
    lineHeight: 26,
  },
  uploadBoxText: {
    fontSize: 12,
    color: '#D4537E',
    letterSpacing: 1,
    fontFamily: MONO,
  },
  previewWrap: {
    width: '100%',
    gap: 8,
  },
  previewImage: {
    width: '100%',
    height: 120,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#F4C0D1',
  },
  previewActions: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'flex-end',
  },
  btnSmall: {
    backgroundColor: PINK,
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 2,
    borderWidth: 1.5,
    borderColor: PINK,
  },
  btnSmallOutline: {
    backgroundColor: 'transparent',
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 2,
    borderWidth: 1.5,
    borderColor: '#D3D1C7',
  },
  btnPressed: { opacity: 0.75 },
  btnSmallText: {
    color: 'white',
    fontSize: 11,
    letterSpacing: 0.5,
    fontFamily: MONO,
  },
  btnSmallOutlineText: {
    color: '#888780',
    fontSize: 11,
    letterSpacing: 0.5,
    fontFamily: MONO,
  },

  button: {
    backgroundColor: PINK,
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: 2,
    borderWidth: 1.5,
    borderColor: PINK,
    marginTop: 4,
  },
  buttonPressed: { opacity: 0.75 },
  buttonText: {
    color: 'white',
    fontSize: 14,
    letterSpacing: 1,
    fontFamily: MONO,
  },
  hint: {
    fontSize: 11,
    color: '#D3D1C7',
    letterSpacing: 1,
    fontFamily: MONO,
    marginTop: 4,
  },
});
