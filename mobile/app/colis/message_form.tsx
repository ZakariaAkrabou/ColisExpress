import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  X,
  MessageCircle,
  Send,
  Users,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Check,
} from 'lucide-react-native';
import { api } from '../../services/api';

export interface WhatsAppRecipientPreview {
  normalizedPhone: string;
  displayPhone: string;
  receiverName: string;
  colisIds: string[];
  ncommands: string[];
  statusSummary: string;
  fromCity: string;
  toCity: string;
  previewMessage: string;
}

interface WhatsAppSendResultItem {
  phone: string;
  receiverName: string;
  ncommands: string[];
  previewMessage: string;
  status: 'sent' | 'failed';
  messageId?: string;
  error?: string;
}

interface InvalidColisItem {
  colisId: string;
  receiverName: string;
  receiverPhone: string;
  ncommand: string;
  direction?: 'FR_TO_MA' | 'MA_TO_FR';
  reason: string;
}

interface PreviewResponse {
  totalColis: number;
  uniqueRecipientsCount: number;
  invalidPhonesCount: number;
  invalidColis?: InvalidColisItem[];
  recipients: WhatsAppRecipientPreview[];
}

interface SendBulkResponse {
  total: number;
  sentCount: number;
  failedCount: number;
  results: WhatsAppSendResultItem[];
}

export interface MessageFormProps {
  visible: boolean;
  direction: 'FR_TO_MA' | 'MA_TO_FR';
  onClose: () => void;
}

export default function MessageForm({
  visible,
  direction,
  onClose,
}: MessageFormProps) {
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [selectedPhones, setSelectedPhones] = useState<string[]>([]);
  const [sendResult, setSendResult] = useState<SendBulkResponse | null>(null);

  const fetchPreview = useCallback(async () => {
    try {
      setLoadingPreview(true);
      setError(null);
      setSendResult(null);

      const response = await api.get<PreviewResponse>('/whatsapp/preview', {
        params: { direction },
      });

      setPreview(response.data);
      // Select all receivers for the current direction (trajet type) by default
      setSelectedPhones(
        (response.data.recipients || []).map((r) => r.normalizedPhone)
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Impossible de charger la liste des destinataires.';
      setError(msg);
    } finally {
      setLoadingPreview(false);
    }
  }, [direction]);

  useEffect(() => {
    if (visible) {
      void fetchPreview();
    } else {
      setSendResult(null);
      setError(null);
      setSelectedPhones([]);
    }
  }, [visible, fetchPreview]);

  const recipients = preview?.recipients ?? [];
  const invalidColis = preview?.invalidColis ?? [];
  const selectedRecipients = recipients.filter((r) =>
    selectedPhones.includes(r.normalizedPhone)
  );
  const allSelected =
    recipients.length > 0 && selectedPhones.length === recipients.length;

  const toggleRecipient = (normalizedPhone: string) => {
    setSelectedPhones((prev) =>
      prev.includes(normalizedPhone)
        ? prev.filter((p) => p !== normalizedPhone)
        : [...prev, normalizedPhone]
    );
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedPhones([]);
    } else {
      setSelectedPhones(recipients.map((r) => r.normalizedPhone));
    }
  };

  const handleSendAll = async () => {
    if (selectedRecipients.length === 0 || sending) return;

    try {
      setSending(true);
      setError(null);

      const response = await api.post<SendBulkResponse>('/whatsapp/send-bulk', {
        recipients: selectedRecipients,
      });

      setSendResult(response.data);
      Alert.alert(
        'Envoi terminé',
        `${response.data.sentCount} message(s) envoyé(s), ${response.data.failedCount} échec(s).`
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Erreur lors de l'envoi des messages WhatsApp.";
      setError(msg);
      Alert.alert('Erreur', msg);
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!sending) onClose();
      }}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBadge}>
                <MessageCircle size={18} color="#15803d" strokeWidth={2.4} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Message WhatsApp (Tous)</Text>
                <Text style={styles.subtitle}>
                  {direction === 'FR_TO_MA' ? 'France ➔ Maroc' : 'Maroc ➔ France'}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              disabled={sending}
              onPress={onClose}
            >
              <X size={18} color="#64748b" />
            </TouchableOpacity>
          </View>

          {/* Error Banner */}
          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {/* Stats Row */}
          {preview && !loadingPreview && (
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Users size={14} color="#1d4ed8" />
                <Text style={styles.statValue}>{preview.uniqueRecipientsCount}</Text>
                <Text style={styles.statLabel}>Destinataires</Text>
              </View>
              <View style={styles.statBox}>
                <CheckCircle2 size={14} color="#15803d" />
                <Text style={styles.statValue}>{preview.totalColis}</Text>
                <Text style={styles.statLabel}>Colis</Text>
              </View>
              <View style={styles.statBox}>
                <AlertTriangle
                  size={14}
                  color={preview.invalidPhonesCount > 0 ? '#dc2626' : '#64748b'}
                />
                <Text
                  style={[
                    styles.statValue,
                    preview.invalidPhonesCount > 0 && { color: '#dc2626' },
                  ]}
                >
                  {preview.invalidPhonesCount}
                </Text>
                <Text style={styles.statLabel}>Invalides</Text>
              </View>
            </View>
          )}

          {/* Body */}
          {loadingPreview ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#15803d" />
              <Text style={styles.loadingText}>Chargement des destinataires...</Text>
            </View>
          ) : sendResult ? (
            <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.resultSummaryBanner}>
                <Text style={styles.resultSummaryTitle}>
                  Résultat : {sendResult.sentCount} envoyé(s) • {sendResult.failedCount} échec(s)
                </Text>
              </View>
              {sendResult.results.map((item, idx) => {
                const isSent = item.status === 'sent';
                return (
                  <View
                    key={`${item.phone}-${idx}`}
                    style={[
                      styles.recipientCard,
                      isSent ? styles.resultSentCard : styles.resultFailedCard,
                    ]}
                  >
                    <View style={styles.recipientHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.recipientName}>{item.receiverName}</Text>
                        <Text style={styles.recipientPhone}>{item.phone}</Text>
                      </View>
                      <View style={styles.statusPillRow}>
                        {isSent ? (
                          <CheckCircle2 size={16} color="#15803d" />
                        ) : (
                          <XCircle size={16} color="#dc2626" />
                        )}
                        <Text
                          style={[
                            styles.resultStatusText,
                            { color: isSent ? '#15803d' : '#dc2626' },
                          ]}
                        >
                          {isSent ? 'Envoyé' : 'Échec'}
                        </Text>
                      </View>
                    </View>
                    {item.error ? (
                      <Text style={styles.resultErrorText}>{item.error}</Text>
                    ) : null}
                  </View>
                );
              })}
            </ScrollView>
          ) : recipients.length === 0 && invalidColis.length === 0 ? (
            <View style={styles.centerBox}>
              <MessageCircle size={36} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>Aucun destinataire valide</Text>
              <Text style={styles.emptySubtext}>
                Vérifiez les numéros de téléphone des destinataires.
              </Text>
              <TouchableOpacity style={styles.retryBtn} onPress={fetchPreview}>
                <RefreshCw size={14} color="#1d4ed8" />
                <Text style={styles.retryBtnText}>Actualiser</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.selectionBar}>
                <Text style={styles.selectionCountText}>
                  {selectedRecipients.length} / {recipients.length} sélectionné(s)
                </Text>
                <TouchableOpacity onPress={toggleSelectAll} activeOpacity={0.75}>
                  <Text style={styles.selectAllText}>
                    {allSelected ? 'Tout désélectionner' : 'Tout sélectionner'}
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
                {recipients.map((rec) => {
                  const isSelected = selectedPhones.includes(rec.normalizedPhone);
                  return (
                    <TouchableOpacity
                      key={rec.normalizedPhone}
                      style={[
                        styles.recipientCard,
                        isSelected && styles.recipientCardSelected,
                      ]}
                      onPress={() => toggleRecipient(rec.normalizedPhone)}
                      activeOpacity={0.85}
                    >
                      <View style={styles.recipientHeader}>
                        <View
                          style={[
                            styles.checkbox,
                            isSelected && styles.checkboxSelected,
                          ]}
                        >
                          {isSelected && (
                            <Check size={12} color="#FFFFFF" strokeWidth={3} />
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.recipientName}>{rec.receiverName}</Text>
                          <Text style={styles.recipientPhone}>
                            {rec.displayPhone} (+{rec.normalizedPhone})
                          </Text>
                        </View>
                        <View style={styles.commandBadge}>
                          <Text style={styles.commandBadgeText}>
                            {rec.ncommands.join(', ')}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.routeMeta}>
                        {rec.fromCity} ➔ {rec.toCity} • {rec.statusSummary}
                      </Text>

                      <View style={styles.previewBox}>
                        <Text style={styles.previewText}>{rec.previewMessage}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}

                {invalidColis.length > 0 && (
                  <View style={styles.invalidSection}>
                    <View style={styles.invalidSectionHeader}>
                      <AlertTriangle size={14} color="#b91c1c" />
                      <Text style={styles.invalidSectionTitle}>
                        Numéros invalides ({invalidColis.length})
                      </Text>
                    </View>
                    {invalidColis.map((item) => (
                      <View key={item.colisId} style={styles.invalidCard}>
                        <View style={styles.recipientHeader}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.recipientName}>
                              {item.receiverName || 'Client inconnu'}
                            </Text>
                            <Text style={styles.recipientPhone}>
                              {item.receiverPhone || '—'}
                            </Text>
                          </View>
                          <View style={styles.invalidCommandBadge}>
                            <Text style={styles.invalidCommandBadgeText}>
                              {item.ncommand}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.invalidReasonText}>{item.reason}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </ScrollView>
            </>
          )}

          {/* Footer Actions */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.cancelBtn}
              disabled={sending}
              onPress={onClose}
            >
              <Text style={styles.cancelBtnText}>
                {sendResult ? 'Fermer' : 'Annuler'}
              </Text>
            </TouchableOpacity>

            {!sendResult && (
              <TouchableOpacity
                style={[
                  styles.sendBtn,
                  (loadingPreview || sending || selectedRecipients.length === 0) && {
                    opacity: 0.55,
                  },
                ]}
                disabled={loadingPreview || sending || selectedRecipients.length === 0}
                onPress={handleSendAll}
                activeOpacity={0.85}
              >
                {sending ? (
                  <>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.sendBtnText}>Envoi...</Text>
                  </>
                ) : (
                  <>
                    <Send size={15} color="#FFFFFF" strokeWidth={2.4} />
                    <Text style={styles.sendBtnText}>
                      Envoyer ({selectedRecipients.length})
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '88%',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 1,
  },
  closeBtn: {
    padding: 7,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
  },
  errorBanner: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    marginBottom: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748b',
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 44,
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  emptySubtext: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
  },
  retryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  listScroll: {
    maxHeight: 350,
    marginTop: 6,
  },
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 2,
    marginTop: 2,
  },
  selectionCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  selectAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  recipientCard: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  recipientCardSelected: {
    borderColor: '#86efac',
    backgroundColor: '#f0fdf4',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxSelected: {
    borderColor: '#16a34a',
    backgroundColor: '#16a34a',
  },
  resultSentCard: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  resultFailedCard: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  recipientHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  recipientName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  recipientPhone: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 1,
  },
  commandBadge: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  commandBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  routeMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
    marginTop: 6,
  },
  previewBox: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 9,
  },
  previewText: {
    fontSize: 11.5,
    color: '#334155',
    lineHeight: 16,
  },
  resultSummaryBanner: {
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    alignItems: 'center',
  },
  resultSummaryTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e40af',
  },
  statusPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resultStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  resultErrorText: {
    fontSize: 11,
    color: '#b91c1c',
    marginTop: 6,
    fontWeight: '500',
  },
  invalidSection: {
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#fee2e2',
  },
  invalidSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  invalidSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#b91c1c',
  },
  invalidCard: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  invalidCommandBadge: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  invalidCommandBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#b91c1c',
  },
  invalidReasonText: {
    fontSize: 11.5,
    color: '#b91c1c',
    fontWeight: '600',
    marginTop: 6,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  sendBtn: {
    flex: 1.5,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#16a34a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sendBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
