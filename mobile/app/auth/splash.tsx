import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Image, Animated, Easing, StatusBar } from 'react-native';
import { BRAND, BrandName } from '../../components/common/Brand';

interface SplashScreenProps {
  onFinish?: () => void;
}

/** Opening screen: white, logo and name in their exact colors, brand progress bar. */
export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const liftAnim = useRef(new Animated.Value(12)).current;
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(liftAnim, {
        toValue: 0,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    Animated.timing(progress, {
      toValue: 1,
      duration: 2400,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: false, // animates width
    }).start();

    // Move on to the login screen
    const timer = setTimeout(() => onFinish?.(), 2600);
    return () => clearTimeout(timer);
  }, []);

  const barWidth = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <Animated.View
        style={[styles.center, { opacity: fadeAnim, transform: [{ translateY: liftAnim }] }]}
      >
        <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
        <BrandName size={38} style={styles.name} />
        <View style={styles.divider} />
        <Text style={styles.slogan}>{BRAND.slogan}</Text>
      </Animated.View>

      <Animated.View style={[styles.footer, { opacity: fadeAnim }]}>
        <View style={styles.track}>
          <Animated.View style={[styles.bar, { width: barWidth }]} />
        </View>
        <Text style={styles.tagline}>Vos colis, notre priorité</Text>
      </Animated.View>
    </View>
  );
};

export default SplashScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    paddingHorizontal: 32,
    marginTop: -40,
  },
  logo: {
    width: 190,
    height: 190,
  },
  name: {
    marginTop: 4,
    letterSpacing: 1.5,
  },
  divider: {
    width: 36,
    height: 3,
    borderRadius: 2,
    backgroundColor: BRAND.red,
    marginTop: 12,
    marginBottom: 12,
  },
  slogan: {
    color: '#64748B',
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 64,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  track: {
    width: 140,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: BRAND.navy,
  },
  tagline: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 12,
    letterSpacing: 0.3,
  },
});
