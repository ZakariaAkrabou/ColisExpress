import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';

import type { LocationCountry, LocationItem } from './locations_page';
import { updateLocation } from '../../features/location/location.api';

interface EditLocationPageProps {
  location: LocationItem;
  onClose: () => void;
  onSave: (location: LocationItem, originalId?: string) => void;
}

export default function EditLocationPage({ location, onClose, onSave }: EditLocationPageProps) {
  const [city, setCity] = useState(location.city);
  const [country, setCountry] = useState<LocationCountry>(location.country);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setCity(location.city);
    setCountry(location.country);
  }, [location]);

  const handleSubmit = async () => {
    if (!city.trim()) {
      Alert.alert('Ville manquante', 'Veuillez saisir un nom de ville.');
      return;
    }

    try {
      setLoading(true);
      const backendCountry = country === 'france' ? 'France' : 'Maroc';
      const response = await updateLocation(location.id, {
        name: city.trim(),
        country: backendCountry,
      });

      const updated: LocationItem = {
        id: response.data?._id || location.id,
        city: response.data?.name || city.trim(),
        country,
      };

      onSave(updated, location.id);
      onClose();
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        (error instanceof Error ? error.message : 'Erreur lors de la mise à jour de la localisation.');
      Alert.alert('Erreur', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.overlay}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Edit Location</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <X size={18} color="#64748b" strokeWidth={2.4} />
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>City name</Text>
        <TextInput
          value={city}
          onChangeText={setCity}
          placeholder="Ex: Rabat"
          placeholderTextColor="#94a3b8"
          style={styles.input}
        />

        <Text style={styles.label}>Country</Text>
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabButton, country === 'morocco' && styles.activeTabButton]}
            onPress={() => setCountry('morocco')}
          >
            <Text style={[styles.tabText, country === 'morocco' && styles.activeTabText]}>Morocco</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, country === 'france' && styles.activeTabButton]}
            onPress={() => setCountry('france')}
          >
            <Text style={[styles.tabText, country === 'france' && styles.activeTabText]}>France</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.saveButton} onPress={handleSubmit} disabled={loading}>
          {loading ? (
            <ActivityIndicator size="small" color="#111827" />
          ) : (
            <Text style={styles.saveButtonText}>Update location</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#111827',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1f2937',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
  },
  label: {
    color: '#cbd5e1',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 14,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: '#f8fafc',
    fontSize: 16,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 4,
    marginTop: 8,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  activeTabButton: {
    backgroundColor: '#2563eb',
  },
  tabText: {
    color: '#cbd5e1',
    fontWeight: '700',
  },
  activeTabText: {
    color: '#f8fafc',
  },
  saveButton: {
    marginTop: 22,
    backgroundColor: '#f59e0b',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '800',
  },
});
