import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { MapPin, Plus, Search, Trash2, Pencil, X, RefreshCw } from 'lucide-react-native';
import { MoroccoFlagBadge, FranceFlagBadge } from '../../components/common/Icons';

import AddLocationPage from './add_location';
import EditLocationPage from './edit_location';
import { getLocations, deleteLocation } from '../../features/location/location.api';

export type LocationCountry = 'morocco' | 'france';

export interface LocationItem {
  id: string;
  city: string;
  country: LocationCountry;
}

export default function LocationsPage() {
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [countryTab, setCountryTab] = useState<LocationCountry>('morocco');
  const [search, setSearch] = useState('');
  const [showAddPage, setShowAddPage] = useState(false);
  const [editingLocation, setEditingLocation] = useState<LocationItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchLocations = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const [marocData, franceData] = await Promise.all([
        getLocations('Maroc'),
        getLocations('France'),
      ]);

      const mapped: LocationItem[] = [
        ...marocData.map((loc) => ({
          id: loc._id,
          city: loc.name,
          country: 'morocco' as LocationCountry,
        })),
        ...franceData.map((loc) => ({
          id: loc._id,
          city: loc.name,
          country: 'france' as LocationCountry,
        })),
      ];

      setLocations(mapped);
    } catch (err: any) {
      console.warn('Failed to fetch locations from API:', err?.response?.data || err?.message || err);
      setLoadError(err?.response?.data?.message || 'Impossible de charger les villes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchLocations();
    setRefreshing(false);
  };

  const filteredLocations = useMemo(() => {
    return locations.filter((location) => {
      const matchesCountry = location.country === countryTab;
      const query = search.trim().toLowerCase();
      const matchesSearch =
        query.length === 0 || location.city.toLowerCase().includes(query);

      return matchesCountry && matchesSearch;
    });
  }, [locations, countryTab, search]);

  const handleAddLocation = (newLocation: LocationItem) => {
    setLocations((prev) => [newLocation, ...prev]);
  };

  const handleSaveEdit = (updatedLocation: LocationItem, originalId?: string) => {
    const targetId = originalId || updatedLocation.id;
    setLocations((prev) =>
      prev.map((location) => (location.id === targetId ? updatedLocation : location))
    );
  };

  const handleDeleteLocation = (id: string) => {
    const performDelete = async () => {
      try {
        await deleteLocation(id);
        setLocations((prev) => prev.filter((location) => location.id !== id));
      } catch (error: any) {
        const message =
          error?.response?.data?.message ||
          (error instanceof Error ? error.message : 'Erreur lors de la suppression de la ville.');
        Alert.alert('Erreur', message);
      }
    };

    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined' && typeof window.confirm === 'function'
          ? window.confirm('Voulez-vous vraiment supprimer cette ville ?')
          : true;
      if (confirmed) {
        performDelete();
      }
    } else {
      Alert.alert('Supprimer la localisation', 'Voulez-vous vraiment supprimer cette ville ?', [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: performDelete,
        },
      ]);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.titleIcon}>
            <MapPin size={20} color="#1D4ED8" strokeWidth={2.4} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Villes & Agences</Text>
            <Text style={styles.subtitle}>
              {locations.filter((item) => item.country === countryTab).length} villes en {countryTab === 'morocco' ? 'Maroc' : 'France'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowAddPage(true)}
          activeOpacity={0.85}
        >
          <Plus size={16} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 4 }} />
          <Text style={styles.addButtonText}>Ajouter</Text>
        </TouchableOpacity>
      </View>

      {/* Country Switcher */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabButton, countryTab === 'morocco' && styles.tabButtonActive]}
          onPress={() => setCountryTab('morocco')}
          activeOpacity={0.8}
        >
          <MoroccoFlagBadge size={20} />
          <Text style={[styles.tabText, countryTab === 'morocco' && styles.tabTextActive]}>
            Maroc ({locations.filter((l) => l.country === 'morocco').length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabButton, countryTab === 'france' && styles.tabButtonActive]}
          onPress={() => setCountryTab('france')}
          activeOpacity={0.8}
        >
          <FranceFlagBadge size={20} />
          <Text style={[styles.tabText, countryTab === 'france' && styles.tabTextActive]}>
            France ({locations.filter((l) => l.country === 'france').length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search Input */}
      <View style={styles.searchContainer}>
        <Search size={18} color="#94a3b8" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher une ville..."
          placeholderTextColor="#94a3b8"
          style={styles.searchInput}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <X size={16} color="#94a3b8" strokeWidth={2.2} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Locations List */}
      <ScrollView
        style={styles.list}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563eb']} />
        }
      >
        {loadError && locations.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>{loadError}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={fetchLocations} activeOpacity={0.8}>
              <RefreshCw size={14} color="#2563EB" style={{ marginRight: 6 }} />
              <Text style={styles.retryText}>Réessayer</Text>
            </TouchableOpacity>
          </View>
        ) : loading && !refreshing && locations.length === 0 ? (
          <View style={styles.emptyState}>
            <ActivityIndicator size="large" color="#2563eb" />
            <Text style={styles.emptyText}>Chargement des localisations...</Text>
          </View>
        ) : filteredLocations.length === 0 ? (
          <View style={styles.emptyState}>
            <MapPin size={40} color="#cbd5e1" strokeWidth={1.5} />
            <Text style={styles.emptyText}>Aucune localisation trouvée</Text>
          </View>
        ) : (
          filteredLocations.map((location) => (
            <View key={location.id} style={styles.locationCard}>
              <View style={styles.locationIconBadge}>
                <MapPin size={20} color="#2563eb" strokeWidth={2.2} />
              </View>

              <View style={styles.locationInfo}>
                <Text style={styles.cityName}>{location.city}</Text>
                <Text style={styles.regionName}>
                  {location.country === 'morocco' ? 'Maroc • Agence / Point relais' : 'France • Agence / Point relais'}
                </Text>
              </View>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.editButton}
                  onPress={() => setEditingLocation(location)}
                  activeOpacity={0.7}
                  accessibilityLabel="Modifier"
                >
                  <Pencil size={15} color="#2563EB" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => handleDeleteLocation(location.id)}
                  activeOpacity={0.7}
                  accessibilityLabel="Supprimer"
                >
                  <Trash2 size={15} color="#DC2626" />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {showAddPage && (
        <AddLocationPage
          defaultCountry={countryTab}
          onClose={() => setShowAddPage(false)}
          onSave={(newLocation) => {
            handleAddLocation(newLocation);
            setShowAddPage(false);
          }}
        />
      )}

      {editingLocation && (
        <EditLocationPage
          location={editingLocation}
          onClose={() => setEditingLocation(null)}
          onSave={(updated, originalId) => {
            handleSaveEdit(updated, originalId);
            setEditingLocation(null);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  titleIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
  },
  subtitle: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 2,
    fontWeight: '500',
  },
  addButton: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  addButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    color: '#64748b',
    fontWeight: '600',
    fontSize: 13,
  },
  tabTextActive: {
    color: '#1e40af',
    fontWeight: '700',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    color: '#0f172a',
    paddingVertical: 10,
    paddingHorizontal: 8,
    fontSize: 14,
  },
  clearSearch: {
    color: '#94a3b8',
    fontSize: 14,
    padding: 4,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 24,
  },
  locationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1.5,
  },
  locationIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  locationInfo: {
    flex: 1,
    marginRight: 8,
  },
  cityName: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '700',
  },
  regionName: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  editButton: {
    backgroundColor: '#EFF6FF',
    padding: 8,
    borderRadius: 8,
  },
  deleteButton: {
    backgroundColor: '#FEF2F2',
    padding: 8,
    borderRadius: 8,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
    gap: 10,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  retryText: {
    color: '#2563EB',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyText: {
    color: '#94a3b8',
    fontSize: 15,
    fontWeight: '600',
  },
});
