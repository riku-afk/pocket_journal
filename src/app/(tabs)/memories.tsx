import { useFocusEffect, useRouter } from 'expo-router';
import { Camera, Plus, Search, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { Button, Chip, IconButton } from '@/components/ui/controls';
import { EmptyState, Screen, ScreenHeader } from '@/components/ui/Screen';
import { PolaroidCard } from '@/components/ui/scrap';
import { Txt } from '@/components/ui/Txt';
import { fonts, moods, radius, TAB_BAR_SPACE } from '@/constants/theme';
import { useTheme } from '@/context/app';
import { listMemories, listTags, type Memory } from '@/db/memories';
import { formatMonthYear } from '@/lib/dates';

type Row = { kind: 'month'; key: string; label: string } | { kind: 'pair'; key: string; items: Memory[]; offset: number };

function buildRows(memories: Memory[]): Row[] {
  const rows: Row[] = [];
  let current = '';
  let bucket: Memory[] = [];
  let offset = 0;
  const flush = () => {
    for (let i = 0; i < bucket.length; i += 2) {
      rows.push({ kind: 'pair', key: `p-${bucket[i].id}`, items: bucket.slice(i, i + 2), offset: offset + i });
    }
    offset += bucket.length;
    bucket = [];
  };
  for (const m of memories) {
    const label = formatMonthYear(m.memoryDate);
    if (label !== current) {
      flush();
      current = label;
      rows.push({ kind: 'month', key: `m-${label}`, label });
    }
    bucket.push(m);
  }
  flush();
  return rows;
}

export default function MemoriesScreen() {
  const t = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [mood, setMood] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [tags, setTags] = useState<{ name: string; count: number }[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query), 220);
    return () => clearTimeout(id);
  }, [query]);

  // Reload when the tab regains focus (a memory may have been added, edited or deleted).
  useFocusEffect(useCallback(() => setTick((n) => n + 1), []));

  useEffect(() => {
    let alive = true;
    (async () => {
      const [list, tagList] = await Promise.all([listMemories({ search: debounced, mood, tag }), listTags()]);
      if (!alive) return;
      setMemories(list);
      setTags(tagList);
      setLoaded(true);
    })().catch(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
  }, [debounced, mood, tag, tick]);

  const rows = useMemo(() => buildRows(memories), [memories]);
  const cardWidth = Math.floor((width - 20 * 2 - 18) / 2);
  const filtering = !!(debounced.trim() || mood || tag);

  const header = (
    <View style={{ gap: 12, paddingBottom: 8 }}>
      <View style={[styles.search, { backgroundColor: t.surface, borderColor: t.line }]}>
        <Search size={18} color={t.inkFaint} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search titles, notes and tags"
          placeholderTextColor={t.inkFaint}
          returnKeyType="search"
          style={[styles.searchInput, { color: t.ink }]}
          accessibilityLabel="Search memories"
        />
        {query ? <IconButton icon={X} label="Clear search" size={30} tone="plain" onPress={() => setQuery('')} /> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={styles.chips}>
        {moods.map((m) => (
          <Chip key={m.id} label={m.label} leading={m.emoji} selected={mood === m.id} onPress={() => setMood(mood === m.id ? null : m.id)} />
        ))}
      </ScrollView>
      {tags.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={styles.chips}>
          {tags.map((tg) => (
            <Chip key={tg.name} label={`#${tg.name}`} selected={tag?.toLowerCase() === tg.name.toLowerCase()} onPress={() => setTag(tag === tg.name ? null : tg.name)} />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );

  return (
    <Screen
      scroll={false}
      header={
        <ScreenHeader
          kicker="The albums"
          title="Memories"
          right={<IconButton icon={Plus} label="Add a memory" tone="accent" onPress={() => router.push('/memory/form')} />}
        />
      }>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: TAB_BAR_SPACE + 12 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          loaded ? (
            filtering ? (
              <EmptyState
                title="Nothing matches"
                body="Try a different word, mood or tag."
                action={
                  <Button
                    label="Clear filters"
                    variant="soft"
                    onPress={() => {
                      setQuery('');
                      setMood(null);
                      setTag(null);
                    }}
                  />
                }
              />
            ) : (
              <EmptyState
                art={<Camera size={44} color={t.accent} />}
                title="No memories yet"
                body="Your album is a blank page. Add a photo and a few words to begin."
                action={<Button label="Add a memory" icon={Plus} onPress={() => router.push('/memory/form')} />}
              />
            )
          ) : undefined
        }
        renderItem={({ item }) =>
          item.kind === 'month' ? (
            <View style={styles.month}>
              <Txt v="handBig" tone="soft" style={{ fontSize: 30 }} accessibilityRole="header">
                {item.label}
              </Txt>
              <View style={[styles.rule, { backgroundColor: t.line }]} />
            </View>
          ) : (
            <View style={styles.pair}>
              {item.items.map((m, i) => (
                <View key={m.id} style={{ marginTop: (item.offset + i) % 2 === 0 ? 0 : 10 }}>
                  <PolaroidCard
                    memory={m}
                    width={cardWidth}
                    rotate={(item.offset + i) % 3 === 0 ? -1.6 : (item.offset + i) % 3 === 1 ? 1.4 : -0.6}
                    tape={i === 0 ? 'rgba(221,166,160,0.75)' : 'rgba(243,227,179,0.85)'}
                    onPress={() => router.push({ pathname: '/memory/[id]', params: { id: String(m.id) } })}
                  />
                </View>
              ))}
            </View>
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 14, minHeight: 46 },
  searchInput: { flex: 1, fontFamily: fonts.sans, fontSize: 15, paddingVertical: 8 },
  chips: { paddingHorizontal: 20, gap: 8 },
  month: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, marginBottom: 14 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
  pair: { flexDirection: 'row', gap: 18, marginBottom: 20 },
});
