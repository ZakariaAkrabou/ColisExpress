import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ArrowRight, FileText } from 'lucide-react-native';
import { BRAND, BrandMark } from '../common/Brand';

export interface HeaderProps {
  direction?: 'MA_TO_FR' | 'FR_TO_MA';
  /** Opens the documents / print page; the button is hidden when not given */
  onDocsPress?: () => void;
}

/** App header: same blue as the home page, logo in its exact colors, active route, documents. */
export const Header: React.FC<HeaderProps> = ({ direction = 'MA_TO_FR', onDocsPress }) => {
  const [from, to] = direction === 'MA_TO_FR' ? ['Maroc', 'France'] : ['France', 'Maroc'];

  return (
    <View style={styles.header}>
      <BrandMark size={38} tagline="Colis & valises" />

      <View style={styles.right}>
        <View style={styles.routePill} accessibilityLabel={`Trajet ${from} vers ${to}`}>
          <Text style={styles.routeText}>{from}</Text>
          <ArrowRight size={13} color="#BFDBFE" strokeWidth={2.6} style={styles.routeArrow} />
          <Text style={styles.routeText}>{to}</Text>
        </View>

        {onDocsPress ? (
          <TouchableOpacity
            onPress={onDocsPress}
            activeOpacity={0.75}
            style={styles.docsButton}
            accessibilityLabel="Documents et impression"
            accessibilityRole="button"
            hitSlop={6}
          >
            <FileText size={18} color="#FFFFFF" strokeWidth={2.2} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

export default Header;

const styles = StyleSheet.create({
  header: {
    backgroundColor: BRAND.blue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  routePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  routeText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  routeArrow: {
    marginHorizontal: 5,
  },
  docsButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
});
