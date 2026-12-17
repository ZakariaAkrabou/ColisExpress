import React from 'react';
import { Image, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';

/** Brand, identical to the website (frontend Header / CasmohLogo). */
export const BRAND = {
  name: 'CASMOH',
  /** Exact logo colors */
  navy: '#001B5E',
  red: '#D90429',
  /** App blue (home hero, headers, status bar) */
  blue: '#0B3E96',
  blueDark: '#0A2E70',
  slogan: 'Colis & valises France ↔ Maroc',
};

const LOGO = require('../../assets/logo.png');

interface BrandNameProps {
  size?: number;
  style?: StyleProp<TextStyle>;
}

/** "CASMOH" in the exact logo colors (navy + red). Always place it on a light background. */
export const BrandName = ({ size = 20, style }: BrandNameProps) => (
  <Text
    style={[{ fontSize: size, fontWeight: '800', letterSpacing: -0.3 }, style]}
    accessibilityLabel={BRAND.name}
  >
    <Text style={{ color: BRAND.navy }}>CAS</Text>
    <Text style={{ color: BRAND.red }}>MOH</Text>
  </Text>
);

interface BrandLogoBadgeProps {
  /** Diameter in px */
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The logo in a round white badge (like an app icon). The navy wing would disappear
 * on blue, so on blue backgrounds the logo always sits on this badge — exact colors kept.
 */
export const BrandLogoBadge = ({ size = 40, style }: BrandLogoBadgeProps) => (
  <View
    style={[
      styles.badge,
      { width: size, height: size, borderRadius: size / 2, padding: Math.round(size * 0.1) },
      style,
    ]}
  >
    <Image source={LOGO} style={styles.badgeImage} resizeMode="contain" />
  </View>
);

interface BrandMarkProps {
  /** Logo badge diameter; the text scales with it */
  size?: number;
  /** Small line under the name */
  tagline?: string;
  /** 'row' = header (logo left of name), 'column' = centered (home) */
  layout?: 'row' | 'column';
  style?: StyleProp<ViewStyle>;
}

/** Logo badge + "CASMOH" in white — for the blue header and home hero. */
export const BrandMark = ({
  size = 40,
  tagline = 'France ↔ Maroc',
  layout = 'row',
  style,
}: BrandMarkProps) => {
  const column = layout === 'column';
  return (
    <View style={[column ? styles.markColumn : styles.markRow, style]}>
      <BrandLogoBadge size={size} />
      <View style={column ? styles.markTextColumn : styles.markTextRow}>
        <Text
          style={[styles.markName, { fontSize: Math.round(size * (column ? 0.36 : 0.45)) }]}
          accessibilityLabel={BRAND.name}
        >
          CAS<Text style={{ color: BRAND.red }}>MOH</Text>
        </Text>
        {tagline ? (
          <Text style={[styles.markTagline, { fontSize: Math.max(10.5, Math.round(size * 0.27)) }]}>
            {tagline}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
  badgeImage: {
    width: '100%',
    height: '100%',
  },
  markRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  markColumn: {
    alignItems: 'center',
  },
  markTextRow: {
    marginLeft: 10,
  },
  markTextColumn: {
    alignItems: 'center',
    marginTop: 10,
  },
  markName: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  markTagline: {
    color: '#BFDBFE',
    fontWeight: '600',
    marginTop: 1,
    letterSpacing: 0.2,
  },
});

export default BrandName;
