import { useFocusEffect, useRouter } from 'expo-router';
import { Download, Plus, Sparkles, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button, Card, IconButton } from '@/components/ui/controls';
import { EmptyState, Screen, ScreenHeader, SectionTitle } from '@/components/ui/Screen';
import { MemoryPhoto } from '@/components/ui/scrap';
import { Txt } from '@/components/ui/Txt';
import { radius, shadow } from '@/constants/theme';
import { useTheme } from '@/context/app';
import { deleteDesign, listDesigns, type DesignRecord } from '@/db/designs';
import { formatShortDate } from '@/lib/dates';
import { TemplatePreview } from '@/scrapbook/TemplatePreview';
import { templates } from '@/scrapbook/templates';

export default function StudioScreen() {
  const t = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [designs, setDesigns] = useState<DesignRecord[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      setDesigns(await listDesigns());
    } finally {
      setLoaded(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const cardW = Math.floor((width - 40 - 14) / 2);

  const confirmDelete = (d: DesignRecord) =>
    Alert.alert('Delete this design?', 'The scrapbook design will be removed. Photos in your memories are not affected.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteDesign(d.id);
          void load();
        },
      },
    ]);

  return (
    <Screen
      tabs
      header={
        <ScreenHeader
          kicker="The studio"
          title="Scrapbook studio"
          right={<IconButton icon={Plus} label="New scrapbook" tone="accent" onPress={() => router.push('/studio/new')} />}
        />
      }>
      <Card style={[styles.hero, { backgroundColor: t.accentSoft, borderColor: t.accentSoft }]}>
        <View style={{ flex: 1, gap: 6 }}>
          <Txt v="handBig" style={{ fontSize: 34, lineHeight: 38 }}>
            Make it a keepsake
          </Txt>
          <Txt tone="soft">Turn any photo into a decorated page, then save it or share it. No other app needed.</Txt>
          <Button label="Start a scrapbook" icon={Sparkles} small onPress={() => router.push('/studio/new')} style={{ alignSelf: 'flex-start', marginTop: 6 }} />
        </View>
      </Card>

      <SectionTitle title="Your designs" />
      {!loaded ? null : designs.length === 0 ? (
        <>
          <EmptyState title="No designs yet" body="Pick a template below, or start with a blank page." />
          <Txt v="kicker" tone="faint" style={{ marginBottom: 8 }}>
            Templates to start from
          </Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
            {templates.map((tpl) => (
              <Pressable
                key={tpl.id}
                accessibilityRole="button"
                accessibilityLabel={`Use template ${tpl.name}`}
                onPress={() => router.push({ pathname: '/studio/editor', params: { templateId: tpl.id } })}>
                <TemplatePreview templateId={tpl.id} width={130} />
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : (
        <View style={styles.grid}>
          {designs.map((d) => (
            <View key={d.id} style={{ width: cardW, gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${d.title || 'Untitled design'}`}
                onPress={() => router.push({ pathname: '/studio/editor', params: { designId: String(d.id) } })}>
                <MemoryPhoto
                  path={d.previewUri}
                  contentFit="cover"
                  style={[{ width: cardW, height: cardW * 1.25, borderRadius: radius.sm }, shadow]}
                />
              </Pressable>
              <View style={styles.cardFoot}>
                <View style={{ flex: 1 }}>
                  <Txt v="label" numberOfLines={1}>
                    {d.title || 'Untitled design'}
                  </Txt>
                  <Txt v="small" tone="faint">
                    {formatShortDate(d.updatedAt)}
                  </Txt>
                </View>
                <IconButton icon={Download} label="Export or share" size={34} onPress={() => router.push({ pathname: '/studio/export', params: { designId: String(d.id) } })} />
                <IconButton icon={Trash2} label="Delete design" size={34} tone="plain" onPress={() => confirmDelete(d)} />
              </View>
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
