import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { Pencil, Share2, Sparkles, Trash2, type LucideIcon } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/controls';
import { EmptyState, Screen, ScreenHeader, SectionTitle } from '@/components/ui/Screen';
import { MemoryPhoto, Tape } from '@/components/ui/scrap';
import { Txt } from '@/components/ui/Txt';
import { fonts, moodById, radius, shadow } from '@/constants/theme';
import { useTheme } from '@/context/app';
import { listDesigns, type DesignRecord } from '@/db/designs';
import { deleteMemory, getMemory, type Memory } from '@/db/memories';
import { formatShortDate, formatTime } from '@/lib/dates';
import { fileExists, toUri } from '@/lib/files';

export default function MemoryDetailsScreen() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const memoryId = Number(id);
  const [memory, setMemory] = useState<Memory | null>(null);
  const [designs, setDesigns] = useState<DesignRecord[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const m = await getMemory(memoryId);
        if (!alive) return;
        if (!m) return setState('missing');
        setMemory(m);
        setDesigns(await listDesigns(memoryId));
        if (alive) setState('ready');
      })().catch(() => alive && setState('missing'));
      return () => {
        alive = false;
      };
    }, [memoryId]),
  );

  const remove = () => {
    Alert.alert(
      'Delete this memory?',
      'The original photo and its note will be removed from this phone. Scrapbook designs you made from it are kept.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMemory(memoryId);
              router.back();
            } catch {
              Alert.alert('Could not delete', 'Please try again.');
            }
          },
        },
      ],
    );
  };

  const share = async () => {
    if (!memory) return;
    const uri = toUri(memory.photoUri);
    if (!uri || !fileExists(memory.photoUri)) return Alert.alert('Photo missing', 'The original photo file is no longer on this phone.');
    try {
      if (!(await Sharing.isAvailableAsync())) return Alert.alert('Sharing is not available on this device');
      await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: memory.title || 'Memory' });
    } catch {
      Alert.alert('Could not share', 'Please try again.');
    }
  };

  if (state !== 'ready' || !memory) {
    return (
      <Screen header={<ScreenHeader back title={state === 'missing' ? 'Not found' : ''} />}>
        {state === 'missing' ? <EmptyState title="Memory not found" body="It may have been deleted." /> : null}
      </Screen>
    );
  }

  const mood = moodById(memory.mood);

  return (
    <Screen header={<ScreenHeader back kicker="Memory card" title="A little memory" />}>
      <View style={[styles.card, { backgroundColor: '#FFFDF8' }, shadow]}>
        <MemoryPhoto path={memory.photoUri} style={styles.photo} />
        <View style={{ paddingTop: 14, gap: 6 }}>
          <View style={styles.titleRow}>
            <Txt style={{ fontFamily: fonts.handBold, fontSize: 38, lineHeight: 42, color: '#4E4037', flex: 1 }} accessibilityRole="header">
              {memory.title || 'Untitled'}
            </Txt>
            {mood ? <Chip label={mood.label} leading={mood.emoji} /> : null}
          </View>
          <Txt v="kicker" style={{ color: '#A8917F' }}>
            {formatShortDate(memory.memoryDate)} · {formatTime(memory.memoryDate)}
          </Txt>
        </View>
        <Tape style={{ top: -12, alignSelf: 'center' }} width={96} rotate={-3} />
      </View>

      {memory.caption ? (
        <View style={[styles.note, { backgroundColor: t.accentSoft }]}>
          <Txt v="kicker" tone="soft">
            From my journal
          </Txt>
          <Txt style={{ fontFamily: fonts.hand, fontSize: 23, lineHeight: 28 }}>{memory.caption}</Txt>
        </View>
      ) : null}

      {memory.tags.length > 0 ? (
        <View style={styles.tags}>
          {memory.tags.map((tg) => (
            <Chip key={tg} label={`#${tg}`} onPress={() => router.navigate('/memories')} />
          ))}
        </View>
      ) : null}

      <View style={[styles.actions, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Action icon={Pencil} label="Edit" onPress={() => router.push({ pathname: '/memory/form', params: { id: String(memory.id) } })} />
        <Action
          icon={Sparkles}
          label="Scrapbook"
          onPress={() => router.push({ pathname: '/studio/new', params: { memoryId: String(memory.id) } })}
        />
        <Action icon={Share2} label="Share photo" onPress={share} />
        <Action icon={Trash2} label="Delete" danger onPress={remove} />
      </View>

      <SectionTitle title="Scrapbook versions" />
      {designs.length === 0 ? (
        <Txt tone="soft">
          Decorate this photo in the Scrapbook Studio. Your original stays untouched, and designs are saved separately here.
        </Txt>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 14, paddingBottom: 8 }}>
          {designs.map((d) => (
            <View key={d.id} style={{ width: 150, gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open scrapbook design ${d.title || 'Untitled'}`}
                onPress={() => router.push({ pathname: '/studio/editor', params: { designId: String(d.id) } })}>
                <MemoryPhoto path={d.previewUri} style={[styles.designThumb, shadow]} />
              </Pressable>
              <Txt v="label" numberOfLines={1}>
                {d.title || 'Untitled design'}
              </Txt>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/studio/export', params: { designId: String(d.id) } })}>
                <Txt v="label" tone="accent">
                  Export / share
                </Txt>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

function Action({ icon: Icon, label, onPress, danger }: { icon: LucideIcon; label: string; onPress: () => void; danger?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
      <Icon size={22} color={danger ? t.danger : t.ink} />
      <Txt v="small" tone={danger ? 'danger' : 'ink'} style={{ fontSize: 12 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, padding: 12, paddingBottom: 16, marginTop: 12 },
  photo: { width: '100%', aspectRatio: 1.05, borderRadius: radius.sm },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  note: { borderRadius: radius.lg, padding: 16, marginTop: 18, gap: 4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  actions: { flexDirection: 'row', borderRadius: radius.lg, borderWidth: 1, marginTop: 18, paddingVertical: 6 },
  action: { flex: 1, alignItems: 'center', gap: 5, paddingVertical: 10, minHeight: 56 },
  designThumb: { width: 150, height: 188, borderRadius: radius.sm },
});
