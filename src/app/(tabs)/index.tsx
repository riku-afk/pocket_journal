import { useFocusEffect, useRouter } from 'expo-router';
import { BookHeart, Plus, Sparkles } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card } from '@/components/ui/controls';
import { EmptyState, Screen, SectionTitle } from '@/components/ui/Screen';
import { HomeBackdrop, MemoryPhoto, PolaroidCard } from '@/components/ui/scrap';
import { Txt } from '@/components/ui/Txt';
import { fonts, moods, radius } from '@/constants/theme';
import { useApp } from '@/context/app';
import { countMemories, countMemoriesInMonth, listMemories, listOnThisDay, type Memory } from '@/db/memories';
import { getSetting, setSetting } from '@/db/settings';
import { dayKey, dayOfYear, formatLongDay, formatShortDate, greetingFor } from '@/lib/dates';

const PROMPTS = [
  'What made you smile today?',
  'One small thing you want to remember about today…',
  'Who or what are you grateful for right now?',
  'What did today smell, sound or taste like?',
  'Describe today in three words.',
  'What are you looking forward to?',
  'A tiny win from today:',
  'What would you tell yourself a year from now?',
  'What did you notice that nobody else did?',
  'Something that felt like home today:',
];

export default function HomeScreen() {
  const router = useRouter();
  const { prefs } = useApp();
  const [recent, setRecent] = useState<Memory[]>([]);
  const [onThisDay, setOnThisDay] = useState<Memory[]>([]);
  const [monthCount, setMonthCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const [all, otd, month, count] = await Promise.all([
          listMemories(),
          listOnThisDay(),
          countMemoriesInMonth(),
          countMemories(),
        ]);
        if (!alive) return;
        setRecent(all.slice(0, 8));
        setOnThisDay(otd);
        setMonthCount(month);
        setTotal(count);
        setLoaded(true);
      })().catch(() => alive && setLoaded(true));
      return () => {
        alive = false;
      };
    }, []),
  );

  const now = new Date();
  const name = prefs.name.trim();
  const openMemory = (m: Memory) => router.push({ pathname: '/memory/[id]', params: { id: String(m.id) } });

  return (
    <Screen tabs keyboard backdrop={<HomeBackdrop />} contentStyle={{ paddingTop: 12 }}>
      <View style={styles.greeting}>
        <Txt v="kicker" tone="soft">
          {formatLongDay(now)}
        </Txt>
        <Txt v="handBig" style={{ fontSize: 46, lineHeight: 50 }} accessibilityRole="header">
          {greetingFor(now)}
          {name ? `, ${name}` : ''}
        </Txt>
        <Txt style={{ fontFamily: fonts.serifItalic, fontSize: 15 }} tone="soft">
          Your little place for the things you don’t want to forget.
        </Txt>
      </View>

      <View style={styles.actions}>
        <Button label="Add a memory" icon={Plus} onPress={() => router.push('/memory/form')} style={{ flex: 1 }} />
        <Button label="Studio" icon={Sparkles} variant="olive" onPress={() => router.push('/studio')} />
      </View>

      <View style={styles.stats}>
        <Card style={styles.stat}>
          <Txt v="kicker" tone="faint">
            This month
          </Txt>
          <Txt v="display">{monthCount}</Txt>
          <Txt v="small" tone="soft">
            {monthCount === 1 ? 'memory saved' : 'memories saved'}
          </Txt>
        </Card>
        <Card style={styles.stat}>
          <Txt v="kicker" tone="faint">
            All time
          </Txt>
          <Txt v="display">{total}</Txt>
          <Txt v="small" tone="soft">
            in your journal
          </Txt>
        </Card>
      </View>

      <SectionTitle
        title="Recent memories"
        action={
          recent.length > 0 ? (
            <Button label="View all" variant="ghost" small onPress={() => router.push('/memories')} />
          ) : undefined
        }
      />
      {!loaded ? null : recent.length === 0 ? (
        <Card style={{ alignItems: 'center' }}>
          <EmptyState
            art={<BookHeart size={44} color="#C98583" />}
            title="Your journal is waiting"
            body="Add your first photo and a few words. It stays on this phone, just for you."
            action={<Button label="Add your first memory" icon={Plus} onPress={() => router.push('/memory/form')} />}
          />
        </Card>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -20 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 16, gap: 18 }}>
          {recent.map((m, i) => (
            <PolaroidCard
              key={m.id}
              memory={m}
              width={158}
              rotate={i % 2 === 0 ? -2 : 2.2}
              tape={i % 3 === 0 ? 'rgba(221,166,160,0.8)' : i % 3 === 1 ? 'rgba(146,148,122,0.7)' : 'rgba(243,227,179,0.85)'}
              onPress={() => openMemory(m)}
            />
          ))}
        </ScrollView>
      )}

      <SectionTitle title="On this day" />
      {onThisDay.length > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => openMemory(onThisDay[0])}>
          <Card style={styles.otd}>
            <MemoryPhoto path={onThisDay[0].photoUri} style={styles.otdPhoto} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt v="kicker" tone="accent">
                {formatShortDate(onThisDay[0].memoryDate)}
              </Txt>
              <Txt v="title" numberOfLines={2}>
                {onThisDay[0].title || 'Untitled memory'}
              </Txt>
              {onThisDay[0].caption ? (
                <Txt v="small" tone="soft" numberOfLines={2}>
                  {onThisDay[0].caption}
                </Txt>
              ) : null}
              {onThisDay.length > 1 ? (
                <Txt v="small" tone="faint">
                  +{onThisDay.length - 1} more from this date
                </Txt>
              ) : null}
            </View>
          </Card>
        </Pressable>
      ) : (
        <Card>
          <Txt tone="soft">Nothing from past years on this date yet. Today could be the first one you look back on.</Txt>
        </Card>
      )}

      <SectionTitle title="Today’s reflection" />
      <Reflection date={now} />
    </Screen>
  );
}

function Reflection({ date }: { date: Date }) {
  const key = dayKey(date);
  const prompt = PROMPTS[dayOfYear(date) % PROMPTS.length];
  const [mood, setMood] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [ready, setReady] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([getSetting(`mood:${key}`), getSetting(`reflection:${key}`)]).then(([m, n]) => {
      if (!alive) return;
      setMood(m);
      setNote(n ?? '');
      setReady(true);
    });
    return () => {
      alive = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [key]);

  const onNote = (text: string) => {
    setNote(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void setSetting(`reflection:${key}`, text), 500);
  };
  const onMood = (id: string) => {
    const next = mood === id ? null : id;
    setMood(next);
    void setSetting(`mood:${key}`, next ?? '');
  };

  return (
    <Card style={{ gap: 12 }}>
      <Txt v="hand" tone="soft" style={{ fontSize: 24 }}>
        How are you feeling?
      </Txt>
      <View style={styles.moods}>
        {moods.slice(0, 6).map((m) => (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            accessibilityLabel={m.label}
            accessibilityState={{ selected: mood === m.id }}
            onPress={() => onMood(m.id)}
            style={[styles.mood, mood === m.id && styles.moodOn]}>
            <Txt style={{ fontSize: 22 }}>{m.emoji}</Txt>
            <Txt v="small" style={{ fontSize: 10 }} tone={mood === m.id ? 'ink' : 'faint'}>
              {m.label}
            </Txt>
          </Pressable>
        ))}
      </View>
      <Txt v="small" tone="soft">
        {prompt}
      </Txt>
      <TextInput
        editable={ready}
        value={note}
        onChangeText={onNote}
        placeholder="Write a line or two…"
        placeholderTextColor="#A8917F"
        multiline
        maxLength={400}
        style={styles.note}
        accessibilityLabel="Daily reflection"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  greeting: { gap: 2, paddingTop: 8, paddingBottom: 20, minHeight: 140, justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  stats: { flexDirection: 'row', gap: 12, marginTop: 14 },
  stat: { flex: 1, gap: 2 },
  otd: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  otdPhoto: { width: 84, height: 84, borderRadius: radius.md },
  moods: { flexDirection: 'row', justifyContent: 'space-between' },
  mood: { alignItems: 'center', paddingVertical: 6, paddingHorizontal: 6, borderRadius: radius.md, minWidth: 48, gap: 2, borderWidth: 1.5, borderColor: 'transparent' },
  moodOn: { backgroundColor: 'rgba(201,133,131,0.18)', borderColor: '#C98583' },
  note: {
    minHeight: 72,
    fontFamily: fonts.hand,
    fontSize: 22,
    lineHeight: 26,
    color: '#4E4037',
    backgroundColor: 'rgba(234,215,192,0.4)',
    borderRadius: radius.md,
    padding: 12,
    textAlignVertical: 'top',
  },
});
