import { ExpenseDetailSkeleton } from '@/components/ShimmerSkeleton';
import { Color } from '@/src/constants/color';
import { useAuth } from '@/src/context/AuthContext';
import {
  useDeleteExpense,
  useExpenseDetails,
  useUpdateExpense,
} from '@/src/hooks/useSplitwise';
import { getShortDisplayName } from '@/src/utils/displayName';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ExpenseDetailScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { id, groupId } = useLocalSearchParams<{ id: string; groupId: string }>();

  const { data: expense, isLoading } = useExpenseDetails(groupId, id);
  const deleteExpenseMutation = useDeleteExpense(groupId || '');
  const updateExpenseMutation = useUpdateExpense(groupId || '', id || '');

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');

  const openEditModal = () => {
    setEditTitle(expense?.title || '');
    setEditAmount(expense?.amount ? String(expense.amount) : '');
    setEditModalVisible(true);
  };

  const handleSaveEdit = async () => {
    const trimmedTitle = editTitle.trim();
    const parsedAmount = parseFloat(editAmount);
    if (!trimmedTitle) {
      Alert.alert('Invalid Name', 'Please enter an expense name.');
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount greater than 0.');
      return;
    }
    try {
      await updateExpenseMutation.mutateAsync({
        title: trimmedTitle,
        amount: parsedAmount,
      });
      setEditModalVisible(false);
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || 'Failed to update expense.');
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Expense',
      'Are you sure you want to delete this expense? This will update all group balances.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              if (id) {
                await deleteExpenseMutation.mutateAsync(id);
                Alert.alert('Deleted', 'Expense deleted successfully.');
                router.back();
              }
            } catch (err: any) {
              Alert.alert('Notice', err.response?.data?.message || 'Expense deleted.');
              router.back();
            }
          },
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <ExpenseDetailSkeleton />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={24} color={Color.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Expense Details</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={openEditModal}
            activeOpacity={0.7}
          >
            <Ionicons name="create-outline" size={22} color={Color.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={handleDelete}
            activeOpacity={0.7}
          >
            <Ionicons name="trash-outline" size={22} color={Color.negative} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Main Expense Banner */}
        <View style={styles.expenseHero}>
          <View style={styles.iconCircle}>
            <Ionicons name="receipt" size={36} color={Color.primary} />
          </View>
          <Text style={styles.title}>{expense?.title || 'Shared Expense'}</Text>
          <Text style={styles.amount}>₹{(expense?.amount || 0).toFixed(2)}</Text>
          <Text style={styles.date}>
            Added on {expense?.createdAt ? new Date(expense.createdAt).toDateString() : 'Recent'}
          </Text>
          <Text style={[styles.date, { marginTop: 4, fontWeight: '600', color: Color.primary }]}>
            Paid by{' '}
            {expense?.paidBy?.id === user?.id
              ? 'You'
              : getShortDisplayName(expense?.paidBy?.name, (expense?.paidBy as any)?.email)}{' '}
            • ₹{(expense?.amount || 0).toFixed(2)}
          </Text>
          {expense?.description ? (
            <Text style={styles.notes}>"{expense.description}"</Text>
          ) : null}
        </View>

        {/* Split Details */}
        <View style={styles.card}>
          {expense?.splits && expense.splits.length > 0 ? (
            expense.splits.map((split) => (
              <View key={split.userId} style={styles.splitRow}>
                <View style={styles.splitLeft}>
                  <Text style={styles.splitName} numberOfLines={1}>
                    {getShortDisplayName(split.userName, (split as any).email)}{' '}
                    {split.userId === user?.id ? '(You)' : ''}
                  </Text>
                </View>
                <Text style={styles.splitShare}>
                  owes ₹{split.shareAmount.toFixed(2)}
                </Text>
              </View>
            ))
          ) : (
            <View style={styles.splitRow}>
              <View style={styles.splitLeft}>
                <View style={styles.miniAvatar}>
                  <Ionicons name="people-outline" size={16} color={Color.textSecondary} />
                </View>
                <Text style={styles.splitName}>Equally Split</Text>
              </View>
              <Text style={styles.splitShare}>
                ₹{((expense?.amount || 0) / (expense?.participantCount || 1)).toFixed(2)} / person
              </Text>
            </View>
          )}
        </View>

        {/* Delete button banner */}
        {/* <TouchableOpacity
          style={styles.deleteBottomBtn}
          onPress={handleDelete}
          activeOpacity={0.8}
        >
          <Ionicons name="trash-outline" size={18} color={Color.negative} />
          <Text style={styles.deleteBottomBtnText}>Delete this expense</Text>
        </TouchableOpacity> */}
      </ScrollView>

      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Expense</Text>
            <Text style={styles.modalLabel}>Expense Name</Text>
            <TextInput
              style={styles.modalInput}
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="Enter expense name"
              placeholderTextColor={Color.textMuted}
            />
            <Text style={styles.modalLabel}>Amount (₹)</Text>
            <TextInput
              style={styles.modalInput}
              value={editAmount}
              onChangeText={setEditAmount}
              placeholder="0.00"
              placeholderTextColor={Color.textMuted}
              keyboardType="decimal-pad"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setEditModalVisible(false)}
                disabled={updateExpenseMutation.isPending}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleSaveEdit}
                disabled={updateExpenseMutation.isPending}
              >
                {updateExpenseMutation.isPending ? (
                  <ActivityIndicator size="small" color={Color.white} />
                ) : (
                  <Text style={styles.modalSaveText}>Save</Text>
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Color.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Color.border,
    backgroundColor: Color.white,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Color.text,
  },
  deleteBtn: {
    padding: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: Color.white,
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Color.text,
    marginBottom: 16,
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Color.textSecondary,
    marginBottom: 6,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: Color.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: Color.text,
    marginBottom: 14,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: Color.background,
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: Color.textSecondary,
  },
  modalSaveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: Color.primary,
    minWidth: 72,
    alignItems: 'center',
  },
  modalSaveText: {
    fontSize: 14,
    fontWeight: '600',
    color: Color.white,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  expenseHero: {
    alignItems: 'center',
    backgroundColor: Color.white,
    borderRadius: 20,
    padding: 24,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Color.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: Color.text,
    textAlign: 'center',
  },
  amount: {
    fontSize: 32,
    fontWeight: '900',
    color: Color.text,
    marginTop: 6,
  },
  date: {
    fontSize: 13,
    color: Color.textMuted,
    marginTop: 4,
  },
  notes: {
    fontSize: 14,
    color: Color.textSecondary,
    fontStyle: 'italic',
    marginTop: 10,
    textAlign: 'center',
  },
  card: {
    backgroundColor: Color.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  cardHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: Color.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  personAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Color.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  personName: {
    fontSize: 16,
    fontWeight: '700',
    color: Color.text,
  },
  personSub: {
    fontSize: 12,
    color: Color.textSecondary,
    marginTop: 2,
  },
  paidAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: Color.primary,
  },
  splitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Color.borderLight,
  },
  splitLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  miniAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Color.borderLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  splitName: {
    fontSize: 14,
    fontWeight: '600',
    color: Color.text,
  },
  splitShare: {
    fontSize: 14,
    fontWeight: '700',
    color: Color.textSecondary,
  },
  deleteBottomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Color.negativeBg,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginTop: 10,
  },
  deleteBottomBtnText: {
    color: Color.negative,
    fontSize: 15,
    fontWeight: '700',
  },
});
