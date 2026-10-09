import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator
} from 'react-native';
import { MobileApi } from '../services/api';
import { colors } from '../theme/colors';
import { StudentNavigation } from '../navigation/types';

interface ContributeScreenProps {
  navigation: StudentNavigation;
}

export const ContributeScreen: React.FC<ContributeScreenProps> = ({ navigation }) => {
  const [title, setTitle] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [type, setType] = useState('HACKATHON');
  const [sourceUrl, setSourceUrl] = useState('');
  const [location, setLocation] = useState('');
  const [mode, setMode] = useState('ONLINE');
  const [deadline, setDeadline] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!title.trim() || !organizer.trim() || !sourceUrl.trim() || !description.trim()) {
      Alert.alert('Required Fields', 'Please fill in Title, Organizer, Source URL, and Description.');
      return;
    }

    setSubmitting(true);
    setDuplicateWarning(null);

    try {
      const payload: any = {
        title: title.trim(),
        organizer: organizer.trim(),
        type,
        sourceUrl: sourceUrl.trim(),
        location: location.trim() || undefined,
        mode,
        description: description.trim(),
        eligibility: eligibility.trim() || undefined,
        tags: tags ? tags.split(',').map((t) => t.trim()).filter(Boolean) : []
      };

      if (deadline.trim()) {
        payload.deadline = new Date(deadline.trim()).toISOString();
      }

      const res = await MobileApi.submitPost(payload);

      if (res.duplicateWarning?.hasDuplicateWarning) {
        setDuplicateWarning(res.duplicateWarning.warningMessage);
      }

      if (res.success) {
        Alert.alert(
          'Submitted for Review! 🎉',
          'Your opportunity has been queued for Campus Ambassador verification. You can track its status under My Contributions.',
          [
            {
              text: 'View My Submissions',
              onPress: () => navigation.navigate('Contributions')
            },
            {
              text: 'OK',
              onPress: () => {
                setTitle('');
                setOrganizer('');
                setSourceUrl('');
                setDescription('');
                setEligibility('');
                setDeadline('');
                setTags('');
                setDuplicateWarning(null);
              }
            }
          ]
        );
      } else {
        Alert.alert('Submission Error', res.error?.message || 'Could not submit opportunity.');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Network error occurred during submission.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Contribute a Discovery</Text>
        <Text style={styles.headerSubtitle}>
          Found an exciting hackathon, fellowship, grant, or internship? Share it with the student community.
        </Text>
      </View>

      {duplicateWarning && (
        <View style={styles.warningBox}>
          <Text style={styles.warningTitle}>⚠️ Duplicate Candidate Warning</Text>
          <Text style={styles.warningText}>{duplicateWarning}</Text>
        </View>
      )}

      <View style={styles.form}>
        <View style={styles.field}>
          <Text style={styles.label}>Opportunity Title *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Google Summer of Code 2026"
            placeholderTextColor="#94A3B8"
            value={title}
            onChangeText={setTitle}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Organizing Entity / Company *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Google Open Source"
            placeholderTextColor="#94A3B8"
            value={organizer}
            onChangeText={setOrganizer}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Opportunity Type</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeRow}>
            {['HACKATHON', 'FELLOWSHIP', 'RESEARCH_GRANT', 'INTERNSHIP', 'WORKSHOP', 'CONFERENCE', 'SCHOLARSHIP'].map(
              (t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.typePill, type === t && styles.typePillActive]}
                  onPress={() => setType(t)}
                >
                  <Text style={[styles.typePillText, type === t && styles.typePillTextActive]}>
                    {t.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              )
            )}
          </ScrollView>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Official Primary Source URL *</Text>
          <TextInput
            style={styles.input}
            placeholder="https://..."
            placeholderTextColor="#94A3B8"
            autoCapitalize="none"
            keyboardType="url"
            value={sourceUrl}
            onChangeText={setSourceUrl}
          />
        </View>

        <View style={styles.row}>
          <View style={[styles.field, { flex: 1, marginRight: 8 }]}>
            <Text style={styles.label}>Mode</Text>
            <View style={styles.modeRow}>
              {['ONLINE', 'IN_PERSON', 'HYBRID'].map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[styles.modeBtn, mode === m && styles.modeBtnActive]}
                  onPress={() => setMode(m)}
                >
                  <Text style={[styles.modeBtnText, mode === m && styles.modeBtnTextActive]}>
                    {m === 'IN_PERSON' ? 'In-Person' : m}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Application Deadline (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.input}
            placeholder="2026-12-31"
            placeholderTextColor="#94A3B8"
            value={deadline}
            onChangeText={setDeadline}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Eligibility Criteria</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Open to enrolled undergraduate STEM students"
            placeholderTextColor="#94A3B8"
            value={eligibility}
            onChangeText={setEligibility}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Description & Key Information *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Provide key details, perks, stipend, tracks, and format..."
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={5}
            value={description}
            onChangeText={setDescription}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Tags (comma-separated)</Text>
          <TextInput
            style={styles.input}
            placeholder="AI, Python, Hackathon, Open Source"
            placeholderTextColor="#94A3B8"
            value={tags}
            onChangeText={setTags}
          />
        </View>

        <TouchableOpacity
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color={colors.navyDark} />
          ) : (
            <Text style={styles.submitBtnText}>Submit for Verification</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC'
  },
  header: {
    backgroundColor: colors.navy,
    paddingTop: 48,
    paddingHorizontal: 20,
    paddingBottom: 24
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.white,
    marginBottom: 6
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 18
  },
  warningBox: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    margin: 16,
    padding: 14,
    borderRadius: 8
  },
  warningTitle: {
    color: '#92400E',
    fontWeight: '700',
    fontSize: 13,
    marginBottom: 4
  },
  warningText: {
    color: '#78350F',
    fontSize: 12,
    lineHeight: 16
  },
  form: {
    padding: 16
  },
  field: {
    marginBottom: 16
  },
  row: {
    flexDirection: 'row'
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 6
  },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    color: colors.textPrimary
  },
  textArea: {
    height: 100,
    paddingTop: 10,
    textAlignVertical: 'top'
  },
  typeRow: {
    flexDirection: 'row',
    marginTop: 4
  },
  typePill: {
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.border
  },
  typePillActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy
  },
  typePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.slateDark
  },
  typePillTextActive: {
    color: colors.white
  },
  modeRow: {
    flexDirection: 'row',
    gap: 6
  },
  modeBtn: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center'
  },
  modeBtnActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#3B82F6'
  },
  modeBtnText: {
    fontSize: 12,
    color: colors.slateDark,
    fontWeight: '600'
  },
  modeBtnTextActive: {
    color: '#2563EB',
    fontWeight: '700'
  },
  submitBtn: {
    backgroundColor: colors.teal,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 32
  },
  submitBtnDisabled: {
    opacity: 0.6
  },
  submitBtnText: {
    color: colors.navyDark,
    fontWeight: '700',
    fontSize: 15
  }
});

