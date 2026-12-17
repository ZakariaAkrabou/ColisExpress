import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import {
  Printer,
  Share2,
  ChevronDown,
  Search,
  MapPin,
  Package,
  Layers,
  ArrowLeft,
  ArrowRight,
  Scale,
  Coins,
  Home,
  AlertTriangle,
  X,
} from 'lucide-react-native';
import { Colis } from '../colis/create-colis';
import { useColis } from '../../hooks/useColis';
import {
  getColisGroupedByCity,
  CityColisGroup,
  CityGroupingMode,
  formatCitySummaryText,
} from './colisByCity';
import {
  generateAllCitiesPrintHTML,
  generateCityPrintHTML,
  generateSingleColisPrintHTML,
  printHtmlContent,
  sharePdfFile,
} from './printService';
import { BRAND } from '../../components/common/Brand';

export interface DocsPageProps {
  direction?: 'MA_TO_FR' | 'FR_TO_MA';
  onNavigateToColis?: () => void;
}

/* Palette shared with the rest of the app */
const C = {
  blue: BRAND.blue,
  primary: '#2563EB',
  primarySoft: '#EFF6FF',
  border: '#E2E8F0',
  bg: '#F8FAFC',
  text: '#0F172A',
  muted: '#64748B',
  faint: '#94A3B8',
  green: '#059669',
  greenSoft: '#ECFDF5',
  amber: '#B45309',
  amberSoft: '#FFFBEB',
};

export default function DocsPage({
  direction = 'MA_TO_FR',
  onNavigateToColis,
}: DocsPageProps) {
  // Real colis of the selected route, loaded from the backend
  const { colis: liveColis } = useColis(direction);
  const colisList = liveColis as unknown as Colis[];
  const [groupMode, setGroupMode] = useState<CityGroupingMode>('origin');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCityFilter, setSelectedCityFilter] = useState<string>('all');
  const [expandedCities, setExpandedCities] = useState<Record<string, boolean>>({});
  const [isProcessing, setIsProcessing] = useState(false);

  const [fromCountry, toCountry] =
    direction === 'MA_TO_FR' ? ['Maroc', 'France'] : ['France', 'Maroc'];

  // Grouped cities list
  const cityGroups = useMemo(() => {
    return getColisGroupedByCity(colisList, groupMode);
  }, [colisList, groupMode]);

  // Overall totals
  const totalParcels = colisList.length;
  const totalWeight = useMemo(() => {
    return Math.round(colisList.reduce((acc, c) => acc + (Number(c.weight) || 0), 0) * 10) / 10;
  }, [colisList]);
  const totalPrice = useMemo(() => {
    return colisList.reduce((acc, c) => acc + (Number(c.price) || 0), 0);
  }, [colisList]);

  // Filtered city groups based on search & filter pill
  const filteredGroups = useMemo(() => {
    return cityGroups.filter((g) => {
      const matchesPill =
        selectedCityFilter === 'all' ||
        g.city.toLowerCase() === selectedCityFilter.toLowerCase();

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        g.city.toLowerCase().includes(q) ||
        g.colis.some(
          (c) =>
            (c.noColis || '').toLowerCase().includes(q) ||
            (c.ncommand || '').toLowerCase().includes(q) ||
            c.senderName.toLowerCase().includes(q) ||
            c.receiverName.toLowerCase().includes(q)
        );

      return matchesPill && matchesSearch;
    });
  }, [cityGroups, selectedCityFilter, searchQuery]);

  const allExpanded =
    filteredGroups.length > 0 && filteredGroups.every((g) => expandedCities[g.city]);

  // Toggle city collapse
  const toggleCityExpand = (city: string) => {
    setExpandedCities((prev) => ({
      ...prev,
      [city]: !prev[city],
    }));
  };

  // Expand all / Collapse all
  const toggleAllExpand = () => {
    const newState: Record<string, boolean> = {};
    filteredGroups.forEach((g) => {
      newState[g.city] = !allExpanded;
    });
    setExpandedCities(newState);
  };

  // Master Action: Print All Cities (Strict 1 page per city)
  const handlePrintAllCities = async () => {
    if (cityGroups.length === 0) return;
    setIsProcessing(true);
    const html = generateAllCitiesPrintHTML(cityGroups, groupMode, direction);
    await printHtmlContent(html);
    setIsProcessing(false);
  };

  // Master Action: Share PDF of All Cities
  const handleShareAllCities = async () => {
    if (cityGroups.length === 0) return;
    setIsProcessing(true);
    const html = generateAllCitiesPrintHTML(cityGroups, groupMode, direction);
    await sharePdfFile(html, `CASMOH_Feuilles_Par_Villes.pdf`);
    setIsProcessing(false);
  };

  // City Action: Print single city
  const handlePrintCity = async (group: CityColisGroup) => {
    setIsProcessing(true);
    const html = generateCityPrintHTML(group, groupMode, direction);
    await printHtmlContent(html);
    setIsProcessing(false);
  };

  // City Action: Share PDF for single city
  const handleShareCity = async (group: CityColisGroup) => {
    setIsProcessing(true);
    const html = generateCityPrintHTML(group, groupMode, direction);
    await sharePdfFile(html, `CASMOH_${group.city}.pdf`);
    setIsProcessing(false);
  };

  // Individual Colis Action: Print Ticket
  const handlePrintSingleColis = async (colis: Colis) => {
    setIsProcessing(true);
    const html = generateSingleColisPrintHTML(colis);
    await printHtmlContent(html);
    setIsProcessing(false);
  };

  // Summary human readable text
  const summaryText = useMemo(() => {
    return formatCitySummaryText(colisList, groupMode);
  }, [colisList, groupMode]);

  const noData = cityGroups.length === 0;

  const stats = [
    { label: 'Colis', value: String(totalParcels), Icon: Package },
    { label: 'Villes', value: String(cityGroups.length), Icon: MapPin },
    { label: 'Poids total', value: `${totalWeight} kg`, Icon: Scale },
    { label: 'Montant', value: `${totalPrice} MAD`, Icon: Coins },
  ];

  return (
    <View style={styles.container}>
      {/* ── Header ─────────────────────────────────────────── */}
      <View style={styles.header}>
        {onNavigateToColis ? (
          <TouchableOpacity
            onPress={onNavigateToColis}
            style={styles.headerIconBtn}
            activeOpacity={0.75}
            accessibilityLabel="Retour aux colis"
            accessibilityRole="button"
            hitSlop={6}
          >
            <ArrowLeft size={20} color="#FFFFFF" strokeWidth={2.4} />
          </TouchableOpacity>
        ) : null}

        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Documents & Impression</Text>
          <View style={styles.headerRoute}>
            <Text style={styles.headerRouteText}>{fromCountry}</Text>
            <ArrowRight size={12} color="#BFDBFE" strokeWidth={2.6} style={{ marginHorizontal: 4 }} />
            <Text style={styles.headerRouteText}>{toCountry}</Text>
            <Text style={styles.headerRouteSep}>•</Text>
            <Text style={styles.headerRouteText}>Bordereaux par ville</Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Overview ───────────────────────────────────────── */}
        <View style={styles.statsGrid}>
          {stats.map(({ label, value, Icon }) => (
            <View key={label} style={styles.statCard}>
              <View style={styles.statIcon}>
                <Icon size={16} color={C.primary} strokeWidth={2.3} />
              </View>
              <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
                {value}
              </Text>
              <Text style={styles.statLabel}>{label}</Text>
            </View>
          ))}
        </View>

        {summaryText ? (
          <View style={styles.summaryRow}>
            <Layers size={14} color={C.muted} style={{ marginRight: 8, marginTop: 1 }} />
            <Text style={styles.summaryText} numberOfLines={2}>
              {summaryText}
            </Text>
          </View>
        ) : null}

        {/* ── Grouping ───────────────────────────────────────── */}
        <Text style={styles.sectionLabel}>Grouper par</Text>
        <View style={styles.segment}>
          {(
            [
              { key: 'origin', label: 'Ville de départ' },
              { key: 'destination', label: "Ville d'arrivée" },
            ] as { key: CityGroupingMode; label: string }[]
          ).map(({ key, label }) => {
            const active = groupMode === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.segmentItem, active && styles.segmentItemActive]}
                onPress={() => setGroupMode(key)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <MapPin size={14} color={active ? C.primary : C.muted} strokeWidth={2.3} />
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Bulk print ─────────────────────────────────────── */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <View style={styles.cardTitleIcon}>
              <Printer size={16} color="#FFFFFF" strokeWidth={2.3} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Impression groupée</Text>
              <Text style={styles.cardSubtitle}>Chaque ville est imprimée sur sa propre page</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, (isProcessing || noData) && styles.btnDisabled]}
            onPress={handlePrintAllCities}
            disabled={isProcessing || noData}
            activeOpacity={0.85}
          >
            {isProcessing ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <Printer size={17} color="#FFFFFF" strokeWidth={2.3} />
                <Text style={styles.primaryBtnText}>Imprimer toutes les villes</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.secondaryBtn, (isProcessing || noData) && styles.btnDisabled]}
            onPress={handleShareAllCities}
            disabled={isProcessing || noData}
            activeOpacity={0.85}
          >
            <Share2 size={16} color={C.primary} strokeWidth={2.3} />
            <Text style={styles.secondaryBtnText}>Exporter en PDF</Text>
          </TouchableOpacity>
        </View>

        {/* ── Search & city filter ───────────────────────────── */}
        <View style={styles.searchBox}>
          <Search size={17} color={C.faint} />
          <TextInput
            style={styles.searchInput}
            placeholder="Ville, N° colis, client…"
            placeholderTextColor={C.faint}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
            returnKeyType="search"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8} accessibilityLabel="Effacer">
              <X size={16} color={C.faint} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsRow}
        >
          {[{ city: 'all', label: 'Toutes', count: cityGroups.length }, ...cityGroups.map((g) => ({
            city: g.city,
            label: g.city,
            count: g.count,
          }))].map(({ city, label, count }) => {
            const active =
              city === 'all'
                ? selectedCityFilter === 'all'
                : selectedCityFilter.toLowerCase() === city.toLowerCase();
            return (
              <TouchableOpacity
                key={city}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() =>
                  setSelectedCityFilter(city === 'all' || active ? 'all' : city)
                }
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
                <View style={[styles.chipCount, active && styles.chipCountActive]}>
                  <Text style={[styles.chipCountText, active && styles.chipCountTextActive]}>
                    {count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ── City list ──────────────────────────────────────── */}
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>
            Villes <Text style={styles.listTitleCount}>({filteredGroups.length})</Text>
          </Text>
          {filteredGroups.length > 0 ? (
            <TouchableOpacity onPress={toggleAllExpand} activeOpacity={0.7} hitSlop={8}>
              <Text style={styles.linkText}>{allExpanded ? 'Tout replier' : 'Tout déplier'}</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {filteredGroups.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Package size={26} color={C.faint} />
            </View>
            <Text style={styles.emptyTitle}>Aucun colis trouvé</Text>
            <Text style={styles.emptySubtitle}>
              Aucun colis ne correspond à vos critères de recherche.
            </Text>
          </View>
        ) : (
          filteredGroups.map((group) => {
            const isExpanded = !!expandedCities[group.city];
            return (
              <View key={group.city} style={styles.cityCard}>
                <TouchableOpacity
                  style={styles.cityHeader}
                  onPress={() => toggleCityExpand(group.city)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                >
                  <View style={styles.cityIcon}>
                    <MapPin size={18} color={C.primary} strokeWidth={2.3} />
                  </View>

                  <View style={{ flex: 1 }}>
                    <View style={styles.cityNameRow}>
                      <Text style={styles.cityName} numberOfLines={1}>
                        {group.city}
                      </Text>
                      <View style={styles.countBadge}>
                        <Text style={styles.countBadgeText}>{group.count} colis</Text>
                      </View>
                    </View>
                    <View style={styles.cityMetaRow}>
                      <Text style={styles.cityMeta}>
                        {Math.round(group.totalWeight * 10) / 10} kg · {group.totalPrice} MAD
                      </Text>
                      {group.unpaidCount > 0 ? (
                        <View style={styles.unpaidTag}>
                          <AlertTriangle size={10} color={C.amber} strokeWidth={2.6} />
                          <Text style={styles.unpaidTagText}>{group.unpaidCount} non payé(s)</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <View style={[styles.chevron, isExpanded && styles.chevronOpen]}>
                    <ChevronDown size={18} color={C.muted} />
                  </View>
                </TouchableOpacity>

                <View style={styles.cityActions}>
                  <TouchableOpacity
                    style={[styles.cityPrintBtn, isProcessing && styles.btnDisabled]}
                    onPress={() => handlePrintCity(group)}
                    disabled={isProcessing}
                    activeOpacity={0.85}
                  >
                    <Printer size={14} color={C.primary} strokeWidth={2.3} />
                    <Text style={styles.cityPrintText} numberOfLines={1}>
                      Imprimer {group.city}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.cityPdfBtn, isProcessing && styles.btnDisabled]}
                    onPress={() => handleShareCity(group)}
                    disabled={isProcessing}
                    activeOpacity={0.85}
                  >
                    <Share2 size={14} color={C.muted} strokeWidth={2.3} />
                    <Text style={styles.cityPdfText}>PDF</Text>
                  </TouchableOpacity>
                </View>

                {isExpanded && (
                  <View style={styles.parcelList}>
                    {group.colis.map((item, idx) => {
                      const isPaid = item.isPaid !== false;
                      const isHome = item.isADomicile !== false;
                      return (
                        <View
                          key={item.id}
                          style={[styles.parcelRow, idx > 0 && styles.parcelRowBorder]}
                        >
                          <View style={styles.parcelIndex}>
                            <Text style={styles.parcelIndexText}>{idx + 1}</Text>
                          </View>

                          <View style={{ flex: 1 }}>
                            <View style={styles.parcelTop}>
                              <Text style={styles.parcelNumber} selectable>
                                {item.noColis || item.ncommand}
                              </Text>
                              <View style={[styles.paidTag, isPaid ? styles.paidTagOk : styles.paidTagNo]}>
                                <Text style={[styles.paidTagText, { color: isPaid ? C.green : C.amber }]}>
                                  {isPaid ? 'Payé' : 'Non payé'}
                                </Text>
                              </View>
                            </View>

                            <Text style={styles.parcelPeople} numberOfLines={1}>
                              {item.senderName}
                              <Text style={styles.parcelCity}> ({item.fromCity})</Text>
                              <Text style={styles.parcelArrow}>  →  </Text>
                              {item.receiverName}
                              <Text style={styles.parcelCity}> ({item.toCity})</Text>
                            </Text>

                            <View style={styles.specRow}>
                              <View style={styles.spec}>
                                <Scale size={11} color={C.muted} strokeWidth={2.2} />
                                <Text style={styles.specText}>{item.weight} kg</Text>
                              </View>
                              <View style={styles.spec}>
                                <Coins size={11} color={C.muted} strokeWidth={2.2} />
                                <Text style={styles.specText}>{item.price} MAD</Text>
                              </View>
                              <View style={styles.spec}>
                                {isHome ? (
                                  <Home size={11} color={C.muted} strokeWidth={2.2} />
                                ) : (
                                  <Package size={11} color={C.muted} strokeWidth={2.2} />
                                )}
                                <Text style={styles.specText}>{isHome ? 'Domicile' : 'Relais'}</Text>
                              </View>
                            </View>
                          </View>

                          <TouchableOpacity
                            style={styles.parcelPrintBtn}
                            onPress={() => handlePrintSingleColis(item)}
                            disabled={isProcessing}
                            activeOpacity={0.75}
                            accessibilityLabel="Imprimer le reçu du colis"
                          >
                            <Printer size={15} color={C.primary} strokeWidth={2.3} />
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const cardShadow = {
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.05,
  shadowRadius: 3,
  elevation: 1,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.bg,
  },

  /* Header */
  header: {
    backgroundColor: C.blue,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  headerRoute: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  headerRouteText: {
    color: '#BFDBFE',
    fontSize: 12,
    fontWeight: '600',
  },
  headerRouteSep: {
    color: '#BFDBFE',
    marginHorizontal: 6,
    fontSize: 12,
  },

  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },

  /* Overview */
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  statCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
    ...cardShadow,
  },
  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statValue: {
    color: C.text,
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  statLabel: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 12,
    paddingHorizontal: 2,
  },
  summaryText: {
    flex: 1,
    color: C.muted,
    fontSize: 12.5,
    lineHeight: 18,
  },

  /* Grouping */
  sectionLabel: {
    color: C.muted,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: 22,
    marginBottom: 8,
    marginLeft: 2,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: '#EEF2F7',
    borderRadius: 12,
    padding: 4,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  segmentItemActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentText: {
    color: C.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: C.text,
    fontWeight: '700',
  },

  /* Bulk print card */
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    marginTop: 18,
    ...cardShadow,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardTitleIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: C.blue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardTitle: {
    color: C.text,
    fontSize: 15,
    fontWeight: '800',
  },
  cardSubtitle: {
    color: C.muted,
    fontSize: 12.5,
    marginTop: 2,
  },
  primaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: C.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: C.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
  secondaryBtnText: {
    color: C.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.5,
  },

  /* Search & chips */
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    height: 46,
    marginTop: 22,
  },
  searchInput: {
    flex: 1,
    color: C.text,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  chipsScroll: {
    marginTop: 12,
    marginHorizontal: -16,
  },
  chipsRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 12,
    paddingRight: 6,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
  },
  chipActive: {
    backgroundColor: C.blue,
    borderColor: C.blue,
  },
  chipText: {
    color: C.text,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  chipCount: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipCountActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  chipCountText: {
    color: C.muted,
    fontSize: 11.5,
    fontWeight: '700',
  },
  chipCountTextActive: {
    color: '#FFFFFF',
  },

  /* City list */
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  listTitle: {
    color: C.text,
    fontSize: 16,
    fontWeight: '800',
  },
  listTitleCount: {
    color: C.faint,
    fontWeight: '700',
  },
  linkText: {
    color: C.primary,
    fontSize: 13,
    fontWeight: '700',
  },

  emptyState: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: C.text,
    fontSize: 15,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: C.muted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
  },

  cityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 12,
    overflow: 'hidden',
    ...cardShadow,
  },
  cityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  cityIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cityName: {
    color: C.text,
    fontSize: 15.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  countBadgeText: {
    color: C.muted,
    fontSize: 11.5,
    fontWeight: '700',
  },
  cityMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  cityMeta: {
    color: C.muted,
    fontSize: 12.5,
    fontWeight: '500',
  },
  unpaidTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: C.amberSoft,
  },
  unpaidTagText: {
    color: C.amber,
    fontSize: 11,
    fontWeight: '700',
  },
  chevron: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronOpen: {
    transform: [{ rotate: '180deg' }],
  },

  cityActions: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  cityPrintBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    backgroundColor: C.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  cityPrintText: {
    color: C.primary,
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  cityPdfBtn: {
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  cityPdfText: {
    color: C.muted,
    fontSize: 13,
    fontWeight: '700',
  },

  /* Parcels */
  parcelList: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    backgroundColor: '#FCFDFE',
    paddingHorizontal: 14,
  },
  parcelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  parcelRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
  },
  parcelIndex: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  parcelIndexText: {
    color: C.muted,
    fontSize: 11.5,
    fontWeight: '700',
  },
  parcelTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  parcelNumber: {
    color: C.text,
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    fontVariant: ['tabular-nums'],
  },
  paidTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
  },
  paidTagOk: {
    backgroundColor: C.greenSoft,
  },
  paidTagNo: {
    backgroundColor: C.amberSoft,
  },
  paidTagText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  parcelPeople: {
    color: C.text,
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 4,
  },
  parcelCity: {
    color: C.muted,
    fontWeight: '500',
  },
  parcelArrow: {
    color: C.faint,
  },
  specRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 6,
  },
  spec: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  specText: {
    color: C.muted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  parcelPrintBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
