import { Color } from '@/src/constants/color';
import { useAuth } from '@/src/context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '@/src/api/client';

export default function JoinGroupScreen() {
  const router = useRouter();
  const { groupId, groupName } = useLocalSearchParams<{
    groupId: string;
    groupName?: string;
  }>();
  const { user } = useAuth();
  const [joining, setJoining] = useState(false);

  const handleJoin = async () => {
    if (!groupId) {
      router.replace('/(tabs)/Home');
      return;
    }
    setJoining(true);
    try {
      await apiClient.post(`/api/v1/groups/${groupId}/join`);
      Alert.alert('Joined!', `You are now a member of ${groupName || 'this group'}.`);
      router.replace({ pathname: '/GroupDetail', params: { id: groupId } });
    } catch (err: any) {
      Alert.alert(
        'Notice',
        err?.response?.data?.message || 'Could not join group. You may already be a member.'
      );
      router.replace('/(tabs)/Home');
    } finally {
      setJoining(false);
    }
  };

  const handleDecline = () => {
    router.replace('/(tabs)/Home');
  };

  return (
    <SafeAreaView style={styles.container}>
      <Modal visible transparent animationType="fade" onRequestClose={handleDecline}>
        <View style={styles.overlay}>
          <View style={styles.dialogCard}>
            <View style={styles.iconCircle}>
              <Ionicons name="people" size={32} color={Color.primary} />
            </View>
            <Text style={styles.title}>Join Group?</Text>
            <Text style={styles.subtitle}>
              You have been invited to join{' '}
              <Text style={styles.groupNameText}>{groupName || 'a Kharcha group'}</Text>
              {user?.name ? ` as ${user.name}` : ''}.
            </Text>

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.declineBtn}
                onPress={handleDecline}
                disabled={joining}
                activeOpacity={0.7}
              >
                <Text style={styles.declineText}>No, Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.joinBtn}
                onPress={handleJoin}
                disabled={joining}
                activeOpacity={0.8}
              >
                {joining ? (
                  <ActivityIndicator color={Color.white} size="small" />
                ) : (
                  <Text style={styles.joinText}>Yes, Join</Text>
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
    backgroundColor: Color.background,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Color.white,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E6F7F3',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Color.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: Color.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  groupNameText: {
    fontWeight: '700',
    color: Color.text,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  declineBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Color.border,
    alignItems: 'center',
  },
  declineText: {
    fontSize: 15,
    fontWeight: '700',
    color: Color.textSecondary,
  },
  joinBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: Color.primary,
    alignItems: 'center',
  },
  joinText: {
    fontSize: 15,
    fontWeight: '700',
    color: Color.white,
  },
});
