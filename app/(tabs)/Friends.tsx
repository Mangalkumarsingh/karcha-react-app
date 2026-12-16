import { Color } from '@/src/constants/color';
import {
  useFriends,
  useMyGroups,
  useRequestGroupMemberOtp,
  useVerifyAndAddGroupMember,
} from '@/src/hooks/useSplitwise';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
import { SafeAreaView } from 'react-native-safe-area-context';

export default function FriendsScreen() {
  const {
    data: friends = [],
    isLoading: loadingFriends,
    isRefetching,
    refetch: refetchFriends,
  } = useFriends();
  const { data: groups = [] } = useMyGroups();

  const requestOtpMutation = useRequestGroupMemberOtp();
  const verifyAndAddMutation = useVerifyAndAddGroupMember();

  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    if (!selectedGroupId && groups.length > 0) {
      setSelectedGroupId(groups[0].id);
    }
  }, [groups, selectedGroupId]);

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

  const handleRequestOtp = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    const targetGroupId = selectedGroupId || groups[0]?.id;
    if (!targetGroupId) {
      Alert.alert(
        'No Group Found',
        'Please create a group first so you can verify and add friends.'
      );
      return;
    }

    try {
      const res = await requestOtpMutation.mutateAsync({
        groupId: targetGroupId,
        email: trimmedEmail,
      });

      if (res.alreadyFriend && res.friend) {
        Alert.alert(
          'Already a Friend',
          `${res.friend.name || trimmedEmail} is already in your verified friends list.`
        );
        setEmail('');
        setName('');
        setOtp('');
        setOtpSent(false);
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
    const targetGroupId = selectedGroupId || groups[0]?.id;

    if (trimmedOtp.length < 4) {
      Alert.alert('Invalid OTP', 'Please enter the verification code sent to email.');
      return;
    }
    if (!targetGroupId) return;

    try {
      const res = await verifyAndAddMutation.mutateAsync({
        groupId: targetGroupId,
        email: trimmedEmail,
        otp: trimmedOtp,
        name: name.trim() || undefined,
      });

      setEmail('');
      setName('');
      setOtp('');
      setOtpSent(false);
      setResendTimer(0);
      refetchFriends();
      showToast(`${res?.member?.name || trimmedEmail} verified & added to friends!`);
    } catch (err: any) {
      Alert.alert(
        'Verification Failed',
        err.response?.data?.message || err.message || 'Invalid or expired OTP'
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Friends</Text>
        <Text style={styles.headerSubtitle}>
          {friends.length} {friends.length === 1 ? 'verified friend' : 'verified friends'}
        </Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetchFriends}
              colors={[Color.primary]}
              tintColor={Color.primary}
            />
          }
        >
          {/* Top Section: Existing Friends */}
          <View style={styles.card}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Existing Friends</Text>
              {loadingFriends && <ActivityIndicator size="small" color={Color.primary} />}
            </View>

            {!loadingFriends && friends.length === 0 ? (
              <View style={styles.emptyFriends}>
                <Ionicons name="people-outline" size={32} color={Color.textMuted} />
                <Text style={styles.emptyFriendsText}>
                  No verified friends yet. Add a friend below using email verification!
                </Text>
              </View>
            ) : (
              friends.map((friend) => (
                <View key={friend.id} style={styles.friendRow}>
                  <View style={styles.friendAvatar}>
                    <Text style={styles.friendAvatarText}>
                      {(friend.name || friend.email || '?').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.friendInfo}>
                    <Text style={styles.friendName} numberOfLines={1}>
                      {friend.name || 'Friend'}
                    </Text>
                    {!!friend.email && (
                      <Text style={styles.friendEmail} numberOfLines={1}>
                        {friend.email}
                      </Text>
                    )}
                  </View>
                  <View style={styles.verifiedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color={Color.primary} />
                    <Text style={styles.verifiedBadgeText}>Verified</Text>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Bottom Section: Add New Friend via Email Verification */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Add New Friend</Text>
            <Text style={styles.sectionSubtitle}>
              Verify a new friend via email OTP to add them to your friends list.
            </Text>

            {groups.length > 1 && (
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.label}>Select Group for Verification</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.groupChipsRow}>
                    {groups.map((g) => {
                      const active = g.id === selectedGroupId;
                      return (
                        <TouchableOpacity
                          key={g.id}
                          style={[styles.groupChip, active && styles.groupChipActive]}
                          onPress={() => setSelectedGroupId(g.id)}
                        >
                          <Text
                            style={[
                              styles.groupChipText,
                              active && styles.groupChipTextActive,
                            ]}
                          >
                            {g.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            )}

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

            <Text style={styles.label}>Name (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Rahul"
              placeholderTextColor={Color.textMuted}
              value={name}
              onChangeText={setName}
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
                    <Text style={styles.primaryBtnText}>Verify OTP & Add Friend</Text>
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
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: Color.white,
    borderBottomWidth: 1,
    borderBottomColor: Color.border,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: Color.textMain,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Color.textMuted,
    marginTop: 2,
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
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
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
  emptyFriends: {
    alignItems: 'center',
    paddingVertical: 20,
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
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F7F3',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  verifiedBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: Color.primary,
  },
  groupChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  groupChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Color.border,
    backgroundColor: Color.background,
  },
  groupChipActive: {
    backgroundColor: '#E6F7F3',
    borderColor: Color.primary,
  },
  groupChipText: {
    fontSize: 13,
    color: Color.textMuted,
    fontWeight: '500',
  },
  groupChipTextActive: {
    color: Color.primary,
    fontWeight: '600',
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
});
