import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { Txt } from '@/components/ui/Txt';
import { getMemory } from '@/db/memories';
import { TemplatePreview } from '@/scrapbook/TemplatePreview';
import { allTemplates } from '@/scrapbook/templates';

/** Template picker. Choosing a template opens the editor with it applied. */
export default function NewDesignScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { memoryId } = useLocalSearchParams<{ memoryId?: string }>();
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    if (!memoryId) return;
    getMemory(Number(memoryId))
      .then((m) => setPhoto(m?.photoUri ?? null))
      .catch(() => {});
  }, [memoryId]);

  const cardW = Math.floor((width - 40 - 16) / 2);

  return (
    <Screen header={<ScreenHeader back kicker="New scrapbook" title="Choose a template" />}>
      <Txt tone="soft" style={{ marginBottom: 16 }}>
        {memoryId ? 'Your memory photo will be placed in the template. ' : ''}You can change everything once you’re in the editor.
      </Txt>
      <View style={styles.grid}>
        {allTemplates.map((tpl) => (
          <Pressable
            key={tpl.id}
            accessibilityRole="button"
            accessibilityLabel={`${tpl.name}. ${tpl.blurb}`}
            style={({ pressed }) => [{ width: cardW, gap: 8, opacity: pressed ? 0.85 : 1 }]}
            onPress={() =>
              router.replace({
                pathname: '/studio/editor',
                params: { templateId: tpl.id, ...(memoryId ? { memoryId } : {}) },
              })
            }>
            <TemplatePreview templateId={tpl.id} width={cardW} photo={photo} />
            <View>
              <Txt v="title" style={{ fontSize: 16, lineHeight: 21 }}>
                {tpl.name}
              </Txt>
              <Txt v="small" tone="soft" numberOfLines={2}>
                {tpl.blurb}
              </Txt>
            </View>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
});
