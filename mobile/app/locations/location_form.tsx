import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { MapPin, X } from 'lucide-react-native';
import { MoroccoFlagBadge, FranceFlagBadge } from '../../components/common/Icons';
import type { LocationCountry } from './locations_page';

/* Same palette as the rest of the app */
export const LOCATION_COLORS = {
  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  primarySoft: '#EFF6FF',
  primaryBorder: '#BFDBFE',
  bg: '#F8FAFC',
  card: '#FFFFFF',
  border: '#E2E8F0',
  divider: '#F1F5F9',
  text: '#0F172A',
  textMuted: '#64748B',
  textSoft: '#94A3B8',
  danger: '#DC2626',
};
const C = LOCATION_COLORS;

interface LocationFormProps {
  title: string;
  subtitle: string;
  submitLabel: string;
  initialCity?: string;
  initialCountry?: LocationCountry;
  loading: boolean;
  onClose: () => void;
  onSubmit: (city: string, country: LocationCountry) => void;
}

/** Shared add / edit city form (bottom sheet). */
export default function LocationForm({
  title,
  subtitle,
  submitLabel,
  initialCity = '',
  initialCountry = 'morocco',
  loading,
  onClose,
  onSubmit,
}: LocationFormProps) {
  const [city, setCity] = useState(initialCity);
  const [country, setCountry] = useState<LocationCountry>(initialCountry);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCity(initialCity);
    setCountry(initialCountry);
  }, [initialCity, initialCountry]);

  const handleSubmit = () => {
    if (!city.trim()) {
      setError('Veuillez saisir un nom de ville.');
      return;
    }
    setError(null);
    onSubmit(city.trim(), country);
  };

  const CountryOption = ({ value, label }: { value: LocationCountry; label: string }) => {
    const active = country === value;
    return (
      <TouchableOpacity
        style={[styles.countryOption, active && styles.countryOptionActive]}
        onPress={() => setCountry(value)}
        activeOpacity={0.8}
      >
        {value === 'morocco' ? <MoroccoFlagBadge size={20} /> : <FranceFlagBadge size={20} />}
        <Text style={[styles.countryText, active && styles.countryTextActive]}>{label}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <MapPin size={20} color={C.primary} strokeWidth={2.4} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton} accessibilityLabel="Fermer">
              <X size={18} color={C.textMuted} strokeWidth={2.4} />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Nom de la ville</Text>
          <TextInput
            value={city}
            onChangeText={(t) => {
              setCity(t);
              if (error) setError(null);
            }}
            placeholder="Ex : Rabat"
            placeholderTextColor={C.textSoft}
            style={[styles.input, error && styles.inputError]}
            autoFocus={!initialCity}
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Text style={styles.label}>Pays</Text>
          <View style={styles.countryRow}>
            <CountryOption value="morocco" label="Maroc" />
            <CountryOption value="france" label="France" />
          </View>

          <View style={styles.actions}>
            <TouchableOpacity style={[styles.button, styles.buttonSecondary]} onPress={onClose}>
              <Text style={styles.buttonSecondaryText}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.buttonPrimary, loading && { opacity: 0.8 }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonPrimaryText}>{submitLabel}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 34 : 22,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.border,
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 14,
    marginBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: C.divider,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: C.text,
  },
  subtitle: {
    fontSize: 12.5,
    color: C.textMuted,
    marginTop: 1,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.divider,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    color: C.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 14,
    marginBottom: 8,
  },
  input: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: C.text,
    fontSize: 15,
  },
  inputError: {
    borderColor: C.danger,
  },
  errorText: {
    color: C.danger,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
  },
  countryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  countryOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.card,
  },
  countryOptionActive: {
    borderColor: C.primary,
    backgroundColor: C.primarySoft,
  },
  countryText: {
    color: C.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  countryTextActive: {
    color: C.primaryDark,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  button: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSecondary: {
    backgroundColor: C.divider,
  },
  buttonSecondaryText: {
    color: C.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  buttonPrimary: {
    backgroundColor: C.primary,
  },
  buttonPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
