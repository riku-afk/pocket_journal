import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Check, Download, Lock, Trash2, Upload } from 'lucide-react-native';
import { useCallback, useState, type ReactNode } from 'react';
import { Alert, Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Chip } from '@/components/ui/controls';
import { Screen, ScreenHeader, SectionTitle } from '@/components/ui/Screen';
import { Txt } from '@/components/ui/Txt';
import { fonts, radius, themes, type AppThemeId } from '@/constants/theme';
import { useApp, useTheme } from '@/context/app';
import { resetDatabase } from '@/db/database';
import { countDesigns } from '@/db/designs';
import { countMemories } from '@/db/memories';
import { getSetting, setSetting } from '@/db/settings';
import { BackupError, createBackup, restoreBackup } from '@/lib/backup';
import { formatShortDate } from '@/lib/dates';
import { clearExports, formatBytes, Paths, storageUsage, wipeAllFiles } from '@/lib/files';
import { exportFormats } from '@/scrapbook/schema';

type Perm = 'granted' | 'denied' | 'undetermined';

export default function SettingsScreen() {
  const t = useTheme();
  const router = useRouter();
  const { prefs, setPrefs, resetPrefs } = useApp();
  const [counts, setCounts] = useState({ memories: 0, designs: 0 });
  const [usage, setUsage] = useState<ReturnType<typeof storageUsage> | null>(null);
  const [free, setFree] = useState<number | null>(null);
  const [gallery, setGallery] = useState<Perm>('undetermined');
  const [camera, setCamera] = useState<Perm>('undetermined');
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [busy, setBusy] = useState<'backup' | 'restore' | 'clear' | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [m, d, lb] = await Promise.all([countMemories(), countDesigns(), getSetting('last_backup_at')]);
      setCounts({ memories: m, designs: d });
      setLastBackup(lb);
    } catch {
      /* keep previous numbers */
    }
    try {
      setUsage(storageUsage());
      setFree(Paths.availableDiskSpace);
    } catch {
      setUsage(null);
    }
    try {
      setGallery((await MediaLibrary.getPermissionsAsync(true, ['photo'])).status as Perm);
    } catch {
      /* unavailable */
    }
    try {
      setCamera((await ImagePicker.getCameraPermissionsAsync()).status as Perm);
    } catch {
      /* unavailable */
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const backup = async () => {
    setBusy('backup');
    try {
      const { uri, photos } = await createBackup(prefs);
      await setSetting('last_backup_at', new Date().toISOString());
      setLastBackup(new Date().toISOString());
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Backup created', `${photos} photo${photos === 1 ? '' : 's'} saved, but this device cannot open a share menu to store the file.`);
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: 'application/octet-stream', UTI: 'public.data', dialogTitle: 'Save your Pocket Journal backup' });
    } catch {
      Alert.alert('Backup failed', 'Your data is unchanged. Make sure there is enough free space and try again.');
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    try {
      const pick = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
      if (pick.canceled || !pick.assets[0]) return;
      const asset = pick.assets[0];
      Alert.alert(
        'Replace everything with this backup?',
        `This will replace all memories and designs currently on this phone with the contents of “${asset.name}”. This can’t be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: async () => {
              setBusy('restore');
              try {
                const res = await restoreBackup(asset.uri);
                if (res.prefs) setPrefs(res.prefs);
                await refresh();
                Alert.alert('Backup restored', `${res.memories} memor${res.memories === 1 ? 'y' : 'ies'} and ${res.designs} design${res.designs === 1 ? '' : 's'} are back.`);
              } catch (e) {
                Alert.alert('Could not restore', e instanceof BackupError ? e.message : 'The file could not be read. Your current data is unchanged.');
              } finally {
                setBusy(null);
              }
            },
          },
        ],
      );
    } catch {
      Alert.alert('Could not open the file picker', 'Please try again.');
    }
  };

  const clearAll = () => {
    Alert.alert('Delete everything?', 'All memories, photos, scrapbook designs and settings will be permanently removed from this phone. Make a backup first if you might want them later.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Continue',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Are you absolutely sure?', 'This cannot be undone.', [
            { text: 'Keep my data', style: 'cancel' },
            {
              text: 'Delete everything',
              style: 'destructive',
              onPress: async () => {
                setBusy('clear');
                try {
                  await resetDatabase();
                  wipeAllFiles();
                  await AsyncStorage.clear();
                  resetPrefs();
                  await refresh();
                  router.replace('/');
                } catch {
                  Alert.alert('Could not delete everything', 'Please try again.');
                } finally {
                  setBusy(null);
                }
              },
            },
          ]),
      },
    ]);
  };

  const removeExports = () => {
    clearExports();
    void refresh();
  };

  return (
    <Screen tabs keyboard header={<ScreenHeader kicker="Your corner" title="Profile & settings" />}>
      <Card style={{ backgroundColor: t.accentSoft, borderColor: t.accentSoft, gap: 14 }}>
        <View>
          <Txt v="kicker" tone="soft">
            The journal keeper
          </Txt>
          <TextInput
            value={prefs.name}
            onChangeText={(name) => setPrefs({ name })}
            placeholder="Your name (for the greeting)"
            placeholderTextColor={t.inkFaint}
            maxLength={24}
            style={[styles.name, { color: t.ink }]}
            accessibilityLabel="Your name"
          />
        </View>
        <View style={styles.statRow}>
          <Stat label="Memories saved" value={counts.memories} />
          <Stat label="Scrapbook designs" value={counts.designs} />
        </View>
      </Card>

      <SectionTitle title="Make it yours" />
      <Card style={{ gap: 16 }}>
        <Group label="Paper theme">
          <View style={styles.wrap}>
            {(Object.keys(themes) as AppThemeId[]).map((id) => {
              const th = themes[id];
              const on = prefs.themeId === id;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${th.name} theme`}
                  onPress={() => setPrefs({ themeId: id })}
                  style={[styles.theme, { backgroundColor: th.bg, borderColor: on ? t.accent : t.line, borderWidth: on ? 2.5 : 1 }]}>
                  <View style={styles.dots}>
                    <View style={[styles.dot, { backgroundColor: th.accent }]} />
                    <View style={[styles.dot, { backgroundColor: th.olive }]} />
                    <View style={[styles.dot, { backgroundColor: th.bgDeep }]} />
                  </View>
                  <Txt v="label" style={{ color: th.ink }}>
                    {th.name}
                  </Txt>
                  {on ? <Check size={14} color={th.accent} /> : null}
                </Pressable>
              );
            })}
          </View>
        </Group>

        <Group label="Default export format">
          <View style={styles.wrap}>
            {exportFormats.map((f) => (
              <Chip key={f.id} label={`${f.label} · ${f.width}×${f.height}`} selected={prefs.exportFormat === f.id} onPress={() => setPrefs({ exportFormat: f.id })} />
            ))}
          </View>
        </Group>

        <Group label="Default file type">
          <View style={styles.wrap}>
            <Chip label="PNG" selected={prefs.exportType === 'png'} onPress={() => setPrefs({ exportType: 'png' })} />
            <Chip label="JPEG" selected={prefs.exportType === 'jpg'} onPress={() => setPrefs({ exportType: 'jpg' })} />
          </View>
        </Group>
      </Card>

      <SectionTitle title="Permissions" />
      <Card style={{ gap: 12 }}>
        <PermRow label="Save images to gallery" value={gallery} />
        <PermRow label="Camera" value={camera} />
        <Txt v="small" tone="soft">
          Pocket Journal only asks when you use a feature that needs it. Picking a photo from your gallery doesn’t need any permission.
        </Txt>
        <Button label="Open phone settings" variant="ghost" small onPress={() => Linking.openSettings()} style={{ alignSelf: 'flex-start' }} />
      </Card>

      <SectionTitle title="Storage" />
      <Card style={{ gap: 8 }}>
        <Row label="Photos" value={usage ? formatBytes(usage.memories) : '…'} />
        <Row label="Scrapbook designs" value={usage ? formatBytes(usage.scrapbook + usage.thumbnails + usage.assets) : '…'} />
        <Row label="Saved exports" value={usage ? formatBytes(usage.exports) : '…'} />
        <View style={[styles.rule, { backgroundColor: t.line }]} />
        <Row label="Total used" value={usage ? formatBytes(usage.total) : '…'} strong />
        {free != null ? <Row label="Free on this phone" value={formatBytes(free)} /> : null}
        {usage && usage.exports > 0 ? (
          <Button label="Delete saved exports" variant="ghost" small onPress={removeExports} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
        ) : null}
      </Card>

      <SectionTitle title="Backup & restore" />
      <Card style={{ gap: 12 }}>
        <Txt tone="soft">
          Your memories live only on this phone. Make a backup file and keep it somewhere safe (Files, Drive, email to yourself), then restore it on a new phone.
        </Txt>
        {lastBackup ? (
          <Txt v="small" tone="faint">
            Last backup: {formatShortDate(lastBackup)}
          </Txt>
        ) : null}
        <View style={styles.wrap}>
          <Button label="Back up" icon={Download} variant="soft" loading={busy === 'backup'} disabled={busy !== null} onPress={backup} />
          <Button label="Restore" icon={Upload} variant="olive" loading={busy === 'restore'} disabled={busy !== null} onPress={restore} />
        </View>
      </Card>

      <SectionTitle title="Danger zone" />
      <Card style={{ gap: 10 }}>
        <Txt tone="soft">Remove all memories, designs and settings from this phone.</Txt>
        <Button label="Clear application data" icon={Trash2} variant="danger" loading={busy === 'clear'} disabled={busy !== null} onPress={clearAll} style={{ alignSelf: 'flex-start' }} />
      </Card>

      <SectionTitle title="About Pocket Journal" />
      <Card style={{ gap: 8 }}>
        <Txt v="handBig" tone="soft" style={{ fontSize: 30 }}>
          Pocket Journal
        </Txt>
        <Txt style={{ fontFamily: fonts.serifItalic }} tone="soft">
          Your little place for the things you don’t want to forget.
        </Txt>
        <View style={styles.privacy}>
          <Lock size={16} color={t.olive} />
          <Txt v="small" tone="soft" style={{ flex: 1 }}>
            Private by default. No account, no cloud, no analytics. Everything stays on this device and works offline.
          </Txt>
        </View>
        <Txt v="small" tone="faint">
          Version {Constants.expoConfig?.version ?? '1.0.0'}
        </Txt>
      </Card>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={[styles.stat, { backgroundColor: 'rgba(255,250,241,0.85)' }]}>
      <Txt v="display">{value}</Txt>
      <Txt v="small" tone="soft">
        {label}
      </Txt>
    </View>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Txt v="kicker" tone="soft">
        {label}
      </Txt>
      {children}
    </View>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Txt v={strong ? 'bodyStrong' : 'body'} tone={strong ? 'ink' : 'soft'}>
        {label}
      </Txt>
      <Txt v={strong ? 'bodyStrong' : 'body'}>{value}</Txt>
    </View>
  );
}

function PermRow({ label, value }: { label: string; value: Perm }) {
  const text = value === 'granted' ? 'Allowed' : value === 'denied' ? 'Not allowed' : 'Not asked yet';
  return <Row label={label} value={text} />;
}

const styles = StyleSheet.create({
  name: { fontFamily: fonts.handBold, fontSize: 32, lineHeight: 38, paddingVertical: 4 },
  statRow: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, borderRadius: radius.md, padding: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  theme: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.md, minHeight: 44 },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rule: { height: StyleSheet.hairlineWidth * 2, marginVertical: 2 },
  privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 4 },
});
