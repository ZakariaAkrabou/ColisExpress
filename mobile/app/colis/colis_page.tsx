//colis_page.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Linking,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
  Modal,
} from 'react-native';
import { useColis } from '../../hooks/useColis';
import { getColisImage } from '../../services/colisServece';
import {
  COLIS_STATUSES,
  type Colis,
  type ColisStatus,
  type UpdateColisInput,
} from '../../types/colis.types';
import {
  Package,
  Plus,
  Search,
  MapPin,
  Phone,
  Clock,
  Truck,
  CheckCircle2,
  Check,
  ChevronDown,
  ChevronUp,
  X,
  MessageCircle,
  Trash2,
  Pencil,
  Layers,
} from 'lucide-react-native';

import CreateColis from './create-colis';
import ViewColis from './view_colis';
import UpdateColis from './update_colis';
import MessageForm from './message_form';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FranceFlagBadge, MoroccoFlagBadge } from '../../components/common/Icons';

export type { Colis };

export interface ColisPageProps {
  direction: 'FR_TO_MA' | 'MA_TO_FR';
  onNavigateToDocs?: (city?: string) => void;
}

const DEFAULT_PARCEL_IMAGE = 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=500';

const STATUS_META: Record<
  string,
  { bg: string; text: string; icon: 'clock' | 'truck' | 'check' }
> = {
  Ramassé: { bg: '#fef3c7', text: '#b45309', icon: 'clock' },
  'En entrepôt': { bg: '#e0e7ff', text: '#4338ca', icon: 'clock' },
  'En transit': { bg: '#dbeafe', text: '#1d4ed8', icon: 'truck' },
  'En bateau': { bg: '#cffafe', text: '#0e7490', icon: 'truck' },
  'En douane': { bg: '#ffedd5', text: '#c2410c', icon: 'clock' },
  'Grand entrepôt': { bg: '#ede9fe', text: '#6d28d9', icon: 'clock' },
  Livré: { bg: '#dcfce7', text: '#15803d', icon: 'check' },
  Annulé: { bg: '#fee2e2', text: '#b91c1c', icon: 'clock' },
  'En retour': { bg: '#fef9c3', text: '#a16207', icon: 'truck' },
  // Legacy fallback
  pending: { bg: '#fef3c7', text: '#b45309', icon: 'clock' },
  in_transit: { bg: '#dbeafe', text: '#1d4ed8', icon: 'truck' },
  delivered: { bg: '#dcfce7', text: '#15803d', icon: 'check' },
};

const getStatusMeta = (status: string) =>
  STATUS_META[status] ?? { bg: '#f1f5f9', text: '#334155', icon: 'clock' as const };

export default function ColisPage({
  direction,
  onNavigateToDocs,
}: ColisPageProps) {
  const {
    colis: colisList,
    loading,
    error,
    fetchColis,
    addColis,
    modifyColis,
    modifyColisStatusBulk,
    removeColis,
  } = useColis(direction);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ColisStatus>('all');
  const [cityFilter, setCityFilter] = useState('all');

  // Modal States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [viewColis, setViewColis] = useState<Colis | null>(null);
  const [editColis, setEditColis] = useState<Colis | null>(null);

  const [statusMenuVisible, setStatusMenuVisible] = useState(false);
  const [cityMenuVisible, setCityMenuVisible] = useState(false);

  // Bulk Status Update Modal States
  const [bulkStatusModalVisible, setBulkStatusModalVisible] = useState(false);
  const [selectedBulkStatus, setSelectedBulkStatus] = useState<ColisStatus>('En transit');
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const handleDeleteColis = (item: Colis) => {
    const confirmDelete = async () => {
      try {
        await removeColis(item.id);
        if (viewColis && viewColis.id === item.id) {
          setViewColis(null);
        }
      } catch (err: any) {
        Alert.alert(
          'Erreur',
          err?.response?.data?.message || err?.message || 'Impossible de supprimer le colis.'
        );
      }
    };

    const message = `Voulez-vous vraiment supprimer le colis ${item.ncommand || item.id} ?`;

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) {
        confirmDelete();
      }
      return;
    }

    Alert.alert('Supprimer le colis', message, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: confirmDelete,
      },
    ]);
  };
  const handleUpdate = async (colisId: string, data: UpdateColisInput) => {
    try {
      const updated = await modifyColis(colisId, data);
      if (viewColis && viewColis.id === colisId) {
        setViewColis(updated);
      }
    } catch (err: any) {
      Alert.alert('Erreur', err?.message || 'Impossible de modifier le colis.');
    }
  };

  const handleStatusQuickChange = async (colisId: string, newStatus: Colis['status']) => {
    await handleUpdate(colisId, { status: newStatus });
  };

  const handleBulkStatusApply = async () => {
    const targetIds = filteredColis.map((c) => c.id).filter(Boolean);
    if (targetIds.length === 0) return;

    try {
      setBulkUpdating(true);
      const result = await modifyColisStatusBulk(targetIds, selectedBulkStatus);
      if (viewColis && targetIds.includes(viewColis.id)) {
        const updatedView = result.colis.find((c) => c.id === viewColis.id);
        if (updatedView) setViewColis(updatedView);
      }
      setBulkStatusModalVisible(false);
      Alert.alert(
        'Statut mis à jour',
        `${result.matchedCount} colis ont maintenant le statut "${selectedBulkStatus}".`
      );
    } catch (err: any) {
      Alert.alert(
        'Erreur',
        err?.response?.data?.message || err?.message || 'Impossible de mettre à jour le statut.'
      );
    } finally {
      setBulkUpdating(false);
    }
  };

  const directionColis = colisList.filter((item) => item.direction === direction);

  const cities = ['all', ...Array.from(new Set(directionColis.flatMap((c) => [c.toCity, c.fromCity]).filter(Boolean)))];

  const filteredColis = directionColis.filter((item) => {
    const matchesSearch =
      item.id.toLowerCase().includes(search.toLowerCase()) ||
      (item.noColis || '').toLowerCase().includes(search.toLowerCase()) ||
      item.senderName.toLowerCase().includes(search.toLowerCase()) ||
      item.receiverName.toLowerCase().includes(search.toLowerCase()) ||
      item.fromCity.toLowerCase().includes(search.toLowerCase()) ||
      item.toCity.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === 'all' || item.status === statusFilter;

    const matchesCity =
      cityFilter === 'all' || item.toCity === cityFilter || item.fromCity === cityFilter;

    return matchesSearch && matchesStatus && matchesCity;
  });

  const getStatusStyle = (status: Colis['status']) => ({
    backgroundColor: getStatusMeta(status).bg,
  });

  const getStatusTextStyle = (status: Colis['status']) => ({
    color: getStatusMeta(status).text,
  });

  const getStatusLabel = (status: Colis['status']) => status;

  const renderStatusIcon = (status: Colis['status'], size = 11) => {
    const meta = getStatusMeta(status);
    if (meta.icon === 'check') {
      return <CheckCircle2 size={size} color={meta.text} strokeWidth={2.4} style={{ marginRight: 3 }} />;
    }
    if (meta.icon === 'truck') {
      return <Truck size={size} color={meta.text} strokeWidth={2.4} style={{ marginRight: 3 }} />;
    }
    return <Clock size={size} color={meta.text} strokeWidth={2.4} style={{ marginRight: 3 }} />;
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <View style={styles.titleRow}>
            <Package size={22} color="#1d4ed8" strokeWidth={2.4} style={{ marginRight: 6 }} />
            <Text style={styles.title}>Gestion des Colis</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {direction === 'FR_TO_MA' ? (
                <>
                  <FranceFlagBadge size={14} />
                  <Text style={[styles.subtitle, { marginHorizontal: 4 }]}>France ➔</Text>
                  <MoroccoFlagBadge size={14} />
                  <Text style={[styles.subtitle, { marginLeft: 4 }]}>Maroc</Text>
                </>
              ) : (
                <>
                  <MoroccoFlagBadge size={14} />
                  <Text style={[styles.subtitle, { marginHorizontal: 4 }]}>Maroc ➔</Text>
                  <FranceFlagBadge size={14} />
                  <Text style={[styles.subtitle, { marginLeft: 4 }]}>France</Text>
                </>
              )}
            </View>
            <Text style={styles.subtitle}> • {filteredColis.length} colis</Text>
          </View>
        </View>

   
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Search size={18} color="#94a3b8" />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher par ID, nom, ville..."
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')} style={styles.clearSearchBtn}>
            <X size={14} color="#64748b" strokeWidth={2.4} />
          </TouchableOpacity>
        ) : null}
      </View>


     <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8,padding:8 }}>
          <TouchableOpacity
            style={[
              styles.bulkStatusButton,
              filteredColis.length === 0 && { opacity: 0.5 },
            ]}
            disabled={filteredColis.length === 0}
            onPress={() => setBulkStatusModalVisible(true)}
            activeOpacity={0.85}
          >
            <Layers size={15} color="#1d4ed8" strokeWidth={2.3} style={{ marginRight: 4 }} />
            <Text style={styles.bulkStatusButtonText}>Statut</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.messageBulkButton,
              directionColis.length === 0 && { opacity: 0.5 },
            ]}
            disabled={directionColis.length === 0}
            onPress={() => setShowMessageModal(true)}
            activeOpacity={0.85}
          >
            <MessageCircle size={15} color="#15803d" strokeWidth={2.3} style={{ marginRight: 4 }} />
            <Text style={styles.messageBulkButtonText}>Message</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setShowCreateModal(true)}
            activeOpacity={0.85}
          >
            <Plus size={16} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 4 }} />
            <Text style={styles.addButtonText}>Nouveau</Text>
          </TouchableOpacity>
        </View>


      {/* Filter Row: Status & City Dropdowns */}
      <View style={styles.filterRow}>
        {/* Status Dropdown */}
        <View style={styles.dropdownWrapper}>
          <Text style={styles.dropdownLabel}>Statut</Text>
          <TouchableOpacity
            style={[styles.dropdownToggle, statusMenuVisible && styles.dropdownToggleActive]}
            onPress={() => {
              setStatusMenuVisible(!statusMenuVisible);
              setCityMenuVisible(false);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.dropdownToggleText} numberOfLines={1}>
              {statusFilter === 'all'
                ? `Tous (${directionColis.length})`
                : `${statusFilter} (${directionColis.filter((c) => c.status === statusFilter).length})`}
            </Text>
            {statusMenuVisible ? (
              <ChevronUp size={14} color="#64748b" strokeWidth={2.2} />
            ) : (
              <ChevronDown size={14} color="#64748b" strokeWidth={2.2} />
            )}
          </TouchableOpacity>
          {statusMenuVisible && (
            <View style={styles.dropdownMenu}>
              <ScrollView style={{ maxHeight: 240 }} nestedScrollEnabled>
                {(['all', ...COLIS_STATUSES] as const).map((filter) => {
                  const isActive = statusFilter === filter;
                  const count =
                    filter === 'all'
                      ? directionColis.length
                      : directionColis.filter((c) => c.status === filter).length;
                  const label = filter === 'all' ? 'Tous' : filter;
                  return (
                    <TouchableOpacity
                      key={filter}
                      style={[styles.dropdownItem, isActive && styles.dropdownItemActive]}
                      onPress={() => {
                        setStatusFilter(filter);
                        setStatusMenuVisible(false);
                      }}
                    >
                      <Text style={[styles.dropdownItemText, isActive && styles.dropdownItemTextActive]}>
                        {label} ({count})
                      </Text>
                      {isActive && <Check size={14} color="#2563eb" strokeWidth={2.5} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>

        {/* City Dropdown */}
        <View style={styles.dropdownWrapper}>
          <Text style={styles.dropdownLabel}>Ville</Text>
          <TouchableOpacity
            style={[styles.dropdownToggle, cityMenuVisible && styles.dropdownToggleActive]}
            onPress={() => {
              setCityMenuVisible(!cityMenuVisible);
              setStatusMenuVisible(false);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.dropdownToggleText} numberOfLines={1}>
              {cityFilter === 'all' ? 'Toutes les villes' : cityFilter}
            </Text>
            {cityMenuVisible ? (
              <ChevronUp size={14} color="#64748b" strokeWidth={2.2} />
            ) : (
              <ChevronDown size={14} color="#64748b" strokeWidth={2.2} />
            )}
          </TouchableOpacity>
          {cityMenuVisible && (
            <View style={styles.dropdownMenu}>
              {cities.map((city) => {
                const isActive = cityFilter === city;
                return (
                  <TouchableOpacity
                    key={city}
                    style={[styles.dropdownItem, isActive && styles.dropdownItemActive]}
                    onPress={() => {
                      setCityFilter(city);
                      setCityMenuVisible(false);
                    }}
                  >
                    <Text style={[styles.dropdownItemText, isActive && styles.dropdownItemTextActive]}>
                      {city === 'all' ? 'Toutes les villes' : city}
                    </Text>
                    {isActive && <Check size={14} color="#2563eb" strokeWidth={2.5} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </View>

      {/* Loading / Error banner */}
      {loading && (
        <ActivityIndicator size="small" color="#2563eb" style={{ marginBottom: 8 }} />
      )}
      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* 2-by-2 Grid Layout of Colis Cards */}
      <ScrollView
        contentContainerStyle={styles.listScrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => {
              fetchColis().catch(() => { });
            }}
            colors={['#2563eb']}
            tintColor="#2563eb"
          />
        }
      >
        {filteredColis.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Package size={42} color="#cbd5e1" strokeWidth={1.5} />
            <Text style={styles.emptyText}>Aucun colis trouvé</Text>
            <Text style={styles.emptySubtext}>Essayez de modifier votre recherche ou vos filtres</Text>
          </View>
        ) : (
          <View style={styles.gridTwoByTwoContainer}>
            {filteredColis.map((item) => {
              const isPaid = item.isPaid !== false;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={styles.gridCard}
                  onPress={() => setViewColis(item)}
                  activeOpacity={0.85}
                >
                  {/* Parcel Image Header */}
                  <View style={styles.cardImageWrapper}>
                    <Image
                      source={{ uri: getColisImage(item.image) }}
                      style={styles.cardImage}
                      resizeMode="cover"
                      onError={(e) => console.log('IMAGE ERROR:', e.nativeEvent)}
                    />
                    {/* WhatsApp button - top right of image */}
                    <TouchableOpacity
                      style={styles.whatsappButton}
                      onPress={() => {
                        const phone = item.receiverPhone.replace(/[^\d+]/g, '');
                        const msg = encodeURIComponent(`Bonjour ${item.receiverName}, votre colis N° ${item.noColis || item.ncommand} est en route!`);
                        Linking.openURL(`https://wa.me/${phone}?text=${msg}`);
                      }}
                      activeOpacity={0.7}
                    >
                      <MessageCircle size={15} color="#FFFFFF" strokeWidth={2.4} />
                    </TouchableOpacity>
                    <View style={styles.cardImageOverlay}>
                      <Text style={styles.trackingIdTag}>{item.noColis || item.ncommand}</Text>
                      <View style={[styles.statusBadge, getStatusStyle(item.status), { flexDirection: 'row', alignItems: 'center' }]}>
                        {renderStatusIcon(item.status, 10)}
                        <Text style={[styles.statusText, getStatusTextStyle(item.status)]}>
                          {getStatusLabel(item.status)}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Card Body */}
                  <View style={styles.cardContent}>
                    {/* Payment tag */}
                    <View style={styles.paymentTagRow}>
                      <View style={[styles.paidChip, isPaid ? styles.paidChipSuccess : styles.paidChipDanger, { flexDirection: 'row', alignItems: 'center' }]}>
                        <View
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: 3,
                            backgroundColor: isPaid ? '#15803d' : '#b91c1c',
                            marginRight: 4,
                          }}
                        />
                        <Text style={[styles.paidChipText, isPaid ? styles.paidTextSuccess : styles.paidTextDanger]}>
                          {isPaid ? 'Payé' : 'Non Payé'}
                        </Text>
                      </View>
                    </View>

                    {/* Sender & Receiver Info */}
                    <View style={styles.senderReceiverRow}>
                      {/* Sender */}
                      <View style={styles.personColumn}>
                        <Text style={styles.personColumnLabel}>Expéditeur</Text>
                        <Text style={styles.personName} numberOfLines={1}>{item.senderName}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 1 }}>
                          <MapPin size={9} color="#64748b" strokeWidth={2} style={{ marginRight: 3 }} />
                          <Text style={styles.personDetail} numberOfLines={1}>{item.fromCity}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 1 }}>
                          <Phone size={9} color="#64748b" strokeWidth={2} style={{ marginRight: 3 }} />
                          <Text style={styles.personDetail} numberOfLines={1}>{item.senderPhone}</Text>
                        </View>
                      </View>
                      {/* Divider */}
                      <View style={styles.personDivider} />
                      {/* Receiver */}
                      <View style={styles.personColumn}>
                        <Text style={styles.personColumnLabel}>Destinataire</Text>
                        <Text style={styles.personName} numberOfLines={1}>{item.receiverName}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 1 }}>
                          <MapPin size={9} color="#64748b" strokeWidth={2} style={{ marginRight: 3 }} />
                          <Text style={styles.personDetail} numberOfLines={1}>{item.toCity}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 1 }}>
                          <Phone size={9} color="#64748b" strokeWidth={2} style={{ marginRight: 3 }} />
                          <Text style={styles.personDetail} numberOfLines={1}>{item.receiverPhone}</Text>
                        </View>
                      </View>
                    </View>

                    {/* Specs footer */}
                    <View style={styles.cardFooterGrid}>
                      <View style={styles.miniMetric}>
                        <Text style={styles.miniMetricLabel}>Qté</Text>
                        <Text style={styles.miniMetricVal}>{item.quantity ?? 1}</Text>
                      </View>
                      <View style={styles.miniMetricDivider} />
                      <View style={styles.miniMetric}>
                        <Text style={styles.miniMetricLabel}>Poids</Text>
                        <Text style={styles.miniMetricVal}>{item.weight} kg</Text>
                      </View>
                      <View style={styles.miniMetricDivider} />
                      <View style={styles.miniMetric}>
                        <Text style={styles.miniMetricLabel}>Prix</Text>
                        <Text style={styles.miniMetricValHighlight}>{item.price} MAD</Text>
                      </View>
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.cardActionRow}>
                      <TouchableOpacity
                        style={styles.deleteActionBtn}
                        onPress={(e) => {
                          e?.stopPropagation?.();
                          handleDeleteColis(item);
                        }}
                      >
                        <Trash2 size={12} color="#dc2626" strokeWidth={2.4} style={{ marginRight: 4 }} />
                        <Text style={styles.deleteActionText}>Supprimer</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.editActionBtn}
                        onPress={(e) => {
                          e?.stopPropagation?.();
                          setEditColis(item);
                        }}
                      >
                        <Pencil size={12} color="#d97706" strokeWidth={2.4} style={{ marginRight: 4 }} />
                        <Text style={styles.editActionText}>Modifier</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* --- MODALS --- */}
      <CreateColis
        visible={showCreateModal}
        direction={direction}
        onClose={() => setShowCreateModal(false)}
        onSubmit={async (newColis) => {
          try {
            await addColis({
              senderName: newColis.senderName,
              senderPhone: newColis.senderPhone,
              receiverName: newColis.receiverName,
              receiverPhone: newColis.receiverPhone,
              fromCity: newColis.fromCity,
              toCity: newColis.toCity,
              weight: newColis.weight,
              price: newColis.price,
              quantity: newColis.quantity,
              isPaid: newColis.isPaid,
              isADomicile: newColis.isADomicile,
              status: newColis.status,
              date: newColis.date,
              description: newColis.description,
              image: newColis.image,
              direction,
            });
            setShowCreateModal(false);
            return true;
          } catch (err: any) {
            Alert.alert('Erreur', err?.response?.data?.message || err?.message || 'Impossible de créer le colis.');
            return false;
          }
        }}
      />

      <ViewColis
        visible={!!viewColis}
        colis={viewColis}
        onClose={() => setViewColis(null)}
        onEdit={(colisToEdit) => {
          setViewColis(null);
          setEditColis(colisToEdit);
        }}
        onStatusChange={handleStatusQuickChange}
        onDelete={handleDeleteColis}
        onOpenDocs={onNavigateToDocs}
        onMessage={() => setShowMessageModal(true)}
      />

      <UpdateColis
        visible={!!editColis}
        colis={editColis}
        direction={direction}
        onClose={() => setEditColis(null)}
        onSubmit={async (updatedColis) => {
          try {
            const updated = await modifyColis(updatedColis.id, {
              senderName: updatedColis.senderName,
              senderPhone: updatedColis.senderPhone,
              receiverName: updatedColis.receiverName,
              receiverPhone: updatedColis.receiverPhone,
              fromCity: updatedColis.fromCity,
              toCity: updatedColis.toCity,
              weight: updatedColis.weight,
              price: updatedColis.price,
              quantity: updatedColis.quantity,
              isPaid: updatedColis.isPaid,
              isADomicile: updatedColis.isADomicile,
              status: updatedColis.status,
              description: updatedColis.description,
              image: updatedColis.image,
            });
            if (viewColis && viewColis.id === updatedColis.id) {
              setViewColis(updated);
            }
            setEditColis(null);
            return true;
          } catch (err: any) {
            Alert.alert('Erreur', err?.response?.data?.message || err?.message || 'Impossible de modifier le colis.');
            return false;
          }
        }}
      />

      <MessageForm
        visible={showMessageModal}
        direction={direction}
        onClose={() => setShowMessageModal(false)}
      />

      {/* Bulk Status Update Modal */}
      <Modal
        visible={bulkStatusModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!bulkUpdating) setBulkStatusModalVisible(false);
        }}
      >
        <View style={styles.bulkModalBackdrop}>
          <View style={styles.bulkModalCard}>
            <View style={styles.bulkModalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.bulkModalTitle}>Changer le statut (Tous)</Text>
                <Text style={styles.bulkModalSubtitle}>
                  Appliquer à {filteredColis.length} colis affiché{filteredColis.length > 1 ? 's' : ''}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => !bulkUpdating && setBulkStatusModalVisible(false)}
                style={styles.bulkModalCloseBtn}
              >
                <X size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
              <View style={styles.bulkStatusGrid}>
                {COLIS_STATUSES.map((st) => {
                  const isSelected = selectedBulkStatus === st;
                  const meta = getStatusMeta(st);
                  return (
                    <TouchableOpacity
                      key={st}
                      style={[
                        styles.bulkStatusOption,
                        isSelected && { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
                      ]}
                      onPress={() => setSelectedBulkStatus(st)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.bulkStatusDot, { backgroundColor: meta.text }]} />
                      <Text
                        style={[
                          styles.bulkStatusOptionText,
                          isSelected && { color: '#1d4ed8', fontWeight: '700' },
                        ]}
                      >
                        {st}
                      </Text>
                      {isSelected && <Check size={15} color="#2563eb" strokeWidth={2.5} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.bulkModalActions}>
              <TouchableOpacity
                style={styles.bulkCancelBtn}
                disabled={bulkUpdating}
                onPress={() => setBulkStatusModalVisible(false)}
              >
                <Text style={styles.bulkCancelBtnText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.bulkApplyBtn, bulkUpdating && { opacity: 0.7 }]}
                disabled={bulkUpdating}
                onPress={handleBulkStatusApply}
              >
                {bulkUpdating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.bulkApplyBtnText}>
                    Appliquer ({filteredColis.length})
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  errorBanner: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '600',
  },
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16,
    paddingTop: 12,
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
    backgroundColor: '#2563eb',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  docsNavButton: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  docsNavButtonText: {
    color: '#1d4ed8',
    fontWeight: '700',
    fontSize: 13,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    color: '#0f172a',
    paddingVertical: 10,
    paddingHorizontal: 8,
    fontSize: 14,
  },
  clearSearchBtn: {
    padding: 4,
  },
  clearSearch: {
    color: '#94a3b8',
    fontSize: 14,
  },
  filterRow: {
    flexDirection: 'row',
    marginBottom: 12,
    gap: 8,
  },
  dropdownWrapper: {
    flex: 1,
    zIndex: 10,
  },
  dropdownLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  dropdownToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  dropdownToggleActive: {
    borderColor: '#2563eb',
    backgroundColor: '#eff6ff',
  },
  dropdownToggleText: {
    color: '#0f172a',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  dropdownChevron: {
    color: '#64748b',
    fontSize: 9,
    marginLeft: 4,
  },
  dropdownMenu: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 10,
    zIndex: 100,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownItemActive: {
    backgroundColor: '#eff6ff',
  },
  dropdownItemText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '500',
  },
  dropdownItemTextActive: {
    color: '#1e40af',
    fontWeight: '700',
  },
  dropdownCheck: {
    color: '#2563eb',
    fontSize: 12,
    fontWeight: '800',
  },
  listScrollContent: {
    paddingBottom: 30,
  },
  // 2-by-2 Grid Layout Styles
  gridTwoByTwoContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  whatsappButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#25D366',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 4,
  },
  whatsappIcon: {
    fontSize: 14,
  },
  cardImageWrapper: {
    height: 95,
    width: '100%',
    position: 'relative',
    backgroundColor: '#f1f5f9',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cardImageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  trackingIdTag: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  statusBadge: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  statusPending: {
    backgroundColor: '#fef3c7',
  },
  statusTransit: {
    backgroundColor: '#dbeafe',
  },
  statusDelivered: {
    backgroundColor: '#dcfce7',
  },
  statusText: {
    fontSize: 9,
    fontWeight: '700',
  },
  statusTextPending: {
    color: '#b45309',
  },
  statusTextTransit: {
    color: '#1d4ed8',
  },
  statusTextDelivered: {
    color: '#15803d',
  },
  cardContent: {
    padding: 10,
  },
  paymentTagRow: {
    marginBottom: 6,
  },
  paidChip: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 6,
  },
  paidChipSuccess: {
    backgroundColor: '#dcfce7',
  },
  paidChipDanger: {
    backgroundColor: '#fee2e2',
  },
  paidChipText: {
    fontSize: 9,
    fontWeight: '800',
  },
  paidTextSuccess: {
    color: '#15803d',
  },
  paidTextDanger: {
    color: '#b91c1c',
  },
  senderReceiverRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  personColumn: {
    flex: 1,
  },
  personColumnLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: '#2563eb',
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  personName: {
    fontSize: 9,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 1,
  },
  personDetail: {
    fontSize: 8,
    color: '#64748b',
    fontWeight: '500',
  },
  personDivider: {
    width: 1,
    backgroundColor: '#e2e8f0',
    marginHorizontal: 6,
  },
  cardFooterGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 6,
    borderRadius: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  miniMetricDivider: {
    width: 1,
    height: '80%',
    backgroundColor: '#e2e8f0',
  },
  miniMetric: {
    alignItems: 'center',
    flex: 1,
  },
  miniMetricLabel: {
    fontSize: 8,
    color: '#64748b',
    fontWeight: '600',
  },
  miniMetricVal: {
    fontSize: 9,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 1,
  },
  miniMetricValHighlight: {
    fontSize: 9,
    fontWeight: '800',
    color: '#1d4ed8',
    marginTop: 1,
  },
  cardActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
    gap: 6,
  },
  viewActionBtn: {
    flex: 1,
    backgroundColor: '#eff6ff',
    paddingVertical: 6,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  viewActionText: {
    fontSize: 10,
    color: '#1d4ed8',
    fontWeight: '700',
  },
  editActionBtn: {
    flex: 1,
    backgroundColor: '#fef3c7',
    paddingVertical: 6,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  editActionText: {
    fontSize: 10,
    color: '#d97706',
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 8,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  emptySubtext: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '500',
  },
  deleteActionBtn: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#FEE2E2',
  paddingVertical : 5,
 paddingHorizontal: 2,
  borderRadius: 8,
},

deleteActionText: {
  color: '#DC2626',
  fontSize: 10,
  fontWeight: '600',
  marginLeft: 6,
},
  bulkStatusButton: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bulkStatusButtonText: {
    color: '#1d4ed8',
    fontWeight: '700',
    fontSize: 13,
  },
  messageBulkButton: {
    backgroundColor: '#dcfce7',
    borderWidth: 1,
    borderColor: '#86efac',
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  messageBulkButtonText: {
    color: '#15803d',
    fontWeight: '700',
    fontSize: 13,
  },
  bulkModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  bulkModalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 10,
  },
  bulkModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  bulkModalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  bulkModalSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  bulkModalCloseBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  bulkStatusGrid: {
    gap: 8,
    marginBottom: 14,
  },
  bulkStatusOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  bulkStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 10,
  },
  bulkStatusOptionText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  bulkModalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  bulkCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  bulkCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  bulkApplyBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#2563eb',
    alignItems: 'center',
  },
  bulkApplyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
