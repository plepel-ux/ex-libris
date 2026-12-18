import { router, useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { duplicateCandidates, getBook, updateBook } from '../../data/repositories/books';
import { findDuplicates } from '../../domain/duplicates';
import { cleanIsbn, isValidIsbn10, isValidIsbn13 } from '../../domain/isbn';
import type { BookDraft, BookStatus, Category } from '../../domain/types';
import { useApp } from '../../features/app/AppProvider';
import { fetchCover, saveNewBook } from '../../features/book/actions';
import { GenrePicker, useGenres } from '../../features/book/GenrePicker';
import { getDraft } from '../../lib/draftStore';
import { bookSource } from '../../sources/registry';
import { t } from '../../strings/de';
import { space, useTheme } from '../../theme';
import { Button } from '../../ui/Button';
import { Chip, Segmented, TextField } from '../../ui/controls';
import { Cover } from '../../ui/Cover';
import { Header } from '../../ui/Header';
import { Text } from '../../ui/Text';

interface FormState {
  title: string;
  subtitle: string;
  authors: string;
  pageCount: string;
  firstPublishYear: string;
  editionYear: string;
  publisher: string;
  language: string;
  isbn13: string;
  isbn10: string;
  seriesName: string;
  seriesIndex: string;
  description: string;
  genreId: string | null;
  category: Category | null;
  tags: string;
}

const s = (v: string | number | null | undefined) => (v == null ? '' : String(v));

function fromDraft(d: BookDraft | undefined): FormState {
  return {
    title: s(d?.title), subtitle: s(d?.subtitle), authors: (d?.authors ?? []).map((a) => a.name).join(', '),
    pageCount: s(d?.pageCount), firstPublishYear: s(d?.firstPublishYear), editionYear: s(d?.editionYear), publisher: s(d?.publisher),
    language: s(d?.language), isbn13: s(d?.isbn13), isbn10: s(d?.isbn10), seriesName: s(d?.seriesName), seriesIndex: s(d?.seriesIndex),
    description: s(d?.description), genreId: d?.genreId ?? null, category: d?.category ?? null, tags: '',
  };
}

const NEW_STATUSES: BookStatus[] = ['want_to_read', 'reading', 'finished', 'none'];

export default function BookFormScreen() {
  const { id, draft: draftKey } = useLocalSearchParams<{ id?: string; draft?: string }>();
  const { db, toast } = useApp();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const genres = useGenres();
  const source = useMemo(() => getDraft(draftKey), [draftKey]);
  const [base, setBase] = useState<BookDraft | undefined>(source);
  const [form, setForm] = useState<FormState>(fromDraft(source));
  const [status, setStatus] = useState<BookStatus>('want_to_read');
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [more, setMore] = useState(!source && !!id);
  const [genreOpen, setGenreOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const isEdit = !!id;

  useEffect(() => {
    if (!id) return;
    getBook(db, id).then((d) => {
      if (!d) return;
      const b = d.book;
      const draft: BookDraft = { ...b, authors: b.authors.map((a) => ({ name: a.name, sourceAuthorId: a.sourceAuthorId })), subjects: d.subjects };
      setBase(draft);
      setForm(fromDraft(draft));
    });
  }, [db, id]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const toInt = (v: string, key: keyof FormState, errs: typeof errors): number | null => {
    if (!v.trim()) return null;
    const n = Number(v.trim());
    if (!Number.isInteger(n) || n < 0) {
      errs[key] = t.form.invalidNumber;
      return null;
    }
    return n;
  };

  const buildDraft = (): BookDraft | null => {
    const errs: typeof errors = {};
    if (!form.title.trim()) errs.title = t.form.titleRequired;
    const i13 = cleanIsbn(form.isbn13);
    const i10 = cleanIsbn(form.isbn10);
    if (i13 && !isValidIsbn13(i13)) errs.isbn13 = t.form.invalidIsbn;
    if (i10 && !isValidIsbn10(i10)) errs.isbn10 = t.form.invalidIsbn;
    const draft: BookDraft = {
      ...base,
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      authors: form.authors
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
        .map((name) => ({ name, sourceAuthorId: base?.authors.find((a) => a.name === name)?.sourceAuthorId ?? null })),
      pageCount: toInt(form.pageCount, 'pageCount', errs),
      firstPublishYear: toInt(form.firstPublishYear, 'firstPublishYear', errs),
      editionYear: toInt(form.editionYear, 'editionYear', errs),
      publisher: form.publisher.trim() || null,
      language: form.language.trim().toLowerCase() || null,
      isbn13: i13 || null,
      isbn10: i10 || null,
      seriesName: form.seriesName.trim() || null,
      seriesIndex: form.seriesIndex.trim() || null,
      description: form.description.trim() || null,
      genreId: form.genreId,
      category: form.category,
      source: base?.source ?? 'manual',
    };
    setErrors(errs);
    if (Object.keys(errs).length) {
      if (Object.keys(errs).some((k) => k !== 'title')) setMore(true);
      return null;
    }
    return draft;
  };

  const confirmDuplicates = async (draft: BookDraft): Promise<boolean> => {
    const hits = findDuplicates({ ...draft, firstAuthor: draft.authors[0]?.name ?? null }, await duplicateCandidates(db), id);
    if (hits.length === 0) return true;
    const h = hits[0];
    const msg = h.level === 'isbn' ? t.form.duplicateIsbn(h.title) : h.level === 'work' ? t.form.duplicateWork(h.title) : t.form.duplicateTitle(h.title);
    return new Promise((resolve) =>
      Alert.alert(t.form.duplicateQuestion, msg, [
        { text: t.common.cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: t.form.addAnyway, onPress: () => resolve(true) },
      ]),
    );
  };

  const save = async () => {
    const draft = buildDraft();
    if (!draft) return;
    setSaving(true);
    try {
      if (isEdit) {
        await updateBook(db, id!, draft);
        toast(t.common.saved);
        router.back();
        return;
      }
      if (!(await confirmDuplicates(draft))) return;
      const tags = form.tags.split(',').map((x) => x.trim()).filter(Boolean);
      const newId = await saveNewBook(db, draft, { status, tags });
      if (draft.sourceCoverId || draft.isbn13 || draft.isbn10) {
        // Cover download must never block or break saving the book
        fetchCover(db, newId, draft).catch(() => toast(t.form.coverDownloadFailed));
      }
      router.dismissAll();
      router.push(`/book/${newId}`);
    } catch {
      toast(t.errors.generic);
    } finally {
      setSaving(false);
    }
  };

  const genreName = genres.find((g) => g.id === form.genreId)?.name ?? '–';
  const previewUri = !isEdit ? bookSource.coverUrl(base?.sourceCoverId ?? null, 'M', base?.isbn13 ?? base?.isbn10) : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={isEdit ? t.form.editTitle : t.form.newTitle} />
      <ScrollView contentContainerStyle={{ padding: space.page, paddingBottom: insets.bottom + 120 }} keyboardShouldPersistTaps="handled">
        {!isEdit && base?.source === 'openlibrary' ? (
          <View style={styles.preview}>
            <Cover title={form.title || '…'} author={form.authors} uri={previewUri} width={84} />
            <Text variant="meta" muted style={{ flex: 1 }}>
              {t.form.fromSource}
            </Text>
          </View>
        ) : null}

        <TextField label={t.form.title} value={form.title} onChangeText={(v) => set('title', v)} error={errors.title} autoFocus={!source && !isEdit} />
        <TextField label={t.form.authors} value={form.authors} onChangeText={(v) => set('authors', v)} hint={t.form.authorsHint} />

        {!isEdit ? (
          <View style={{ marginBottom: space.lg }}>
            <Text variant="meta" muted style={{ marginBottom: 8 }}>
              {t.form.status}
            </Text>
            <View style={styles.chips}>
              {NEW_STATUSES.map((st) => (
                <Chip key={st} label={t.status[st]} selected={status === st} onPress={() => setStatus(st)} />
              ))}
            </View>
          </View>
        ) : null}

        <View style={{ marginBottom: space.lg }}>
          <Text variant="meta" muted style={{ marginBottom: 8 }}>
            {t.form.genre}
          </Text>
          <Chip label={genreName} onPress={() => setGenreOpen(true)} style={{ alignSelf: 'flex-start' }} />
        </View>
        <View style={{ marginBottom: space.lg }}>
          <Text variant="meta" muted style={{ marginBottom: 8 }}>
            {t.form.category}
          </Text>
          <Segmented
            value={form.category ?? 'none'}
            onChange={(v) => set('category', v === 'none' ? null : (v as Category))}
            options={[
              { value: 'fiction', label: t.form.fiction },
              { value: 'nonfiction', label: t.form.nonfiction },
              { value: 'none', label: '–' },
            ]}
          />
        </View>
        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <TextField label={t.form.pages} value={form.pageCount} onChangeText={(v) => set('pageCount', v)} keyboardType="number-pad" error={errors.pageCount} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label={t.form.firstYear} value={form.firstPublishYear} onChangeText={(v) => set('firstPublishYear', v)} keyboardType="number-pad" error={errors.firstPublishYear} />
          </View>
        </View>
        {!isEdit ? <TextField label={t.form.tags} value={form.tags} onChangeText={(v) => set('tags', v)} /> : null}

        <Pressable onPress={() => setMore((m) => !m)} style={styles.more} accessibilityRole="button" accessibilityState={{ expanded: more }}>
          <Text variant="label" color={colors.primary}>
            {t.form.more}
          </Text>
          {more ? <ChevronUp size={18} color={colors.primary} /> : <ChevronDown size={18} color={colors.primary} />}
        </Pressable>

        {more ? (
          <>
            <TextField label={t.form.subtitle} value={form.subtitle} onChangeText={(v) => set('subtitle', v)} />
            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <TextField label={t.form.publisher} value={form.publisher} onChangeText={(v) => set('publisher', v)} />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label={t.form.editionYear} value={form.editionYear} onChangeText={(v) => set('editionYear', v)} keyboardType="number-pad" error={errors.editionYear} />
              </View>
            </View>
            <TextField label={t.form.isbn13} value={form.isbn13} onChangeText={(v) => set('isbn13', v)} keyboardType="number-pad" error={errors.isbn13} />
            <TextField label={t.form.isbn10} value={form.isbn10} onChangeText={(v) => set('isbn10', v)} autoCapitalize="characters" error={errors.isbn10} />
            <TextField label={t.form.language} value={form.language} onChangeText={(v) => set('language', v)} autoCapitalize="none" maxLength={3} />
            <View style={styles.row2}>
              <View style={{ flex: 2 }}>
                <TextField label={t.form.seriesName} value={form.seriesName} onChangeText={(v) => set('seriesName', v)} />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label={t.form.seriesIndex} value={form.seriesIndex} onChangeText={(v) => set('seriesIndex', v)} />
              </View>
            </View>
            <TextField label={t.form.description} value={form.description} onChangeText={(v) => set('description', v)} multiline />
          </>
        ) : null}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md, backgroundColor: colors.bg, borderTopColor: colors.border }]}>
        <Button label={t.common.save} onPress={save} loading={saving} />
      </View>
      <GenrePicker visible={genreOpen} value={form.genreId} onClose={() => setGenreOpen(false)} onChange={(g) => set('genreId', g)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginBottom: space.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row2: { flexDirection: 'row', gap: space.md },
  more: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: space.md, marginBottom: space.sm },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.page, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
