import { SearchActivitySkeleton } from '@/components/ShimmerSkeleton';
import { splitwiseApi } from '@/src/api/splitwiseService';
import { Color } from '@/src/constants/color';
import { useMyGroups } from '@/src/hooks/useSplitwise';
import { GroupExpenseActivityItem } from '@/src/types/splitwise';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const DAY_OPTIONS = [7, 30, 60] as const;

type MergedActivityItem = GroupExpenseActivityItem & {
  groupId: string;
  groupName: string;
};

export default function ActivityScreen() {
  const router = useRouter();
  const { data: groups = [], isLoading: loadingGroups } = useMyGroups();

  const [selectedDays, setSelectedDays] = useState<number>(7);

  const {
    data: activityData,
    isLoading: loadingActivity,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ['allGroupsExpenseActivity', groups.map((g) => g.id).join(','), selectedDays],
    queryFn: async () => {
      if (groups.length === 0) {
        return { activities: [] as MergedActivityItem[], totalCount: 0, totalAmount: 0 };
      }

      const results = await Promise.allSettled(
        groups.map(async (g) => {
          const res = await splitwiseApi.getGroupExpenseActivity(g.id, selectedDays);
          return { group: g, data: res.data };
        })
      );

      const merged: MergedActivityItem[] = [];
      let totalCount = 0;
      let totalAmount = 0;

      results.forEach((result) => {
        if (result.status === 'fulfilled' && result.value.data) {
          const { group, data } = result.value;
          totalCount += Number(data.totalCount || 0);
          totalAmount += Number(data.totalAmount || 0);
          (data.activities || []).forEach((act) => {
            merged.push({
              ...act,
              groupId: group.id,
              groupName: group.name,
            });
          });
        }
      });

      merged.sort((a, b) => {
        const tA = a.addedAt ? new Date(a.addedAt).getTime() : 0;
        const tB = b.addedAt ? new Date(b.addedAt).getTime() : 0;
        return tB - tA;
      });

      return { activities: merged, totalCount, totalAmount };
    },
    enabled: !loadingGroups,
  });

  const activities = activityData?.activities || [];

  const formatDate = (iso: string | null) => {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  const renderActivityItem = ({ item }: { item: MergedActivityItem }) => {
    const paidByName = item.paidBy?.name || 'Someone';
    const addedByName = item.addedBy?.name || 'Someone';
    const currencySymbol = item.currency === 'USD' ? '$' : '₹';

    return (
      <TouchableOpacity
        style={styles.activityCard}
        activeOpacity={0.75}
        onPress={() =>
          router.push({
            pathname: '/ExpenseDetail',
            params: { id: item.expenseId, groupId: item.groupId },
          })
        }
      >
        <View style={styles.iconCircle}>
          <Ionicons name="receipt-outline" size={20} color={Color.primary} />
        </View>
        <View style={styles.activityInfo}>
          <Text style={styles.activityTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.activityMeta} numberOfLines={1}>
            {item.groupName ? `${item.groupName} • ` : ''}Paid by {paidByName} • Added by {addedByName}
          </Text>
          {!!item.addedAt && (
            <Text style={styles.activityDate}>{formatDate(item.addedAt)}</Text>
          )}
        </View>
        <Text style={styles.activityAmount}>
          {currencySymbol}
          {Number(item.amount || 0).toFixed(2)}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Activity</Text>
        {/* <Text style={styles.headerSubtitle}>
          Expense history ({selectedDays} days)
        </Text> */}
      </View>

      {/* Date Wheel Selector (7, 30, 60 Days) */}
      <View style={styles.wheelContainer}>
        {/* <Text style={styles.wheelLabel}>Timeframe</Text> */}
        <View style={styles.wheelTrack}>
          {DAY_OPTIONS.map((days) => {
            const isSelected = selectedDays === days;
            return (
              <TouchableOpacity
                key={days}
                style={[styles.wheelItem, isSelected && styles.wheelItemActive]}
                onPress={() => setSelectedDays(days)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.wheelItemText,
                    isSelected && styles.wheelItemTextActive,
                  ]}
                >
                  {days} Days
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Summary Banner */}
      {/* {groups.length > 0 && activityData && ( */}
        {/*  <View style={styles.summaryCard}> */}
          {/* <View>
            <Text style={styles.summaryLabel}>Total Expenses</Text>
            <Text style={styles.summaryCount}>
              {activityData.totalCount} {activityData.totalCount === 1 ? 'item' : 'items'}
            </Text>
          </View> */}
          {/* <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.summaryLabel}>Total Amount</Text>
            <Text style={styles.summaryAmount}>
              ₹{Number(activityData.totalAmount || 0).toFixed(2)}
            </Text>
          </View> */}
        {/* // </View> */}
      {/* )} */}

      {/* Activity List */}
      {loadingGroups || loadingActivity ? (
        <SearchActivitySkeleton count={5} />
      ) : groups.length === 0 ? (
        <View style={styles.centerBox}>
          <Ionicons name="people-outline" size={40} color={Color.textMuted} />
          <Text style={styles.emptyText}>
            Create or join a group to view expense activity.
          </Text>
        </View>
      ) : (
        <FlatList
          data={activities}
          keyExtractor={(item) => `${item.groupId}_${item.expenseId}`}
          renderItem={renderActivityItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              colors={[Color.primary]}
              tintColor={Color.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Ionicons name="receipt-outline" size={40} color={Color.textMuted} />
              <Text style={styles.emptyText}>
                No expenses found in the last {selectedDays} days.
              </Text>
            </View>
          }
        />
      )}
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
  groupBar: {
    backgroundColor: Color.white,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Color.border,
  },
  groupChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  groupChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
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
    fontWeight: '700',
  },
  wheelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Color.white,
    borderBottomWidth: 1,
    borderBottomColor: Color.border,
  },
  wheelLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Color.textMain,
  },
  wheelTrack: {
    flexDirection: 'row',
    backgroundColor: Color.background,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: Color.border,
    gap: 4,
  },
  wheelItem: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 9,
  },
  wheelItemActive: {
    backgroundColor: Color.primary,
  },
  wheelItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: Color.textMuted,
  },
  wheelItemTextActive: {
    color: Color.white,
  },
  summaryCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Color.white,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Color.border,
  },
  summaryLabel: {
    fontSize: 12,
    color: Color.textMuted,
  },
  summaryCount: {
    fontSize: 16,
    fontWeight: '700',
    color: Color.textMain,
    marginTop: 2,
  },
  summaryAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: Color.primary,
    marginTop: 2,
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Color.white,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Color.border,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E6F7F3',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  activityInfo: {
    flex: 1,
    marginRight: 10,
  },
  activityTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Color.textMain,
  },
  activityMeta: {
    fontSize: 12,
    color: Color.textMuted,
    marginTop: 2,
  },
  activityDate: {
    fontSize: 11,
    color: Color.textMuted,
    marginTop: 2,
  },
  activityAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: Color.textMain,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    color: Color.textMuted,
    textAlign: 'center',
  },
});
