import { Color } from '@/src/constants/color';
import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

interface ShimmerBoxProps {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Reusable shimmer placeholder block using Reanimated.
 * Renders a soft neutral base with a smooth left-to-right highlight sweep.
 */
export function ShimmerBox({
  width = '100%',
  height,
  borderRadius = 8,
  style,
}: ShimmerBoxProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, {
        duration: 1200,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      false
    );
  }, [progress]);

  const shimmerStyle = useAnimatedStyle(() => {
    const translateX = interpolate(progress.value, [0, 1], [-180, 260]);
    const opacity = interpolate(progress.value, [0, 0.5, 1], [0.25, 0.7, 0.25]);
    return {
      transform: [{ translateX }],
      opacity,
    };
  });

  return (
    <View
      style={[
        styles.shimmerBase,
        {
          width,
          height,
          borderRadius,
        },
        style,
      ]}
    >
      <Animated.View style={[styles.shimmerHighlightWrap, shimmerStyle]}>
        <View style={styles.shimmerHighlightOuter} />
        <View style={styles.shimmerHighlightInner} />
        <View style={styles.shimmerHighlightOuter} />
      </Animated.View>
    </View>
  );
}

/**
 * Splash screen shimmer footer replacing the startup spinner.
 */
export function SplashFooterSkeleton() {
  return (
    <View style={styles.splashFooter}>
      <ShimmerBox width={150} height={10} borderRadius={5} />
      <ShimmerBox width={100} height={8} borderRadius={4} />
    </View>
  );
}

/**
 * Home screen summary card shimmer (used while initial groups/expenses load).
 */
export function HomeSummarySkeleton() {
  return (
    <View style={styles.summaryCard}>
      <View style={styles.splitRow}>
        <View style={styles.balanceBlock}>
          <ShimmerBox width={90} height={14} borderRadius={6} />
          <ShimmerBox width={110} height={22} borderRadius={8} style={{ marginTop: 8 }} />
        </View>
        <View style={styles.verticalDivider} />
        <View style={styles.balanceBlock}>
          <ShimmerBox width={80} height={14} borderRadius={6} />
          <ShimmerBox width={110} height={22} borderRadius={8} style={{ marginTop: 8 }} />
        </View>
      </View>
      <View style={styles.monthlySpendDivider} />
      <View style={styles.monthlySpendRow}>
        <View style={styles.monthlySpendLeft}>
          <ShimmerBox width={34} height={34} borderRadius={10} />
          <View style={{ gap: 6 }}>
            <ShimmerBox width={110} height={13} borderRadius={6} />
            <ShimmerBox width={95} height={10} borderRadius={5} />
          </View>
        </View>
        <ShimmerBox width={74} height={18} borderRadius={6} />
      </View>
    </View>
  );
}

/**
 * Home screen groups list skeleton matching GroupListCard layout.
 */
export function HomeGroupsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <View style={styles.listPadding}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.groupCard}>
          <ShimmerBox width={48} height={48} borderRadius={14} />
          <View style={styles.groupInfo}>
            <ShimmerBox width="65%" height={16} borderRadius={6} />
            <ShimmerBox width="45%" height={12} borderRadius={5} style={{ marginTop: 8 }} />
          </View>
          <View style={styles.groupBalance}>
            <ShimmerBox width={64} height={11} borderRadius={5} />
            <ShimmerBox width={54} height={15} borderRadius={6} style={{ marginTop: 6 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * GroupDetail header skeleton for group title, net balance badge, and balances preview.
 */
export function GroupDetailHeaderSkeleton() {
  return (
    <View style={styles.groupDetailHeaderWrap}>
      {/* Group Info */}
      <View style={styles.groupInfoBox}>
        <ShimmerBox width="58%" height={24} borderRadius={8} />
        <ShimmerBox width={90} height={13} borderRadius={6} style={{ marginTop: 8 }} />
        <ShimmerBox width={120} height={32} borderRadius={8} style={{ marginTop: 12 }} />
      </View>

      {/* Overall Balance Status Pill */}
      <View style={styles.balanceStatusBox}>
        <ShimmerBox width={190} height={38} borderRadius={20} />
      </View>

      {/* Balances Preview Card */}
      <View style={styles.balancesSection}>
        <ShimmerBox width={80} height={16} borderRadius={6} style={{ marginBottom: 12 }} />
        <View style={styles.previewContainer}>
          {[0, 1].map((idx) => (
            <View
              key={idx}
              style={[styles.previewRow, idx === 0 && styles.previewRowBorder]}
            >
              <ShimmerBox width={38} height={38} borderRadius={19} />
              <View style={{ flex: 1, marginLeft: 12, gap: 6 }}>
                <ShimmerBox width="50%" height={14} borderRadius={6} />
                <ShimmerBox width="32%" height={11} borderRadius={5} />
              </View>
              <ShimmerBox width={64} height={16} borderRadius={6} />
            </View>
          ))}
        </View>
      </View>

      {/* Expenses Header */}
      <View style={styles.expensesHeaderRow}>
        <ShimmerBox width={85} height={16} borderRadius={6} />
        <ShimmerBox width={70} height={13} borderRadius={5} />
      </View>
    </View>
  );
}

/**
 * GroupDetail expense rows skeleton.
 */
export function GroupExpensesSkeleton({ count = 5 }: { count?: number }) {
  return (
    <View style={styles.expensesListWrap}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.expenseRow}>
          <ShimmerBox width={44} height={44} borderRadius={12} />
          <View style={styles.expenseInfo}>
            <ShimmerBox width="68%" height={15} borderRadius={6} />
            <ShimmerBox width="52%" height={12} borderRadius={5} style={{ marginTop: 8 }} />
          </View>
          <View style={styles.expenseRight}>
            <ShimmerBox width={54} height={11} borderRadius={5} />
            <ShimmerBox width={60} height={15} borderRadius={6} style={{ marginTop: 6 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * GroupBalancesScreen skeleton.
 */
export function GroupBalancesSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.balancesScreenWrap}>
      <View style={styles.balancesSummaryCard}>
        <ShimmerBox width={140} height={13} borderRadius={6} />
        <ShimmerBox width={160} height={26} borderRadius={8} style={{ marginTop: 10 }} />
        <ShimmerBox width={190} height={12} borderRadius={6} style={{ marginTop: 8 }} />
      </View>

      <ShimmerBox width={150} height={16} borderRadius={6} style={{ marginBottom: 12 }} />

      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.transferCard}>
          <ShimmerBox width={40} height={40} borderRadius={20} />
          <View style={{ flex: 1, marginLeft: 12, gap: 7 }}>
            <ShimmerBox width="62%" height={14} borderRadius={6} />
            <ShimmerBox width="40%" height={12} borderRadius={5} />
          </View>
          <ShimmerBox width={72} height={32} borderRadius={10} />
        </View>
      ))}
    </View>
  );
}

/**
 * ExpenseDetail screen skeleton.
 */
export function ExpenseDetailSkeleton() {
  return (
    <View style={styles.expenseDetailWrap}>
      <View style={styles.detailHeader}>
        <ShimmerBox width={40} height={40} borderRadius={20} />
        <ShimmerBox width={130} height={18} borderRadius={6} />
        <ShimmerBox width={40} height={40} borderRadius={20} />
      </View>

      <View style={styles.detailHeroCard}>
        <ShimmerBox width={56} height={56} borderRadius={16} />
        <ShimmerBox width="60%" height={20} borderRadius={8} style={{ marginTop: 14 }} />
        <ShimmerBox width={130} height={32} borderRadius={8} style={{ marginTop: 10 }} />
        <ShimmerBox width={170} height={13} borderRadius={6} style={{ marginTop: 10 }} />
      </View>

      <View style={styles.detailSectionCard}>
        <ShimmerBox width={120} height={15} borderRadius={6} style={{ marginBottom: 14 }} />
        {[0, 1, 2].map((idx) => (
          <View key={idx} style={styles.detailSplitRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <ShimmerBox width={36} height={36} borderRadius={18} />
              <ShimmerBox width={110} height={14} borderRadius={6} />
            </View>
            <ShimmerBox width={68} height={15} borderRadius={6} />
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * Search / Activity tab skeleton.
 */
export function SearchActivitySkeleton({ count = 5 }: { count?: number }) {
  return (
    <View style={styles.searchWrap}>
      <View style={styles.searchSummaryCard}>
        <View style={{ gap: 6 }}>
          <ShimmerBox width={90} height={12} borderRadius={5} />
          <ShimmerBox width={65} height={18} borderRadius={6} />
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <ShimmerBox width={85} height={12} borderRadius={5} />
          <ShimmerBox width={95} height={20} borderRadius={6} />
        </View>
      </View>

      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.expenseRow}>
          <ShimmerBox width={44} height={44} borderRadius={12} />
          <View style={styles.expenseInfo}>
            <ShimmerBox width="64%" height={15} borderRadius={6} />
            <ShimmerBox width="48%" height={12} borderRadius={5} style={{ marginTop: 8 }} />
          </View>
          <ShimmerBox width={64} height={16} borderRadius={6} />
        </View>
      ))}
    </View>
  );
}

/**
 * Friends list skeleton (used in Friends tab, AddGroupMembers, and Home modal).
 */
export function FriendsListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={{ gap: 10, paddingVertical: 4 }}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.friendRow}>
          <ShimmerBox width={40} height={40} borderRadius={20} />
          <View style={{ flex: 1, marginLeft: 12, gap: 6 }}>
            <ShimmerBox width="52%" height={14} borderRadius={6} />
            <ShimmerBox width="68%" height={11} borderRadius={5} />
          </View>
          <ShimmerBox width={66} height={26} borderRadius={13} />
        </View>
      ))}
    </View>
  );
}

/**
 * Balances tab (Category.tsx) skeleton.
 */
export function BalancesTabSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.balancesTabWrap}>
      <View style={styles.statRow}>
        <View style={styles.statCard}>
          <ShimmerBox width={85} height={12} borderRadius={5} />
          <ShimmerBox width={100} height={22} borderRadius={7} style={{ marginTop: 8 }} />
        </View>
        <View style={styles.statCard}>
          <ShimmerBox width={70} height={12} borderRadius={5} />
          <ShimmerBox width={100} height={22} borderRadius={7} style={{ marginTop: 8 }} />
        </View>
      </View>

      <ShimmerBox width={160} height={15} borderRadius={6} style={{ marginBottom: 12, marginTop: 8 }} />

      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.balanceListItem}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <ShimmerBox width={38} height={38} borderRadius={12} />
            <View style={{ gap: 6 }}>
              <ShimmerBox width={120} height={14} borderRadius={6} />
              <ShimmerBox width={80} height={11} borderRadius={5} />
            </View>
          </View>
          <ShimmerBox width={70} height={16} borderRadius={6} />
        </View>
      ))}
    </View>
  );
}

/**
 * Profile card skeleton when profile is loading and no cached user exists.
 */
export function ProfileCardSkeleton() {
  return (
    <View style={styles.profileCard}>
      <ShimmerBox width={80} height={80} borderRadius={40} />
      <ShimmerBox width={140} height={18} borderRadius={6} style={{ marginTop: 14 }} />
      <ShimmerBox width={120} height={13} borderRadius={5} style={{ marginTop: 8 }} />
      <ShimmerBox width={170} height={12} borderRadius={5} style={{ marginTop: 6 }} />
      <ShimmerBox width={110} height={34} borderRadius={17} style={{ marginTop: 14 }} />
    </View>
  );
}

export function AddExpenseSkeleton() {
  return (
    <View style={{ padding: 20, gap: 16 }}>
      <ShimmerBox width="60%" height={20} borderRadius={6} />
      <ShimmerBox width="100%" height={52} borderRadius={12} />
      <ShimmerBox width="45%" height={16} borderRadius={6} />
      <ShimmerBox width="100%" height={56} borderRadius={12} />
      <ShimmerBox width="50%" height={16} borderRadius={6} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <ShimmerBox width={90} height={38} borderRadius={19} />
        <ShimmerBox width={90} height={38} borderRadius={19} />
        <ShimmerBox width={90} height={38} borderRadius={19} />
      </View>
      <ShimmerBox width="100%" height={50} borderRadius={14} style={{ marginTop: 8 }} />
    </View>
  );
}

export function CreateGroupSkeleton() {
  return (
    <View style={{ paddingVertical: 12, gap: 14 }}>
      <ShimmerBox width="50%" height={16} borderRadius={6} />
      <ShimmerBox width="100%" height={48} borderRadius={12} />
      <ShimmerBox width="40%" height={16} borderRadius={6} />
      <ShimmerBox width="100%" height={48} borderRadius={12} />
      <ShimmerBox width="100%" height={48} borderRadius={14} style={{ marginTop: 6 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  shimmerBase: {
    backgroundColor: '#E6ECF2',
    overflow: 'hidden',
  },
  shimmerHighlightWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 110,
    flexDirection: 'row',
  },
  shimmerHighlightOuter: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  shimmerHighlightInner: {
    flex: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
  },
  splashFooter: {
    alignItems: 'center',
    gap: 8,
  },
  summaryCard: {
    backgroundColor: Color.white,
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 14,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  balanceBlock: {
    flex: 1,
    alignItems: 'center',
  },
  verticalDivider: {
    width: 1,
    height: 44,
    backgroundColor: Color.borderLight,
  },
  monthlySpendDivider: {
    height: 1,
    backgroundColor: Color.borderLight,
    marginVertical: 14,
  },
  monthlySpendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthlySpendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  listPadding: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 24,
  },
  groupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Color.white,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  groupInfo: {
    flex: 1,
    marginLeft: 14,
  },
  groupBalance: {
    alignItems: 'flex-end',
  },
  groupDetailHeaderWrap: {
    paddingHorizontal: 16,
  },
  groupInfoBox: {
    paddingTop: 8,
    paddingBottom: 14,
  },
  balanceStatusBox: {
    marginBottom: 16,
  },
  balancesSection: {
    marginBottom: 18,
  },
  previewContainer: {
    backgroundColor: Color.white,
    borderRadius: 16,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  previewRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Color.borderLight,
  },
  expensesHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  expensesListWrap: {
    paddingHorizontal: 16,
  },
  expenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Color.white,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  expenseInfo: {
    flex: 1,
    marginLeft: 12,
  },
  expenseRight: {
    alignItems: 'flex-end',
  },
  balancesScreenWrap: {
    padding: 16,
  },
  balancesSummaryCard: {
    backgroundColor: Color.white,
    borderRadius: 18,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  transferCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Color.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  expenseDetailWrap: {
    flex: 1,
    backgroundColor: Color.background,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  detailHeroCard: {
    backgroundColor: Color.white,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  detailSectionCard: {
    backgroundColor: Color.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  detailSplitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  searchSummaryCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Color.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  balancesTabWrap: {
    paddingHorizontal: 16,
  },
  statRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: Color.white,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  balanceListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Color.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
  profileCard: {
    backgroundColor: Color.white,
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Color.borderLight,
  },
});
