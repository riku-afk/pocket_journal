import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera, Check, ImagePlus, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, IconButton } from '@/components/ui/controls';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { MemoryPhoto } from '@/components/ui/scrap';
import { Txt } from '@/components/ui/Txt';
import { fonts, moods, radius } from '@/constants/theme';
import { useTheme } from '@/context/app';
import { createMemory, getMemory, listTags, normalizeTag, updateMemory } from '@/db/memories';
import { deleteStored, importFile } from '@/lib/files';

/** EXIF stores "YYYY:MM:DD HH:MM:SS"; use it to pre-fill the memory date from the photo. */
function dateFromExif(exif: Record<string, unknown> | null | undefined): Date | null {
  const raw = (exif?.DateTimeOriginal ?? exif?.DateTime) as string | undefined;
  const m = typeof raw === 'string' ? /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(raw) : null;
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  return Number.isNaN(d.getTime()) || d.getFullYear() < 1990 ? null : d;
}

export default function MemoryFormScreen() {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editingId = id ? Number(id) : null;

  const [loading, setLoading] = useState(!!editingId);
  const [saving, setSaving] = useState(false);
  const [originalPhoto, setOriginalPhoto] = useState<string | null>(null);
  /** Either an existing stored path, or a freshly picked temporary file URI. */
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoIsNew, setPhotoIsNew] = useState(false);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [date, setDate] = useState(() => new Date());
  const [mood, setMood] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [tagText, setTagText] = useState('');
  const [suggested, setSuggested] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);

  const touch = <T,>(setter: (v: T) => void) => (v: T) => {
    setDirty(true);
    setter(v);
  };

  useEffect(() => {
    listTags()
      .then((l) => setSuggested(l.slice(0, 10).map((x) => x.name)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!editingId) return;
    let alive = true;
    getMemory(editingId)
      .then((m) => {
        if (!alive) return;
        if (!m) {
          Alert.alert('Memory not found', 'It may have been deleted.', [{ text: 'OK', onPress: () => router.back() }]);
          return;
        }
        setOriginalPhoto(m.photoUri);
        setPhoto(m.photoUri);
        setTitle(m.title);
        setCaption(m.caption);
        setDate(new Date(m.memoryDate));
        setMood(m.mood);
        setTags(m.tags);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => {
      alive = false;
    };
  }, [editingId, router]);

  const applyAsset = (asset: ImagePicker.ImagePickerAsset) => {
    setPhoto(asset.uri);
    setPhotoIsNew(true);
    setDirty(true);
    if (!editingId) {
      const d = dateFromExif(asset.exif as Record<string, unknown> | null);
      if (d) setDate(d);
    }
  };

  const pickFromGallery = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: true });
      if (!res.canceled && res.assets[0]) applyAsset(res.assets[0]);
    } catch {
      Alert.alert('Could not open your photos', 'Please try again.');
    }
  };

  const takePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera access is off', 'You can allow camera access for Pocket Journal in your phone’s Settings, or pick a photo from your gallery instead.');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      if (!res.canceled && res.assets[0]) applyAsset({ ...res.assets[0], exif: null });
    } catch {
      Alert.alert('Could not open the camera', 'Please try again.');
    }
  };

  const addTag = (raw: string) => {
    const name = normalizeTag(raw);
    if (!name) return;
    setDirty(true);
    setTags((prev) => (prev.some((x) => x.toLowerCase() === name.toLowerCase()) ? prev : [...prev, name]));
  };

  const commitTagText = () => {
    tagText
      .split(',')
      .forEach((p) => addTag(p));
    setTagText('');
  };

  const close = () => {
    if (!dirty) return router.back();
    Alert.alert('Discard this memory?', 'Your changes have not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ]);
  };

  const save = async () => {
    if (!photo) {
      Alert.alert('Add a photo first', 'Every memory begins with a picture. Choose one from your gallery or take a new one.');
      return;
    }
    setSaving(true);
    let newStored: string | null = null;
    try {
      const pendingTags = tagText
        .split(',')
        .map(normalizeTag)
        .filter(Boolean);
      const finalTags = [...tags];
      for (const p of pendingTags) if (!finalTags.some((x) => x.toLowerCase() === p.toLowerCase())) finalTags.push(p);

      // Copy the temporary picker/camera file to a stable app location.
      let photoPath = photo;
      if (photoIsNew) {
        newStored = await importFile(photo, 'memories');
        photoPath = newStored;
      }
      const input = { title, caption, photoUri: photoPath, memoryDate: date.toISOString(), mood, tags: finalTags };
      if (editingId) {
        await updateMemory(editingId, input);
        if (photoIsNew && originalPhoto) deleteStored(originalPhoto);
        router.back();
      } else {
        const newId = await createMemory(input);
        router.replace({ pathname: '/memory/[id]', params: { id: String(newId) } });
      }
    } catch {
      if (newStored) deleteStored(newStored);
      Alert.alert('Could not save', 'Something went wrong while saving this memory. Please try again.');
      setSaving(false);
    }
  };

  const available = useMemo(() => suggested.filter((s) => !tags.some((x) => x.toLowerCase() === s.toLowerCase())), [suggested, tags]);

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: t.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, { paddingTop: Platform.OS === 'ios' ? 16 : insets.top + 8 }]}>
        <IconButton icon={X} label="Close" onPress={close} />
        <View style={styles.flex}>
          <Txt v="kicker" tone="faint">
            {editingId ? 'Edit' : 'The studio'}
          </Txt>
          <Txt v="display" accessibilityRole="header">
            {editingId ? 'Edit memory' : 'New memory'}
          </Txt>
        </View>
      </View>

      <ScrollView
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, gap: 16 }}>
        {/* Photo */}
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.line }]}>
          <View style={styles.photoRow}>
            <View style={[styles.photoBox, { backgroundColor: t.bgDeep }]}>
              {photo ? (
                <MemoryPhoto path={photo} style={StyleSheet.absoluteFill} />
              ) : (
                <View style={styles.photoEmpty}>
                  <ImagePlus size={28} color={t.inkFaint} />
                  <Txt v="small" tone="faint" style={{ textAlign: 'center' }}>
                    No photo yet
                  </Txt>
                </View>
              )}
            </View>
            <View style={{ flex: 1, gap: 10 }}>
              <Button label={photo ? 'Change photo' : 'From gallery'} icon={ImagePlus} variant="soft" onPress={pickFromGallery} />
              <Button label="Take a photo" icon={Camera} variant="olive" onPress={takePhoto} />
            </View>
          </View>
        </View>

        <Field label="Title">
          <TextInput
            value={title}
            onChangeText={touch(setTitle)}
            placeholder="A slow Friday"
            placeholderTextColor={t.inkFaint}
            maxLength={80}
            style={[styles.input, styles.titleInput, { color: t.ink }]}
            accessibilityLabel="Title"
          />
        </Field>

        <Field label="Caption or personal note">
          <TextInput
            value={caption}
            onChangeText={touch(setCaption)}
            placeholder="Oat latte, a window seat, and nowhere else to be."
            placeholderTextColor={t.inkFaint}
            multiline
            maxLength={2000}
            style={[styles.input, styles.noteInput, { color: t.ink }]}
            accessibilityLabel="Caption or personal note"
          />
        </Field>

        <Field label="When was this?">
          <DateTimeField value={date} onChange={touch(setDate)} />
        </Field>

        <Field label="How did it feel?">
          <View style={styles.wrap}>
            {moods.map((m) => (
              <Chip key={m.id} label={m.label} leading={m.emoji} selected={mood === m.id} onPress={() => touch(setMood)(mood === m.id ? null : m.id)} />
            ))}
          </View>
        </Field>

        <Field label="Tags">
          {tags.length > 0 ? (
            <View style={styles.wrap}>
              {tags.map((tg) => (
                <Pressable
                  key={tg}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove tag ${tg}`}
                  onPress={() => touch(setTags)(tags.filter((x) => x !== tg))}
                  style={[styles.tag, { backgroundColor: t.accentSoft }]}>
                  <Txt v="label">#{tg}</Txt>
                  <X size={13} color={t.inkSoft} />
                </Pressable>
              ))}
            </View>
          ) : null}
          <View style={[styles.tagInput, { backgroundColor: t.surface, borderColor: t.line }]}>
            <TextInput
              value={tagText}
              onChangeText={(v) => {
                if (v.endsWith(',')) {
                  addTag(v.slice(0, -1));
                  setTagText('');
                } else setTagText(v);
              }}
              onSubmitEditing={commitTagText}
              placeholder="Add a tag, then press return"
              placeholderTextColor={t.inkFaint}
              autoCapitalize="none"
              returnKeyType="done"
              maxLength={24}
              style={[styles.flex, { color: t.ink, fontFamily: fonts.sans, fontSize: 15, paddingVertical: 10 }]}
              accessibilityLabel="Add a tag"
            />
            <Button label="Add" small variant="soft" onPress={commitTagText} />
          </View>
          {available.length > 0 ? (
            <View style={styles.wrap}>
              {available.map((s) => (
                <Chip key={s} label={`#${s}`} onPress={() => addTag(s)} />
              ))}
            </View>
          ) : null}
        </Field>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: t.bg, borderTopColor: t.line, paddingBottom: Math.max(insets.bottom, 14) }]}>
        <Button label={editingId ? 'Save changes' : 'Save memory'} icon={Check} full loading={saving} disabled={loading} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Txt v="kicker" tone="soft">
        {label}
      </Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 14 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: 14 },
  photoRow: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  photoBox: { width: 132, height: 156, borderRadius: radius.md, overflow: 'hidden' },
  photoEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 8 },
  input: { fontFamily: fonts.sans, fontSize: 16, borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 14, paddingVertical: 12, backgroundColor: 'rgba(255,250,241,0.9)' },
  titleInput: { fontFamily: fonts.serif, fontSize: 20 },
  noteInput: { minHeight: 104, textAlignVertical: 'top', fontFamily: fonts.hand, fontSize: 22, lineHeight: 27 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.pill, minHeight: 38 },
  tagInput: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, borderWidth: 1, paddingLeft: 14, paddingRight: 6 },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
