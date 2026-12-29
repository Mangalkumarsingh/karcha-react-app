import {
  CreateGroupSkeleton,
  HomeGroupsSkeleton,
  HomeSummarySkeleton
} from '@/components/ShimmerSkeleton';
import { splitwiseApi } from '@/src/api/splitwiseService';
import { Color } from '@/src/constants/color';
import { QR_CONSTANTS } from '@/src/constants/qr';
import { useAuth } from '@/src/context/AuthContext';
import { useRequireAuth } from '@/src/hooks/useRequireAuth';
import {
  queryKeys,
  useAddFriendToGroup,
  useAllExpenses,
  useCreateGroup,
  useFriends,
  useGroupMembers,
  useMyGroups,
  useMyInvitations,
  useRequestGroupMemberOtp,
  useVerifyAndAddGroupMember,
} from '@/src/hooks/useSplitwise';
import { GroupItem } from '@/src/types/splitwise';
import { QrUtils } from '@/src/utils/qrUtils';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

function GroupListCard({
  item,
  net,
  onPress,
}: {
  item: GroupItem;
  net: number;
  onPress: () => void;
}) {
  const { data: members } = useGroupMembers(item.id);
  const memberCount =
    members && members.length > 0
      ? members.length
      : item.members?.length || item.memberCount || 1;
  const isOwed = net > 0;
  const isOwing = net < 0;

  return (
    <TouchableOpacity style={styles.groupCard} activeOpacity={0.7} onPress={onPress}>
      <View style={styles.groupIconContainer}>
        <Ionicons name="people" size={24} color={Color.primary} />
      </View>

      <View style={styles.groupInfo}>
        <Text style={styles.groupName} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.groupMeta}>
          {memberCount} {memberCount === 1 ? 'member' : 'members'} • Total: ₹{item.totalExpenses || 0}
        </Text>
      </View>

      <View style={styles.groupBalance}>
        {isOwed ? (
          <>
            <Text style={styles.balanceStatusOwed}>you are owed</Text>
            <Text style={styles.balanceAmountOwed}>+₹{Math.abs(net).toFixed(2)}</Text>
          </>
        ) : isOwing ? (
          <>
            <Text style={styles.balanceStatusOwing}>you owe</Text>
            <Text style={styles.balanceAmountOwing}>-₹{Math.abs(net).toFixed(2)}</Text>
          </>
        ) : (
          <Text style={styles.balanceSettled}>settled up</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

export default function GroupsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { isAuthenticated, requireAuth } = useRequireAuth();
  const queryClient = useQueryClient();
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const emailInitial = QrUtils.getEmailInitial(user?.email, user?.name);
  const myQrValue = QrUtils.buildFriendQrPayload(user);

  // Queries
  const { data: groups = [], isLoading, isRefetching, refetch } = useMyGroups();
  const { data: invitations = [] } = useMyInvitations();
  const { data: allExpenses = [] } = useAllExpenses();
  const { data: friends = [], isLoading: loadingFriends, refetch: refetchFriends } = useFriends();
  const createGroupMutation = useCreateGroup();
  const requestOtpMutation = useRequestGroupMemberOtp();
  const verifyAndAddMutation = useVerifyAndAddGroupMember();
  const addFriendMutation = useAddFriendToGroup();

  // Local state
  const [searchQuery, setSearchQuery] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupCurrency, setNewGroupCurrency] = useState('INR');

  // Group creation member states (supports OTP verification + friend selection + cancel cleanup)
  const [draftGroupId, setDraftGroupId] = useState<string | null>(null);
  const [verifiedMembers, setVerifiedMembers] = useState<
    Array<{ userId: string; name: string; email?: string }>
  >([]);
  const [selectedFriendIds, setSelectedFriendIds] = useState<Record<string, boolean>>({});
  const [memberEmail, setMemberEmail] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberOtp, setMemberOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [isFinalizingGroup, setIsFinalizingGroup] = useState(false);
  const [isCancellingGroup, setIsCancellingGroup] = useState(false);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  // Helper to extract net balance from either backend PRD specification (`myNetBalance`) or legacy (`currentUserNetBalance`)
  const getGroupNetBalance = (g: GroupItem): number => {
    if (typeof g.myNetBalance === 'number') return g.myNetBalance;
    if (typeof g.currentUserNetBalance === 'number') return g.currentUserNetBalance;
    return 0;
  };

  // Monthly individual expense calculation for current user (total expense share in selected month)
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [monthPickerVisible, setMonthPickerVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const now = new Date();
      setSelectedMonth(now.getMonth());
      setSelectedYear(now.getFullYear());
    }, [])
  );

  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const currentMonthUserExpense = useMemo(() => {
    const myId = user?.id || 'usr_me';

    let monthlyTotal = 0;
    allExpenses.forEach((exp) => {
      const expDate = new Date(exp.createdAt);
      if (expDate.getMonth() === selectedMonth && expDate.getFullYear() === selectedYear) {
        if (exp.splits && exp.splits.length > 0) {
          const mySplit = exp.splits.find((s) => s.userId === myId || (myId === 'usr_me' && s.userId.includes('me')));
          if (mySplit) {
            monthlyTotal += mySplit.shareAmount;
          } else {
            // Also check if user is the payer
            const payerId = exp.paidBy?.id || (exp as any).paidByUserId;
            if (payerId === myId) {
              const count = exp.splits.length || exp.participantCount || 1;
              monthlyTotal += (exp.amount / count);
            }
          }
        } else {
          // If no custom splits, check if user is creator/participant
          const share = exp.amount / (exp.participantCount || 1);
          monthlyTotal += share;
        }
      }
    });
    return monthlyTotal;
  }, [allExpenses, user, selectedMonth, selectedYear]);

  // Overall net balance calculation across all groups
  const overallNetBalance = useMemo(() => {
    return groups.reduce(
      (sum: number, g: GroupItem) => sum + getGroupNetBalance(g),
      0
    );
  }, [groups]);

  // Total Receive (amount user will receive from positive groups)
  {console.log("totalToReceive", getGroupNetBalance)}
  const totalToReceive = useMemo(() => {
    return groups
      .filter((g: GroupItem) => getGroupNetBalance(g) > 0)
      .reduce((sum: number, g: GroupItem) => sum + getGroupNetBalance(g), 0);
  }, [groups]);

  // Total Pay (amount user owes to negative groups)
  const totalToPay = useMemo(() => {
    {console.log("netbalance",getGroupNetBalance)}
    return groups
      .filter((g: GroupItem) => getGroupNetBalance(g) < 0)
      .reduce((sum: number, g: GroupItem) => sum + Math.abs(getGroupNetBalance(g)), 0);
  }, [groups]);

  // Filtered groups
  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.description?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [groups, searchQuery]);

  const resetCreateGroupModal = () => {
    setNewGroupName('');
    setNewGroupDesc('');
    setNewGroupCurrency('INR');
    setDraftGroupId(null);
    setVerifiedMembers([]);
    setSelectedFriendIds({});
    setMemberEmail('');
    setMemberName('');
    setMemberOtp('');
    setOtpSent(false);
    setResendTimer(0);
    setModalVisible(false);
  };

  const handleCancelCreateGroup = async () => {
    if (isCancellingGroup || isFinalizingGroup) return;
    if (draftGroupId) {
      setIsCancellingGroup(true);
      try {
        await splitwiseApi.deleteGroup(draftGroupId);
      } catch (err) {
        console.warn('Could not delete draft group on cancel:', err);
      } finally {
        queryClient.setQueryData(queryKeys.groups, (old: GroupItem[] | undefined) =>
          old ? old.filter((g) => g.id !== draftGroupId) : old
        );
        queryClient.invalidateQueries({ queryKey: queryKeys.groups });
        setIsCancellingGroup(false);
      }
    }
    resetCreateGroupModal();
  };

  const ensureDraftGroupId = async (): Promise<string> => {
    if (draftGroupId) return draftGroupId;
    const res = await splitwiseApi.createGroup({
      name: newGroupName.trim() || 'Draft Group',
      description: newGroupDesc.trim() || undefined,
      currency: newGroupCurrency,
    });
    if (!res.data?.id) {
      throw new Error('Could not initialize group for member verification');
    }
    setDraftGroupId(res.data.id);
    return res.data.id;
  };

  const handleRequestMemberOtp = async () => {
    const trimmedEmail = memberEmail.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    try {
      const targetGroupId = await ensureDraftGroupId();
      const res = await requestOtpMutation.mutateAsync({
        groupId: targetGroupId,
        email: trimmedEmail,
      });

      if (res.alreadyFriend && res.friend) {
        setSelectedFriendIds((prev) => ({ ...prev, [res.friend!.id]: true }));
        setMemberEmail('');
        setMemberName('');
        setMemberOtp('');
        setOtpSent(false);
        if (Platform.OS === 'android') {
          ToastAndroid.show(`${res.friend.name} selected for group!`, ToastAndroid.SHORT);
        }
        return;
      }

      if (res.requiresOtp) {
        setOtpSent(true);
        setResendTimer(res.resendAfterSeconds || 60);
        if (Platform.OS === 'android') {
          ToastAndroid.show(res.message || 'Verification code sent to email', ToastAndroid.SHORT);
        } else {
          Alert.alert('OTP Sent', res.message || 'Verification code sent to email');
        }
      }
    } catch (err: any) {
      Alert.alert(
        'Error',
        err.response?.data?.message || err.message || 'Failed to send OTP'
      );
    }
  };

  const handleVerifyMemberOtp = async () => {
    const trimmedEmail = memberEmail.trim().toLowerCase();
    const trimmedOtp = memberOtp.trim();
    if (trimmedOtp.length < 4) {
      Alert.alert('Invalid OTP', 'Please enter the verification code sent to email.');
      return;
    }
    if (!draftGroupId) return;

    try {
      const res = await verifyAndAddMutation.mutateAsync({
        groupId: draftGroupId,
        email: trimmedEmail,
        otp: trimmedOtp,
        name: memberName.trim() || undefined,
      });

      const addedUserId = res?.member?.userId || trimmedEmail;
      const addedName = res?.member?.name || memberName.trim() || trimmedEmail;
      setVerifiedMembers((prev) => {
        if (prev.some((m) => m.userId === addedUserId)) return prev;
        return [...prev, { userId: addedUserId, name: addedName, email: trimmedEmail }];
      });
      setMemberEmail('');
      setMemberName('');
      setMemberOtp('');
      setOtpSent(false);
      setResendTimer(0);
      refetchFriends();
      if (Platform.OS === 'android') {
        ToastAndroid.show(`${addedName} verified!`, ToastAndroid.SHORT);
      }
    } catch (err: any) {
      Alert.alert(
        'Verification Failed',
        err.response?.data?.message || err.message || 'Invalid or expired OTP'
      );
    }
  };

  const toggleFriendSelection = (friendId: string) => {
    setSelectedFriendIds((prev) => ({
      ...prev,
      [friendId]: !prev[friendId],
    }));
  };

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) {
      Alert.alert('Required', 'Please enter a group name.');
      return;
    }

    setIsFinalizingGroup(true);
    try {
      let targetGroupId = draftGroupId;

      if (targetGroupId) {
        await splitwiseApi.updateGroup(targetGroupId, {
          name: newGroupName.trim(),
          description: newGroupDesc.trim() || undefined,
        });
      } else {
        const createdGroup = await createGroupMutation.mutateAsync({
          name: newGroupName.trim(),
          description: newGroupDesc.trim() || undefined,
          currency: newGroupCurrency,
        });
        targetGroupId = createdGroup?.id || null;
      }

      if (targetGroupId) {
        const friendIdsToAdd = Object.keys(selectedFriendIds).filter(
          (id) => selectedFriendIds[id] && !verifiedMembers.some((m) => m.userId === id)
        );
        for (const friendUserId of friendIdsToAdd) {
          try {
            await addFriendMutation.mutateAsync({
              groupId: targetGroupId,
              friendUserId,
            });
          } catch (err) {
            console.warn('Could not add friend to group:', friendUserId, err);
          }
        }
      }

      queryClient.invalidateQueries({ queryKey: queryKeys.groups });
      resetCreateGroupModal();

      if (Platform.OS === 'android') {
        ToastAndroid.show('Group created!', ToastAndroid.SHORT);
      }
    } catch (err: any) {
      Alert.alert(
        'Error',
        err.response?.data?.message || err.message || 'Could not create group'
      );
    } finally {
      setIsFinalizingGroup(false);
    }
  };

  const renderGroupCard = ({ item }: { item: GroupItem }) => {
    const net = getGroupNetBalance(item);
    return (
      <GroupListCard
        item={item}
        net={net}
        onPress={() => router.push({ pathname: '/GroupDetail' as any, params: { id: item.id } })}
      />
    );
  };
{console.log("totalToReceive", totalToReceive)}
{console.log("totalToPay", totalToPay)}

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.profileQrAvatar}
            onPress={() => setQrModalVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.profileQrAvatarText}>{emailInitial}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Karcha..</Text>
        </View>

        <View style={styles.headerActions}>
          {/* <TouchableOpacity
            style={styles.inviteButton}
            onPress={() => router.push('/(tabs)/Search')}
            activeOpacity={0.7}
          >
            <Ionicons name="notifications-outline" size={22} color={Color.text} />
            {invitations.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{invitations.length}</Text>
              </View>
            )}
          </TouchableOpacity> */}
          <TouchableOpacity
            style={styles.profileHeaderBtn}
            onPress={() => router.push('/(tabs)/Profile')}
            activeOpacity={0.7}
          >
            {isAuthenticated ? (
              <Text style={styles.profileHeaderText}>{emailInitial}</Text>
            ) : (
              <Ionicons name="person-outline" size={20} color={Color.primary} />
            )}
          </TouchableOpacity>
        </View>
         {/* <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.inviteButton}
            onPress={() => router.push('/(tabs)/Search')}
            activeOpacity={0.7}
          >
            <Ionicons name="notifications-outline" size={22} color={Color.text} />
            {invitations.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{invitations.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View> */}
      </View>

      {/* Overall Balance Summary Card & Monthly Expense Card */}
      {isLoading ? (
        <HomeSummarySkeleton />
      ) : (
        <View style={styles.summaryCard}>
          {/* Row 1: Total Lena Hai (You Receive) & Total Dena Hai (You Pay) */}
          <View style={styles.splitRow}>
            {/* 1st: Total Lena Hai (To Receive) */}
            <View style={styles.balanceBlock}>
              <View style={styles.balanceHeaderRow}>
                <View style={[styles.balanceIconBubble, { backgroundColor: Color.positiveBg }]}>
                  <Ionicons name="arrow-down-circle" size={16} color={Color.positive} />
                </View>
                <Text style={styles.summaryLabel}>You'll Receive</Text>
              </View>
              
              <Text style={[styles.summaryAmount, { color: Color.positive }]}>
                ₹{totalToReceive.toFixed(2)}
              </Text>
            </View>

            {/* Center Divider Line */}
            <View style={styles.verticalDivider} />

            {/* 2nd: Total Dena Hai (To Pay) */}
            <View style={styles.balanceBlock}>
              <View style={styles.balanceHeaderRow}>
                <View style={[styles.balanceIconBubble, { backgroundColor: Color.negativeBg }]}>
                  <Ionicons name="arrow-up-circle" size={16} color={Color.negative} />
                </View>
                <Text style={styles.summaryLabel}>You'll Pay</Text>
              </View>
              <Text style={[styles.summaryAmount, { color: Color.negative }]}>
                ₹{totalToPay.toFixed(2)}
              </Text>
            </View>
          </View>

          {/* 3rd: This Month's Kharcha */}
          <View style={styles.monthlySpendDivider} />
          <View style={styles.monthlySpendRow}>
            <View style={styles.monthlySpendLeft}>
              <TouchableOpacity
                style={styles.calendarIconCircle}
                onPress={() => setMonthPickerVisible(true)}
                activeOpacity={0.7}
              >
                <Ionicons name="calendar-outline" size={16} color={Color.primary} />
              </TouchableOpacity>
              <View>
                <Text style={styles.monthlySpendLabel}>Monthly Kharcha</Text>
                <Text style={styles.monthlySpendSub}>
                  Your share in {MONTH_NAMES[selectedMonth]} {selectedYear}
                </Text>
              </View>
            </View>
            <Text style={styles.monthlySpendAmount}>
              ₹{currentMonthUserExpense ? currentMonthUserExpense.toFixed(2) : '0.00'}
            </Text>
          </View>

          {/* Month Picker Modal */}
          <Modal
            visible={monthPickerVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setMonthPickerVisible(false)}
          >
            <TouchableOpacity
              style={{
                flex: 1,
                backgroundColor: 'rgba(0,0,0,0.45)',
                justifyContent: 'center',
                alignItems: 'center',
                padding: 24,
              }}
              activeOpacity={1}
              onPress={() => setMonthPickerVisible(false)}
            >
              <View
                style={{
                  width: '100%',
                  backgroundColor: Color.white,
                  borderRadius: 16,
                  padding: 18,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 14,
                  }}
                >
                  <TouchableOpacity onPress={() => setSelectedYear((y) => y - 1)} style={{ padding: 6 }}>
                    <Ionicons name="chevron-back" size={20} color={Color.text} />
                  </TouchableOpacity>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: Color.text }}>
                    {selectedYear}
                  </Text>
                  <TouchableOpacity onPress={() => setSelectedYear((y) => y + 1)} style={{ padding: 6 }}>
                    <Ionicons name="chevron-forward" size={20} color={Color.text} />
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {MONTH_NAMES.map((m, idx) => {
                    const isSelected = idx === selectedMonth;
                    return (
                      <TouchableOpacity
                        key={m}
                        onPress={() => {
                          setSelectedMonth(idx);
                          setMonthPickerVisible(false);
                        }}
                        style={{
                          width: '23%',
                          paddingVertical: 10,
                          borderRadius: 10,
                          alignItems: 'center',
                          backgroundColor: isSelected ? Color.primary : Color.background,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: '600',
                            color: isSelected ? Color.white : Color.text,
                          }}
                        >
                          {m}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </TouchableOpacity>
          </Modal>
        </View>
      )}

      {/* Search Input */}
      {/* <View style={styles.searchContainer}> */}
        {/* <Ionicons name="search" size={18} color={Color.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search groups..."
          placeholderTextColor={Color.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={Color.textMuted} />
          </TouchableOpacity>
        )} */}
      {/* </View> */}

      {/* Groups List */}
      {isLoading ? (
        <HomeGroupsSkeleton count={5} />
      ) : filteredGroups.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="people-outline" size={48} color={Color.primary} />
          </View>
          <Text style={styles.emptyTitle}>
            {searchQuery.trim() ? 'No groups found' : 'No group present'}
          </Text>
          <Text style={styles.emptySubtitle}>
            {searchQuery.trim()
              ? 'No groups match your search query.'
              : 'You have not joined or created any groups yet. Create a group to start adding expenses!'}
          </Text>
          <TouchableOpacity
            style={styles.emptyActionBtn}
            onPress={() => setModalVisible(true)}
          >
            <Ionicons name="add" size={20} color={Color.white} />
            <Text style={styles.emptyActionBtnText}>Create Group</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredGroups}
          keyExtractor={(item) => item.id}
          renderItem={renderGroupCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={Color.primary}
            />
          }
        />
      )}

      {/* Floating Action Buttons */}
      <View style={styles.fabContainer}>
        {/* Add Expense Button */}
        <TouchableOpacity
          style={styles.fab}
          activeOpacity={0.85}
          onPress={() => {
            if (!requireAuth('add an expense')) return;
            if (groups.length === 0) {
              setModalVisible(true);
            } else {
              router.push('/AddExpense');
            }
          }}
        >
          <Ionicons name="receipt" size={20} color={Color.white} />
          <Text style={styles.fabText}>Add Expense</Text>
        </TouchableOpacity>

        {/* New Group Button (Placed below Add Expense) */}
        <TouchableOpacity
          style={styles.secondaryFab}
          activeOpacity={0.85}
          onPress={() => {
            if (!requireAuth('create a group')) return;
            setModalVisible(true);
          }}
        >
          <Ionicons name="people" size={18} color={Color.primary} />
          <Text style={styles.secondaryFabText}>New Group</Text>
        </TouchableOpacity>
      </View>

      {/* Create Group Modal (Full Screen) */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={handleCancelCreateGroup}
      >
        <SafeAreaView style={styles.fullScreenModalContainer} edges={['top', 'bottom', 'left', 'right']}>
          {/* Modal Header */}
          <View style={styles.fullScreenModalHeader}>
            <TouchableOpacity
              onPress={handleCancelCreateGroup}
              disabled={isCancellingGroup || isFinalizingGroup}
              style={styles.modalCloseBtn}
            >
              {isCancellingGroup ? (
                <ActivityIndicator size="small" color={Color.text} />
              ) : (
                <Ionicons name="close" size={26} color={Color.text} />
              )}
            </TouchableOpacity>
            <Text style={styles.fullScreenModalTitle}>Create New Group</Text>
            <TouchableOpacity
              onPress={handleCreateGroup}
              disabled={isFinalizingGroup || createGroupMutation.isPending || isCancellingGroup}
              style={styles.modalSaveHeaderBtn}
            >
              {isFinalizingGroup || createGroupMutation.isPending ? (
                <ActivityIndicator size="small" color={Color.primary} />
              ) : (
                <Text style={styles.modalSaveHeaderText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              contentContainerStyle={styles.fullScreenModalScroll}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              {(isFinalizingGroup || createGroupMutation.isPending) ? (
                <CreateGroupSkeleton />
              ) : (
                <>
              <Text style={styles.fieldLabel}>Group Name *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder=" group name ....."
                placeholderTextColor={Color.textMuted}
                value={newGroupName}
                onChangeText={setNewGroupName}
              />

              {/* <Text style={styles.fieldLabel}>Description</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Short description or purpose..."
                placeholderTextColor={Color.textMuted}
                value={newGroupDesc}
                onChangeText={setNewGroupDesc}
              /> */}

              {/* <View style={styles.modalActionsRow}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={handleCancelCreateGroup}
                  disabled={isCancellingGroup || isFinalizingGroup}
                >
                  {isCancellingGroup ? (
                    <ActivityIndicator color={Color.textSecondary} />
                  ) : (
                    <Text style={styles.modalCancelBtnText}>Cancel</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.modalSubmitBtn,
                    { flex: 1, marginTop: 0 },
                    (isFinalizingGroup || createGroupMutation.isPending) && { opacity: 0.7 },
                  ]}
                  onPress={handleCreateGroup}
                  disabled={isFinalizingGroup || createGroupMutation.isPending || isCancellingGroup}
                >
                  {isFinalizingGroup || createGroupMutation.isPending ? (
                    <ActivityIndicator color={Color.white} />
                  ) : (
                    <Text style={styles.modalSubmitBtnText}>Create Group</Text>
                  )}
                </TouchableOpacity>
              </View> */}
                </>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
          {/* My QR Code Modal (PhonePe-style) */}
      <Modal
        visible={qrModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setQrModalVisible(false)}
      >
        <View style={styles.qrModalOverlay}>
          <View style={styles.qrModalCard}>
            <View style={styles.qrModalHeader}>
              <Text style={styles.qrModalTitle}>My QR Code</Text>
              <TouchableOpacity
                onPress={() => setQrModalVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={24} color={Color.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.qrUserBadge}>
              <View style={styles.qrUserAvatarLarge}>
                <Text style={styles.qrUserAvatarLargeText}>{emailInitial}</Text>
              </View>
              <Text style={styles.qrUserName} numberOfLines={1}>
                {user?.name || 'Kharcha User'}
              </Text>
              {!!user?.email && (
                <Text style={styles.qrUserEmail} numberOfLines={1}>
                  {user.email}
                </Text>
              )}
            </View>

            <View style={styles.qrBox}>
              <QRCode
                value={myQrValue}
                size={QR_CONSTANTS.QR_SIZE}
                color={Color.text}
                backgroundColor={Color.white}
              />
            </View>

            <Text style={styles.qrHintText}>
              Ask your friend to scan this QR code from the Add Friend screen to connect instantly.
            </Text>

            <TouchableOpacity
              style={styles.qrScanShortcutBtn}
              activeOpacity={0.85}
              onPress={() => {
                setQrModalVisible(false);
                router.push('/(tabs)/Friends');
              }}
            >
              <Ionicons name="qr-code-outline" size={18} color={Color.white} />
              <Text style={styles.qrScanShortcutText}>Open Friend Scanner</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
      </Modal>
      {/* My QR Code Modal (PhonePe-style) */}
      <Modal
        visible={qrModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setQrModalVisible(false)}
      >
        <View style={styles.qrModalOverlay}>
          <View style={styles.qrModalCard}>
            <View style={styles.qrModalHeader}>
              <Text style={styles.qrModalTitle}>My QR Code</Text>
              <TouchableOpacity
                onPress={() => setQrModalVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={24} color={Color.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.qrUserBadge}>
              <View style={styles.qrUserAvatarLarge}>
                <Text style={styles.qrUserAvatarLargeText}>{emailInitial}</Text>
              </View>
              <Text style={styles.qrUserName} numberOfLines={1}>
                {user?.name || 'Kharcha User'}
              </Text>
              {!!user?.email && (
                <Text style={styles.qrUserEmail} numberOfLines={1}>
                  {user.email}
                </Text>
              )}
            </View>

            <View style={styles.qrBox}>
              <QRCode
                value={myQrValue}
                size={QR_CONSTANTS.QR_SIZE}
                color={Color.text}
                backgroundColor={Color.white}
              />
            </View>

            <Text style={styles.qrHintText}>
              Ask your friend to scan this QR code from the Add Friend screen to connect instantly.
            </Text>

            <TouchableOpacity
              style={styles.qrScanShortcutBtn}
              activeOpacity={0.85}
              onPress={() => {
                setQrModalVisible(false);
                router.push('/(tabs)/Friends');
              }}
            >
              <Ionicons name="qr-code-outline" size={18} color={Color.white} />
              <Text style={styles.qrScanShortcutText}>Open Friend Scanner</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Color.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  headerGreeting: {
    fontSize: 14,
    color: Color.textSecondary,
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: Color.text,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inviteButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Color.white,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Color.border,
  },
  profileHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Color.primaryLight || '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Color.primary,
  },
  profileHeaderText: {
    fontSize: 16,
    fontWeight: '700',
    color: Color.primary,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: Color.negative,
    borderRadius: 9,
    width: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: Color.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  createGroupHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Color.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Color.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  summaryCard: {
    backgroundColor: Color.white,
    borderRadius: 16,
    padding: 18,
    marginHorizontal: 20,
    marginBottom: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  splitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  balanceBlock: {
    flex: 1,
    alignItems: 'flex-start',
  },
  balanceHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  balanceIconBubble: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verticalDivider: {
    width: 1,
    height: 48,
    backgroundColor: Color.border,
    marginHorizontal: 16,
  },
  summaryLabel: {
    fontSize: 12,
    color: Color.textSecondary,
    fontWeight: '600',
  },
  summaryAmount: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  summaryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  summaryBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  monthlySpendDivider: {
    height: 1,
    backgroundColor: Color.borderLight,
    marginVertical: 12,
  },
  monthlySpendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthlySpendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  calendarIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Color.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  monthlySpendLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Color.text,
  },
  monthlySpendSub: {
    fontSize: 11,
    color: Color.textSecondary,
    marginTop: 1,
  },
  monthlySpendAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: Color.text,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Color.white,
    marginHorizontal: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Color.border,
    marginBottom: 16,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: Color.text,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 90,
  },
  groupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Color.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  groupIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Color.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  groupInfo: {
    flex: 1,
  },
  groupName: {
    fontSize: 16,
    fontWeight: '700',
    color: Color.text,
    marginBottom: 4,
  },
  groupMeta: {
    fontSize: 12,
    color: Color.textSecondary,
  },
  groupBalance: {
    alignItems: 'flex-end',
  },
  balanceStatusOwed: {
    fontSize: 11,
    color: Color.positive,
    fontWeight: '600',
  },
  balanceAmountOwed: {
    fontSize: 15,
    fontWeight: '800',
    color: Color.positive,
  },
  balanceStatusOwing: {
    fontSize: 11,
    color: Color.negative,
    fontWeight: '600',
  },
  balanceAmountOwing: {
    fontSize: 15,
    fontWeight: '800',
    color: Color.negative,
  },
  balanceSettled: {
    fontSize: 13,
    color: Color.textMuted,
    fontWeight: '600',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    fontSize: 14,
    color: Color.textSecondary,
    marginTop: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 50,
  },
  emptyIconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Color.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Color.text,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: Color.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Color.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyActionBtnText: {
    color: Color.white,
    fontSize: 15,
    fontWeight: '700',
  },
  fabContainer: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    alignItems: 'flex-end',
    gap: 10,
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Color.primary,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 30,
    shadowColor: Color.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  fabText: {
    color: Color.white,
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryFab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Color.white,
    borderWidth: 1.5,
    borderColor: Color.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  secondaryFabText: {
    color: Color.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Color.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Color.text,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Color.text,
    marginBottom: 6,
  },
  modalInput: {
    borderWidth: 1.5,
    borderColor: Color.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: Color.text,
    marginBottom: 16,
  },
  currencyRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  currencyChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Color.border,
    backgroundColor: Color.background,
  },
  currencyChipActive: {
    borderColor: Color.primary,
    backgroundColor: Color.primaryLight,
  },
  currencyChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Color.textSecondary,
  },
  currencyChipTextActive: {
    color: Color.primary,
    fontWeight: '700',
  },
  modalSubmitBtn: {
    backgroundColor: Color.primary,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  modalSubmitBtnText: {
    color: Color.white,
    fontSize: 16,
    fontWeight: '700',
  },
  // monthlySpendDivider: {
  //   height: 1,
  //   backgroundColor: Color.borderLight,
  //   marginVertical: 14,
  // },
  // monthlySpendRow: {
  //   flexDirection: 'row',
  //   justifyContent: 'space-between',
  //   alignItems: 'center',
  // },
  // monthlySpendLeft: {
  //   flexDirection: 'row',
  //   alignItems: 'center',
  //   gap: 10,
  // },
  // calendarIconCircle: {
  //   width: 32,
  //   height: 32,
  //   borderRadius: 16,
  //   backgroundColor: Color.primaryLight,
  //   justifyContent: 'center',
  //   alignItems: 'center',
  // },
  // monthlySpendLabel: {
  //   fontSize: 13,
  //   fontWeight: '700',
  //   color: Color.text,
  // },
  // monthlySpendSub: {
  //   fontSize: 11,
  //   color: Color.textSecondary,
  //   marginTop: 1,
  // },
  // monthlySpendAmount: {
  //   fontSize: 17,
  //   fontWeight: '800',
  //   color: Color.primary,
  // },
  fullScreenModalContainer: {
    flex: 1,
    backgroundColor: Color.white,
  },
  fullScreenModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Color.borderLight,
  },
  modalCloseBtn: {
    padding: 4,
  },
  fullScreenModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Color.text,
  },
  modalSaveHeaderBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  modalSaveHeaderText: {
    fontSize: 16,
    fontWeight: '700',
    color: Color.primary,
  },
  fullScreenModalScroll: {
    padding: 20,
    paddingBottom: 40,
  },
  membersSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 8,
  },
  fieldSubLabel: {
    fontSize: 12,
    color: Color.textSecondary,
    marginTop: 1,
  },
  addMemberRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Color.primaryLight,
  },
  addMemberRowBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Color.primary,
  },
  memberInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  memberInputCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Color.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  memberNameInput: {
    flex: 1.2,
  },
  memberPhoneInput: {
    flex: 1,
  },
  removeMemberBtn: {
    padding: 8,
    marginBottom: 16,
  },
  addMemberCard: {
    backgroundColor: Color.background,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Color.borderLight,
    marginBottom: 20,
  },
  addMemberTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Color.text,
    marginBottom: 4,
  },
  addMemberSubtitle: {
    fontSize: 12,
    color: Color.textSecondary,
    lineHeight: 17,
    marginBottom: 14,
  },
  verifiedChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  verifiedMemberChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Color.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Color.primary,
    maxWidth: '100%',
  },
  verifiedMemberChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Color.primary,
  },
  otpActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: Color.primary,
    backgroundColor: Color.primaryLight,
    borderRadius: 12,
    paddingVertical: 12,
    marginBottom: 16,
  },
  otpActionBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Color.primary,
  },
  otpVerifyBox: {
    marginBottom: 14,
  },
  verifyOtpBtn: {
    backgroundColor: Color.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  verifyOtpBtnText: {
    color: Color.white,
    fontSize: 14,
    fontWeight: '700',
  },
  resendOtpLink: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  resendOtpLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: Color.primary,
  },
  friendsSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  friendsSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Color.text,
  },
  noFriendsHint: {
    fontSize: 12,
    color: Color.textMuted,
    fontStyle: 'italic',
  },
  friendPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Color.borderLight,
  },
  friendPickerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Color.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  friendPickerAvatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: Color.primary,
  },
  friendPickerName: {
    fontSize: 14,
    fontWeight: '600',
    color: Color.text,
  },
  friendPickerEmail: {
    fontSize: 12,
    color: Color.textSecondary,
  },
  friendSelectBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Color.primary,
    backgroundColor: Color.white,
  },
  friendSelectBtnActive: {
    backgroundColor: Color.primary,
  },
  friendSelectBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Color.primary,
  },
  friendSelectBtnTextActive: {
    color: Color.white,
  },
  modalActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  modalCancelBtn: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Color.border,
    backgroundColor: Color.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: Color.textSecondary,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  profileQrAvatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: Color.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Color.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  profileQrAvatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: Color.white,
  },
  qrModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  qrModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Color.white,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
  },
  qrModalHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  qrModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Color.text,
  },
  qrUserBadge: {
    alignItems: 'center',
    marginBottom: 18,
  },
  qrUserAvatarLarge: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: Color.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  qrUserAvatarLargeText: {
    fontSize: 24,
    fontWeight: '800',
    color: Color.white,
  },
  qrUserName: {
    fontSize: 17,
    fontWeight: '700',
    color: Color.text,
  },
  qrUserEmail: {
    fontSize: 13,
    color: Color.textSecondary,
    marginTop: 2,
  },
  qrBox: {
    padding: 16,
    backgroundColor: Color.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Color.border,
    marginBottom: 16,
  },
  qrHintText: {
    fontSize: 13,
    color: Color.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
  },
  qrScanShortcutBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Color.primary,
    paddingVertical: 14,
    borderRadius: 14,
  },
  qrScanShortcutText: {
    fontSize: 15,
    fontWeight: '700',
    color: Color.white,
  },
});
