import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { DiscoveryPostDto } from '@nxtopp/shared';
import { colors } from '../theme/colors';
import { VerifiedBadge } from './VerifiedBadge';
import { format } from 'date-fns';

interface DiscoveryCardProps {
  post: DiscoveryPostDto;
  onPress: () => void;
  onSave?: () => void;
  isSaved?: boolean;
}

export const DiscoveryCard: React.FC<DiscoveryCardProps> = ({ post, onPress, onSave, isSaved }) => {
  const formattedDeadline = post.deadline
    ? format(new Date(post.deadline), 'dd MMM yyyy')
    : 'Ongoing / Rolling';

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.header}>
        <View style={styles.badgeGroup}>
          <View style={styles.typeBadge}>
            <Text style={styles.typeText}>{post.type.replace('_', ' ')}</Text>
          </View>
          {post.mode && (
            <View style={styles.modeBadge}>
              <Text style={styles.modeText}>{post.mode}</Text>
            </View>
          )}
        </View>
        {post.status === 'APPROVED' && (
          <VerifiedBadge ambassadorName={post.verification?.ambassador?.name} size="sm" />
        )}
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {post.title}
      </Text>

      <Text style={styles.organizer} numberOfLines={1}>
        by {post.organizer}
      </Text>

      <Text style={styles.description} numberOfLines={2}>
        {post.description}
      </Text>

      <View style={styles.footer}>
        <View style={styles.metaItem}>
          <Text style={styles.metaLabel}>Deadline:</Text>
          <Text style={styles.metaValue}>{formattedDeadline}</Text>
        </View>

        {onSave && (
          <TouchableOpacity style={styles.saveBtn} onPress={onSave}>
            <Text style={[styles.saveIcon, isSaved && styles.saveIconActive]}>
              {isSaved ? '★ Saved' : '☆ Save'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardBg,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  badgeGroup: {
    flexDirection: 'row',
    gap: 6
  },
  typeBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  typeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
    textTransform: 'uppercase'
  },
  modeBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  modeText: {
    fontSize: 11,
    color: '#4B5563',
    fontWeight: '600'
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 22,
    marginBottom: 4
  },
  organizer: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.teal,
    marginBottom: 8
  },
  description: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 12
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  metaLabel: {
    fontSize: 12,
    color: colors.textMuted
  },
  metaValue: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary
  },
  saveBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  saveIcon: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.slateDark
  },
  saveIconActive: {
    color: '#D97706',
    fontWeight: '700'
  }
});

