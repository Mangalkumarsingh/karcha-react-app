import {
  useAddFriendToGroup,
  useFriends,
  useRequestGroupMemberOtp,
  useVerifyAndAddGroupMember,
} from '@/src/hooks/useSplitwise';
import { FriendsListSkeleton } from '@/components/ShimmerSkeleton';
import { Color } from '@/src/constants/color';
import QRCode from 'react-native-qrcode-svg';
import { getShortDisplayName } from '@/src/utils/displayName';
import { FriendItem } from '@/src/types/splitwise';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AddGroupMembersScreen() {
  const router = useRouter();
  const { groupId, groupName } = useLocalSearchParams<{
    groupId: string;
    groupName?: string;
  }>();

  const { data: friends = [], isLoading: loadingFriends, refetch: refetchFriends } = useFriends();
  const requestOtpMutation = useRequestGroupMemberOtp();
  const verifyAndAddMutation = useVerifyAndAddGroupMember();
  const addFriendMutation = useAddFriendToGroup();

  // Track friends/members added in this session
  const [addedUserIds, setAddedUserIds] = useState<Record<string, boolean>>({});
  const [addingFriendId, setAddingFriendId] = useState<string | null>(null);

  // Email OTP state
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  const showToast = (msg: string) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert('Success', msg);
    }
  };

  const handleAddFriendDirectly = async (friend: FriendItem) => {
    if (!groupId) return;
    setAddingFriendId(friend.id);
    try {
      await addFriendMutation.mutateAsync({
        groupId,
        friendUserId: friend.id,
      });
      setAddedUserIds((prev) => ({ ...prev, [friend.id]: true }));
      showToast(`${friend.name} added to group!`);
    } catch (err: any) {
      Alert.alert(
        'Error',
        err.response?.data?.message || err.message || 'Could not add friend to group'
      );
    } finally {
      setAddingFriendId(null);
    }
  };

  const handleRequestOtp = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    if (!groupId) {
      Alert.alert('Error', 'Missing group ID.');
      return;
    }

    try {
      const res = await requestOtpMutation.mutateAsync({
        groupId,
        email: trimmedEmail,
      });

      if (res.alreadyFriend && res.friend) {
        await addFriendMutation.mutateAsync({
          groupId,
          friendUserId: res.friend.id,
        });
        setAddedUserIds((prev) => ({ ...prev, [res.friend!.id]: true }));
        setEmail('');
        setName('');
        setOtp('');
        setOtpSent(false);
        showToast(`${res.friend.name} is already your friend and was added!`);
        return;
      }

      if (res.requiresOtp) {
        setOtpSent(true);
        setResendTimer(res.resendAfterSeconds || 60);
        showToast(res.message || 'Verification code sent to email');
      }
    } catch (err: any) {
      Alert.alert(
        'Error',
        err.response?.data?.message || err.message || 'Failed to send OTP'
      );
    }
  };

  const handleVerifyAndAdd = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedOtp = otp.trim();
    if (trimmedOtp.length < 4) {
      Alert.alert('Invalid OTP', 'Please enter the verification code sent to email.');
      return;
    }
    if (!groupId) return;

    try {
      const res = await verifyAndAddMutation.mutateAsync({
        groupId,
        email: trimmedEmail,
        otp: trimmedOtp,
        name: name.trim() || undefined,
      });

      if (res?.member?.userId) {
        setAddedUserIds((prev) => ({ ...prev, [res.member.userId]: true }));
      }
      setEmail('');
      setName('');
      setOtp('');
      setOtpSent(false);
      setResendTimer(0);
      refetchFriends();
      showToast(`${res?.member?.name || trimmedEmail} verified & added!`);
    } catch (err: any) {
      Alert.alert(
        'Verification Failed',
        err.response?.data?.message || err.message || 'Invalid or expired OTP'
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Color.textMain} />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Add Members</Text>
          {!!groupName && (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {groupName}
            </Text>
          )}
        </View>
        <TouchableOpacity onPress={() => router.back()} style={styles.doneHeaderBtn}>
          <Text style={styles.doneHeaderBtnText}>Done</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Section 1: Add by Email (OTP Verification) */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Add by Email</Text>
            <Text style={styles.sectionSubtitle}>
              Verify a new member via email OTP. Verified members are saved to your friends list.
            </Text>

            <Text style={styles.label}>Email Address *</Text>
            <TextInput
              style={styles.input}
              placeholder="friend@example.com"
              placeholderTextColor={Color.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={(val) => {
                setEmail(val);
                if (otpSent) {
                  setOtpSent(false);
                  setOtp('');
                }
              }}
            />

            {!otpSent ? (
              <TouchableOpacity
                style={[
                  styles.primaryBtn,
                  requestOtpMutation.isPending && styles.disabledBtn,
                ]}
                onPress={handleRequestOtp}
                disabled={requestOtpMutation.isPending}
              >
                {requestOtpMutation.isPending ? (
                  <ActivityIndicator color={Color.white} />
                ) : (
                  <Text style={styles.primaryBtnText}>Send Verification OTP</Text>
                )}
              </TouchableOpacity>
            ) : (
              <View style={styles.otpSection}>
                <Text style={styles.label}>Enter OTP *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter 6-digit OTP"
                  placeholderTextColor={Color.textMuted}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={otp}
                  onChangeText={(val) => setOtp(val.replace(/[^0-9]/g, ''))}
                />

                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    verifyAndAddMutation.isPending && styles.disabledBtn,
                  ]}
                  onPress={handleVerifyAndAdd}
                  disabled={verifyAndAddMutation.isPending}
                >
                  {verifyAndAddMutation.isPending ? (
                    <ActivityIndicator color={Color.white} />
                  ) : (
                    <Text style={styles.primaryBtnText}>Verify OTP & Add Member</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.resendBtn}
                  onPress={handleRequestOtp}
                  disabled={resendTimer > 0 || requestOtpMutation.isPending}
                >
                  <Text
                    style={[
                      styles.resendBtnText,
                      resendTimer > 0 && { color: Color.textMuted },
                    ]}
                  >
                    {resendTimer > 0
                      ? `Resend OTP in ${resendTimer}s`
                      : 'Resend OTP'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Shareable Invite Link & Group QR Code */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Invite via Link or QR</Text>
            <Text style={styles.sectionSubtitle}>
              Share this link or let friends scan the QR code to join {groupName || 'this group'}
            </Text>
            <View style={{ alignItems: 'center', marginVertical: 14 }}>
              <QRCode
                value={`https://kharcha.app/join?groupId=${groupId}&groupName=${encodeURIComponent(groupName || 'Group')}`}
                size={170}
              />
            </View>
            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#E6F7F3',
                borderWidth: 1,
                borderColor: Color.primary,
                borderRadius: 12,
                paddingVertical: 12,
                marginTop: 6,
                gap: 8,
              }}
              activeOpacity={0.75}
              onPress={async () => {
                const inviteUrl = `https://kharcha.app/join?groupId=${groupId}&groupName=${encodeURIComponent(groupName || 'Group')}`;
                try {
                  await Share.share({
                    message: inviteUrl,
                    url: inviteUrl,
                  });
                } catch {}
              }}
            >
              <Ionicons name="link-outline" size={18} color={Color.primary} />
              <Text style={{ color: Color.primary, fontWeight: '700', fontSize: 15 }}>
                Share Group Invite Link
              </Text>
            </TouchableOpacity>
          </View>

          {/* Section 2: Existing Verified Friends */}
          <View style={styles.card}>
            <View style={styles.friendsHeaderRow}>
              <View>
                <Text style={styles.sectionTitle}>Verified Friends</Text>
                <Text style={styles.sectionSubtitle}>
                  Add existing friends directly without OTP
                </Text>
              </View>
            </View>

            {loadingFriends ? (
              <FriendsListSkeleton count={4} />
            ) : friends.length === 0 ? (
              <View style={styles.emptyFriends}>
                <Ionicons name="people-outline" size={32} color={Color.textMuted} />
                <Text style={styles.emptyFriendsText}>
                  No verified friends yet. Add someone via email above!
                </Text>
              </View>
            ) : (
              friends.map((friend) => {
                const isAdded = !!addedUserIds[friend.id];
                const isAdding = addingFriendId === friend.id;
                return (
                  <View key={friend.id} style={styles.friendRow}>
                    <View style={styles.friendAvatar}>
                      <Text style={styles.friendAvatarText}>
                        {getShortDisplayName(friend.name, friend.email).charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.friendInfo}>
                      <Text style={styles.friendName} numberOfLines={1}>
                        {getShortDisplayName(friend.name, friend.email)}
                      </Text>
                      {!!friend.email && (
                        <Text style={styles.friendEmail} numberOfLines={1}>
                          {friend.email}
                        </Text>
                      )}
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.addFriendBtn,
                        isAdded && styles.addedFriendBtn,
                      ]}
                      onPress={() => handleAddFriendDirectly(friend)}
                      disabled={isAdded || isAdding}
                    >
                      {isAdding ? (
                        <ActivityIndicator size="small" color={Color.white} />
                      ) : (
                        <Text
                          style={[
                            styles.addFriendBtnText,
                            isAdded && styles.addedFriendBtnText,
                          ]}
                        >
                          {isAdded ? 'Added ✓' : 'Add'}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: Color.white,
    borderBottomWidth: 1,
    borderBottomColor: Color.border,
  },
  backBtn: {
    padding: 4,
    marginRight: 12,
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Color.textMain,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Color.textMuted,
    marginTop: 2,
  },
  doneHeaderBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Color.primary,
  },
  doneHeaderBtnText: {
    color: Color.white,
    fontWeight: '600',
    fontSize: 14,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  card: {
    backgroundColor: Color.white,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Color.border,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Color.textMain,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: Color.textMuted,
    marginTop: 4,
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Color.textMain,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: Color.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: Color.textMain,
    backgroundColor: Color.background,
    marginBottom: 12,
  },
  primaryBtn: {
    backgroundColor: Color.primary,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  disabledBtn: {
    opacity: 0.7,
  },
  primaryBtnText: {
    color: Color.white,
    fontWeight: '700',
    fontSize: 15,
  },
  otpSection: {
    marginTop: 4,
  },
  resendBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 4,
  },
  resendBtnText: {
    color: Color.primary,
    fontWeight: '600',
    fontSize: 14,
  },
  friendsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  emptyFriends: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  emptyFriendsText: {
    fontSize: 13,
    color: Color.textMuted,
    textAlign: 'center',
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Color.border,
  },
  friendAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E6F7F3',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  friendAvatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: Color.primary,
  },
  friendInfo: {
    flex: 1,
    marginRight: 10,
  },
  friendName: {
    fontSize: 15,
    fontWeight: '600',
    color: Color.textMain,
  },
  friendEmail: {
    fontSize: 13,
    color: Color.textMuted,
    marginTop: 2,
  },
  addFriendBtn: {
    backgroundColor: Color.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 72,
    alignItems: 'center',
  },
  addedFriendBtn: {
    backgroundColor: '#E6F7F3',
    borderWidth: 1,
    borderColor: Color.primary,
  },
  addFriendBtnText: {
    color: Color.white,
    fontWeight: '600',
    fontSize: 13,
  },
  addedFriendBtnText: {
    color: Color.primary,
  },
});
