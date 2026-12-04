import { useLocalSearchParams } from 'expo-router';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Download, Share2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button, Card } from '@/components/ui/controls';
import { EmptyState, Screen, ScreenHeader } from '@/components/ui/Screen';
import { Txt } from '@/components/ui/Txt';
import { radius, shadow } from '@/constants/theme';
import { useApp, useTheme } from '@/context/app';
import { getDesign, type DesignRecord } from '@/db/designs';
import { saveExport, toUri } from '@/lib/files';
import { DesignFrame } from '@/scrapbook/CanvasView';
import { RenderHost, type RenderHostHandle } from '@/scrapbook/RenderHost';
import { exportFormats, formatById, type ExportFormat } from '@/scrapbook/schema';

type Busy = 'save' | 'share' | null;

function actualSize(uri: string) {
  return new Promise<{ w: number; h: number } | null>((resolve) => Image.getSize(uri, (w, h) => resolve({ w, h }), () => resolve(null)));
}

export default function ExportScreen() {
  const t = useTheme();
  const { prefs, setPrefs } = useApp();
  const { width, height } = useWindowDimensions();
  const { designId } = useLocalSearchParams<{ designId: string }>();
  const [record, setRecord] = useState<DesignRecord | null>(null);
  const [missing, setMissing] = useState(false);
  const [format, setFormat] = useState<ExportFormat>(formatById(prefs.exportFormat));
  const [type, setType] = useState<'png' | 'jpg'>(prefs.exportType);
  const [busy, setBusy] = useState<Busy>(null);
  const [note, setNote] = useState<string | null>(null);
  const host = useRef<RenderHostHandle>(null);

  useEffect(() => {
    let alive = true;
    getDesign(Number(designId))
      .then((r) => {
        if (!alive) return;
        if (r) setRecord(r);
        else setMissing(true);
      })
      .catch(() => alive && setMissing(true));
    return () => {
      alive = false;
    };
  }, [designId]);

  const pickFormat = (f: ExportFormat) => {
    setFormat(f);
    setPrefs({ exportFormat: f.id });
    setNote(null);
  };
  const pickType = (v: 'png' | 'jpg') => {
    setType(v);
    setPrefs({ exportType: v });
    setNote(null);
  };

  /** Renders at the exact output size, stores it in /exports and validates the result. */
  const render = async () => {
    if (!record) throw new Error('No design');
    const tmp = await host.current!.render(record.design, { width: format.width, height: format.height, format: type, quality: 0.95 });
    const stored = await saveExport(tmp, `d${record.id}-${format.id}.${type}`);
    const uri = toUri(stored)!;
    const size = await actualSize(uri);
    const off = size ? Math.max(Math.abs(size.w - format.width), Math.abs(size.h - format.height)) : 0;
    return { uri, size, off };
  };

  const saveToGallery = async () => {
    if (!record || busy) return;
    setBusy('save');
    setNote(null);
    try {
      const perm = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
      if (!perm.granted) {
        Alert.alert('Gallery access is off', 'Allow Pocket Journal to save photos in your phone’s Settings, or use Share instead.');
        return;
      }
      const { uri, size, off } = await render();
      await MediaLibrary.Asset.create(uri);
      setNote(`Saved to your gallery${size ? ` at ${size.w} × ${size.h}` : ''}.${off > 2 ? ` Note: your device produced a slightly different size than the ${format.width} × ${format.height} requested.` : ''}`);
    } catch {
      Alert.alert('Could not save', 'The image could not be rendered or saved. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    if (!record || busy) return;
    setBusy('share');
    setNote(null);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Sharing is not available', 'You can still save the image to your gallery.');
        return;
      }
      const { uri, size, off } = await render();
      if (off > 2 && size) setNote(`Rendered at ${size.w} × ${size.h} (requested ${format.width} × ${format.height}).`);
      await Sharing.shareAsync(uri, {
        mimeType: type === 'png' ? 'image/png' : 'image/jpeg',
        UTI: type === 'png' ? 'public.png' : 'public.jpeg',
        dialogTitle: 'Share your scrapbook',
      });
    } catch {
      Alert.alert('Could not share', 'The image could not be rendered or shared. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  if (missing) {
    return (
      <Screen header={<ScreenHeader back title="Export" />}>
        <EmptyState title="Design not found" body="It may have been deleted." />
      </Screen>
    );
  }

  const maxW = width - 40;
  const maxH = Math.max(220, height * 0.4);
  const scale = Math.min(maxW / format.width, maxH / format.height);

  return (
    <Screen header={<ScreenHeader back kicker="Preview & export" title="Share your page" />}>
      <View style={styles.previewWrap}>
        {record ? (
          <View style={[{ width: format.width * scale, height: format.height * scale, borderRadius: 3, overflow: 'hidden' }, shadow]}>
            <DesignFrame design={record.design} frameW={format.width} frameH={format.height} pxPerUnit={scale} mode="export" />
          </View>
        ) : null}
      </View>
      <Txt v="small" tone="faint" style={{ textAlign: 'center', marginTop: 8 }}>
        {format.width} × {format.height} px · {type === 'png' ? 'PNG' : 'JPEG'}
      </Txt>

      <Txt v="kicker" tone="soft" style={{ marginTop: 20, marginBottom: 8 }}>
        Format
      </Txt>
      <View style={styles.formats}>
        {exportFormats.map((f) => {
          const on = f.id === format.id;
          return (
            <Pressable
              key={f.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${f.label}, ${f.width} by ${f.height}, for ${f.hint}`}
              onPress={() => pickFormat(f)}
              style={[styles.format, { backgroundColor: on ? t.accentSoft : t.surface, borderColor: on ? t.accent : t.line }]}>
              <Txt v="bodyStrong">{f.label}</Txt>
              <Txt v="small" tone="soft">
                {f.width} × {f.height}
              </Txt>
              <Txt v="small" tone="faint">
                {f.hint}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      <Txt v="kicker" tone="soft" style={{ marginTop: 18, marginBottom: 8 }}>
        File type
      </Txt>
      <View style={[styles.segment, { backgroundColor: t.bgDeep }]}>
        {(['png', 'jpg'] as const).map((v) => (
          <Pressable
            key={v}
            accessibilityRole="button"
            accessibilityState={{ selected: type === v }}
            accessibilityLabel={v === 'png' ? 'PNG, sharpest' : 'JPEG, smaller file'}
            onPress={() => pickType(v)}
            style={[styles.segItem, type === v && { backgroundColor: t.surface }, type === v && shadow]}>
            <Txt v="bodyStrong">{v === 'png' ? 'PNG' : 'JPEG'}</Txt>
            <Txt v="small" tone="faint">
              {v === 'png' ? 'sharpest' : 'smaller file'}
            </Txt>
          </Pressable>
        ))}
      </View>

      <View style={{ gap: 10, marginTop: 22 }}>
        <Button label="Save to gallery" icon={Download} full loading={busy === 'save'} disabled={!record || busy === 'share'} onPress={saveToGallery} />
        <Button label="Share…" icon={Share2} variant="soft" full loading={busy === 'share'} disabled={!record || busy === 'save'} onPress={share} />
      </View>

      <Card style={{ marginTop: 16, gap: 4 }}>
        <Txt v="bodyStrong">Sharing to Instagram, Facebook or X</Txt>
        <Txt v="small" tone="soft">
          Share opens your phone’s own share menu. Pick Instagram, Facebook, X or any other app that appears there. Not every app accepts images from a share menu, and that depends on the app. You can always save to your gallery and post from there.
        </Txt>
      </Card>

      {note ? (
        <Txt v="small" tone="olive" style={{ marginTop: 12, textAlign: 'center' }} accessibilityLiveRegion="polite">
          {note}
        </Txt>
      ) : null}

      <RenderHost ref={host} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  previewWrap: { alignItems: 'center', justifyContent: 'center', paddingTop: 8, minHeight: 200 },
  formats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  format: { width: '48%', flexGrow: 1, borderRadius: radius.md, borderWidth: 1.5, padding: 12, gap: 1, minHeight: 84 },
  segment: { flexDirection: 'row', borderRadius: radius.pill, padding: 4 },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.pill },
});
