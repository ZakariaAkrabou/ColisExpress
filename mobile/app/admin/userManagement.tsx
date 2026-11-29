import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Users,
  UserPlus,
  Search,
  Trash2,
  Shield,
  Truck,
  ArrowLeft,
  X,
  CheckCircle2,
  XCircle,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  Power,
} from 'lucide-react-native';
import {
  getAllUsers,
  createRamasseur,
  toggleUserStatus,
  deleteUser,
  UserItem,
} from '../../features/admin/admin.api';

interface UserManagementProps {
  onBack?: () => void;
}

export default function UserManagement({ onBack }: UserManagementProps) {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'ramasseur' | 'admin'>('all');

  // Add User Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchUsers = async () => {
    try {
      const data = await getAllUsers();
      setUsers(data);
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        (error instanceof Error ? error.message : 'Impossible de récupérer les utilisateurs.');
      Alert.alert('Erreur', message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchUsers();
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesSearch =
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase());
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [users, search, roleFilter]);

  const handleCreateUser = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Champs requis', 'Veuillez renseigner le nom, l’adresse e-mail et le mot de passe.');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Mot de passe trop court', 'Le mot de passe doit comporter au moins 6 caractères.');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await createRamasseur({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password: password.trim(),
      });

      Alert.alert('Succès', 'Le compte ramasseur a été créé avec succès.');
      setName('');
      setEmail('');
      setPassword('');
      setShowAddModal(false);
      // Update local state immediately
      setUsers((prev) => [res.data, ...prev]);
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        (error instanceof Error ? error.message : 'Erreur lors de la création du compte.');
      Alert.alert('Échec de création', message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (user: UserItem) => {
    if (user.role === 'admin') {
      Alert.alert('Action non autorisée', 'Le compte administrateur ne peut pas être désactivé.');
      return;
    }

    try {
      await toggleUserStatus(user._id);
      setUsers((prev) =>
        prev.map((u) => (u._id === user._id ? { ...u, isActive: !u.isActive } : u))
      );
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        (error instanceof Error ? error.message : 'Erreur lors de la modification du statut.');
      Alert.alert('Erreur', message);
    }
  };

  const handleDeleteUser = (user: UserItem) => {
    if (user.role === 'admin') {
      Alert.alert('Action non autorisée', 'Un compte administrateur ne peut pas être supprimé.');
      return;
    }

    const performDelete = async () => {
      try {
        await deleteUser(user._id);
        setUsers((prev) => prev.filter((u) => u._id !== user._id));
        Alert.alert('Supprimé', `L'utilisateur ${user.name} a été supprimé.`);
      } catch (error: any) {
        const message =
          error?.response?.data?.message ||
          (error instanceof Error ? error.message : 'Erreur lors de la suppression.');
        Alert.alert('Erreur', message);
      }
    };

    if (Platform.OS === 'web') {
      if (
        typeof window !== 'undefined' &&
        window.confirm(`Voulez-vous vraiment supprimer définitivement ${user.name} ?`)
      ) {
        performDelete();
      }
    } else {
      Alert.alert(
        'Supprimer l’utilisateur',
        `Êtes-vous sûr de vouloir supprimer définitivement ${user.name} ? Cette action est irréversible.`,
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Supprimer', style: 'destructive', onPress: performDelete },
        ]
      );
    }
  };

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.isActive).length;
    const ramasseurs = users.filter((u) => u.role === 'ramasseur').length;
    return { total, active, ramasseurs };
  }, [users]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          {onBack && (
            <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.8}>
              <ArrowLeft size={20} color="#FFFFFF" />
            </TouchableOpacity>
          )}
          <View style={styles.headerTitleGroup}>
            <Text style={styles.headerTitle}>Gestion des Utilisateurs</Text>
            <Text style={styles.headerSubtitle}>Opérateurs & Ramasseurs</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.addUserButton}
          onPress={() => setShowAddModal(true)}
          activeOpacity={0.85}
        >
          <UserPlus size={16} color="#FFFFFF" strokeWidth={2.4} style={{ marginRight: 6 }} />
          <Text style={styles.addUserButtonText}>Nouveau Ramasseur</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563EB']} />
        }
      >
        {/* KPI Summary Cards */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIconBadge, { backgroundColor: '#EFF6FF' }]}>
              <Users size={20} color="#2563EB" />
            </View>
            <Text style={styles.statValue}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total Comptes</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIconBadge, { backgroundColor: '#ECFDF5' }]}>
              <CheckCircle2 size={20} color="#059669" />
            </View>
            <Text style={styles.statValue}>{stats.active}</Text>
            <Text style={styles.statLabel}>Actifs</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIconBadge, { backgroundColor: '#FEF3C7' }]}>
              <Truck size={20} color="#D97706" />
            </View>
            <Text style={styles.statValue}>{stats.ramasseurs}</Text>
            <Text style={styles.statLabel}>Ramasseurs</Text>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Search size={18} color="#94A3B8" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher par nom ou email..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={16} color="#94A3B8" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Role Filters */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterChip, roleFilter === 'all' && styles.filterChipActive]}
            onPress={() => setRoleFilter('all')}
          >
            <Text style={[styles.filterChipText, roleFilter === 'all' && styles.filterChipTextActive]}>
              Tous ({users.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, roleFilter === 'ramasseur' && styles.filterChipActive]}
            onPress={() => setRoleFilter('ramasseur')}
          >
            <Truck size={14} color={roleFilter === 'ramasseur' ? '#FFFFFF' : '#64748B'} style={{ marginRight: 4 }} />
            <Text
              style={[
                styles.filterChipText,
                roleFilter === 'ramasseur' && styles.filterChipTextActive,
              ]}
            >
              Ramasseurs ({users.filter((u) => u.role === 'ramasseur').length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, roleFilter === 'admin' && styles.filterChipActive]}
            onPress={() => setRoleFilter('admin')}
          >
            <Shield size={14} color={roleFilter === 'admin' ? '#FFFFFF' : '#64748B'} style={{ marginRight: 4 }} />
            <Text style={[styles.filterChipText, roleFilter === 'admin' && styles.filterChipTextActive]}>
              Admins ({users.filter((u) => u.role === 'admin').length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* User List */}
        {loading && !refreshing ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={styles.loadingText}>Chargement des utilisateurs...</Text>
          </View>
        ) : filteredUsers.length === 0 ? (
          <View style={styles.emptyCard}>
            <Users size={44} color="#CBD5E1" strokeWidth={1.5} />
            <Text style={styles.emptyTitle}>Aucun utilisateur trouvé</Text>
            <Text style={styles.emptySubtitle}>
              {search ? 'Modifiez votre recherche' : 'Commencez par ajouter un ramasseur.'}
            </Text>
          </View>
        ) : (
          filteredUsers.map((user) => {
            const isAdmin = user.role === 'admin';
            const initials = user.name
              ? user.name
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()
              : 'U';

            return (
              <View key={user._id} style={styles.userCard}>
                <View style={styles.userCardHeader}>
                  {/* Avatar */}
                  <View
                    style={[
                      styles.avatarCircle,
                      isAdmin ? { backgroundColor: '#EEF2FF' } : { backgroundColor: '#EFF6FF' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.avatarText,
                        isAdmin ? { color: '#4F46E5' } : { color: '#2563EB' },
                      ]}
                    >
                      {initials}
                    </Text>
                  </View>

                  {/* Info */}
                  <View style={styles.userInfo}>
                    <View style={styles.nameRow}>
                      <Text style={styles.userName}>{user.name}</Text>
                      {/* Role Badge */}
                      <View
                        style={[
                          styles.roleBadge,
                          isAdmin ? styles.adminBadge : styles.ramasseurBadge,
                        ]}
                      >
                        {isAdmin ? (
                          <Shield size={11} color="#4F46E5" style={{ marginRight: 3 }} />
                        ) : (
                          <Truck size={11} color="#0284C7" style={{ marginRight: 3 }} />
                        )}
                        <Text
                          style={[
                            styles.roleBadgeText,
                            isAdmin ? styles.adminBadgeText : styles.ramasseurBadgeText,
                          ]}
                        >
                          {isAdmin ? 'Admin' : 'Ramasseur'}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.userEmail}>{user.email}</Text>

                    {/* Status Badge */}
                    <View style={styles.statusRow}>
                      <View
                        style={[
                          styles.statusBadge,
                          user.isActive ? styles.statusActive : styles.statusInactive,
                        ]}
                      >
                        {user.isActive ? (
                          <CheckCircle2 size={10} color="#059669" style={{ marginRight: 3 }} />
                        ) : (
                          <XCircle size={10} color="#DC2626" style={{ marginRight: 3 }} />
                        )}
                        <Text
                          style={[
                            styles.statusBadgeText,
                            user.isActive ? styles.statusActiveText : styles.statusInactiveText,
                          ]}
                        >
                          {user.isActive ? 'Actif' : 'Inactif'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Actions */}
                  <View style={styles.userActions}>
                    {!isAdmin && (
                      <>
                        {/* Toggle Status Button */}
                        <TouchableOpacity
                          style={[
                            styles.actionIconButton,
                            user.isActive ? styles.btnDeactivate : styles.btnActivate,
                          ]}
                          onPress={() => handleToggleStatus(user)}
                          activeOpacity={0.7}
                          accessibilityLabel={user.isActive ? 'Désactiver' : 'Activer'}
                        >
                          <Power size={15} color={user.isActive ? '#DC2626' : '#059669'} />
                        </TouchableOpacity>

                        {/* Delete Button */}
                        <TouchableOpacity
                          style={[styles.actionIconButton, styles.btnDelete]}
                          onPress={() => handleDeleteUser(user)}
                          activeOpacity={0.7}
                          accessibilityLabel="Supprimer"
                        >
                          <Trash2 size={15} color="#DC2626" />
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* MODAL: ADD RAMASSEUR */}
      <Modal
        visible={showAddModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <View style={styles.modalIconBox}>
                  <UserPlus size={18} color="#2563EB" strokeWidth={2.4} />
                </View>
                <View>
                  <Text style={styles.modalTitle}>Nouveau Ramasseur</Text>
                  <Text style={styles.modalSubtitle}>Créer un compte d'accès opérateur</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setShowAddModal(false)}
                style={styles.modalCloseBtn}
              >
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }}>
              {/* Name */}
              <Text style={styles.inputLabel}>Nom complet</Text>
              <View style={styles.modalInputWrapper}>
                <User size={16} color="#94A3B8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.modalTextInput}
                  placeholder="Ex: Mohamed Alami"
                  placeholderTextColor="#94A3B8"
                  value={name}
                  onChangeText={setName}
                  editable={!isSubmitting}
                />
              </View>

              {/* Email */}
              <Text style={[styles.inputLabel, { marginTop: 12 }]}>Adresse e-mail</Text>
              <View style={styles.modalInputWrapper}>
                <Mail size={16} color="#94A3B8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.modalTextInput}
                  placeholder="Ex: mohamed@colisexpress.ma"
                  placeholderTextColor="#94A3B8"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  editable={!isSubmitting}
                />
              </View>

              {/* Password */}
              <Text style={[styles.inputLabel, { marginTop: 12 }]}>Mot de passe temporaire</Text>
              <View style={styles.modalInputWrapper}>
                <Lock size={16} color="#94A3B8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.modalTextInput}
                  placeholder="Au moins 6 caractères"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  autoCapitalize="none"
                  editable={!isSubmitting}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  {showPassword ? (
                    <EyeOff size={18} color="#64748B" />
                  ) : (
                    <Eye size={18} color="#64748B" />
                  )}
                </TouchableOpacity>
              </View>

              {/* Role Info Box */}
              <View style={styles.roleInfoBox}>
                <Truck size={16} color="#0284C7" style={{ marginRight: 8 }} />
                <Text style={styles.roleInfoText}>
                  Rôle attribué : <Text style={{ fontWeight: '700' }}>Ramasseur</Text> (Accès à l'application de collecte des colis).
                </Text>
              </View>
            </ScrollView>

            {/* Modal Actions */}
            <View style={styles.modalActionButtons}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowAddModal(false)}
                disabled={isSubmitting}
              >
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSubmitBtn}
                onPress={handleCreateUser}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.modalSubmitText}>Créer le compte</Text>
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
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 6,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTitleGroup: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 2,
    fontWeight: '500',
  },
  addUserButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  addUserButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  statIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  centerContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 10,
    color: '#64748B',
    fontSize: 14,
    fontWeight: '500',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 50,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
    textAlign: 'center',
  },
  userCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  userCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
  },
  userInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  roleBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  adminBadge: {
    backgroundColor: '#EEF2FF',
  },
  adminBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#4F46E5',
  },
  ramasseurBadge: {
    backgroundColor: '#EFF6FF',
  },
  ramasseurBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0284C7',
  },
  userEmail: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  statusActive: {
    backgroundColor: '#ECFDF5',
  },
  statusActiveText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#059669',
  },
  statusInactive: {
    backgroundColor: '#FEF2F2',
  },
  statusInactiveText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#DC2626',
  },
  userActions: {
    flexDirection: 'row',
    gap: 6,
    marginLeft: 8,
  },
  actionIconButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnActivate: {
    backgroundColor: '#ECFDF5',
  },
  btnDeactivate: {
    backgroundColor: '#FEF2F2',
  },
  btnDelete: {
    backgroundColor: '#FEE2E2',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContent: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  modalCloseBtn: {
    padding: 4,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  modalInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
  },
  modalTextInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  roleInfoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 12,
    padding: 10,
    marginTop: 14,
  },
  roleInfoText: {
    flex: 1,
    fontSize: 12,
    color: '#0369A1',
    lineHeight: 16,
  },
  modalActionButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  modalSubmitBtn: {
    flex: 1.5,
    backgroundColor: '#2563EB',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  modalSubmitText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
