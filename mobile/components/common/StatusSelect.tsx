import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  StyleSheet,
} from 'react-native';
import {
  ChevronDown,
  Check,
  X,
  Clock,
  Truck,
  CheckCircle2,
} from 'lucide-react-native';
import { COLIS_STATUSES, type ColisStatus } from '../../types/colis.types';

export const STATUS_META: Record<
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

export const getStatusMeta = (status: string) =>
  STATUS_META[status] ?? { bg: '#f1f5f9', text: '#334155', icon: 'clock' as const };

export const renderStatusIconByKey = (
  status: string,
  size = 14,
  overrideColor?: string
) => {
  const meta = getStatusMeta(status);
  const color = overrideColor || meta.text;
  if (meta.icon === 'check') {
    return <CheckCircle2 size={size} color={color} strokeWidth={2.4} />;
  }
  if (meta.icon === 'truck') {
    return <Truck size={size} color={color} strokeWidth={2.4} />;
  }
  return <Clock size={size} color={color} strokeWidth={2.4} />;
};

interface StatusSelectProps {
  value: ColisStatus;
  onChange: (status: ColisStatus) => void;
  title?: string;
}

export const StatusSelect: React.FC<StatusSelectProps> = ({
  value,
  onChange,
  title = 'Sélectionner un statut',
}) => {
  const [open, setOpen] = useState(false);
  const currentMeta = getStatusMeta(value);

  return (
    <>
      <TouchableOpacity
        style={styles.selectBox}
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
      >
        <View style={styles.selectLeft}>
          <View style={[styles.statusBadgePreview, { backgroundColor: currentMeta.bg }]}>
            {renderStatusIconByKey(value, 13, currentMeta.text)}
          </View>
          <Text style={styles.selectText} numberOfLines={1}>
            {value}
          </Text>
        </View>
        <ChevronDown size={18} color="#64748b" strokeWidth={2.2} />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setOpen(false)}
        >
          <View
            style={styles.modalCard}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{title}</Text>
              <TouchableOpacity
                onPress={() => setOpen(false)}
                style={styles.closeBtn}
              >
                <X size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              <View style={styles.optionsList}>
                {COLIS_STATUSES.map((st) => {
                  const isSelected = value === st;
                  const meta = getStatusMeta(st);
                  return (
                    <TouchableOpacity
                      key={st}
                      style={[
                        styles.optionItem,
                        isSelected && styles.optionItemSelected,
                      ]}
                      onPress={() => {
                        onChange(st);
                        setOpen(false);
                      }}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.optionIconBox, { backgroundColor: meta.bg }]}>
                        {renderStatusIconByKey(st, 14, meta.text)}
                      </View>
                      <Text
                        style={[
                          styles.optionText,
                          isSelected && styles.optionTextSelected,
                        ]}
                      >
                        {st}
                      </Text>
                      {isSelected && (
                        <Check size={16} color="#2563eb" strokeWidth={2.6} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  selectLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  statusBadgePreview: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  optionsList: {
    gap: 8,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
    gap: 10,
  },
  optionItemSelected: {
    borderColor: '#2563eb',
    backgroundColor: '#eff6ff',
  },
  optionIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  optionTextSelected: {
    color: '#1d4ed8',
    fontWeight: '700',
  },
});
