import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronDown, Heart, ImagePlus, MoreVertical, Pencil, Plus, RefreshCw, RotateCcw, Tag, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { getBook, setFavorite } from '../../data/repositories/books';
import { listNotes } from '../../data/repositories/notes';
import { changeStatus, listSessions, startReread, updateSession } from '../../data/repositories/sessions';
import { isOpen, progressRatio, sortSessions } from '../../domain/status';
import type { BookStatus, Note, ReadingSession } from '../../domain/types';
import { useApp } from '../../features/app/AppProvider';
import { fetchCover, removeBook, removeCover, replaceCoverFromGallery } from '../../features/book/actions';
import { AboutBook, NoteItem, SessionRow } from '../../features/book/DetailParts';
import { ProgressSheet } from '../../features/book/ProgressSheet';
import { NoteSheet, RatingSheet, SessionSheet, STATUS_ICONS, StatusSheet, TagsSheet, TextSheet } from '../../features/book/sheets';
import { today } from '../../lib/dates';
import { deleteCover } from '../../storage/covers';
import { useQuery } from '../../lib/query';
import { t } from '../../strings/de';
import { radius, space, useTheme } from '../../theme';
import { Button, IconButton } from '../../ui/Button';
import { Chip, EmptyState, ProgressBar } from '../../ui/controls';
import { Cover } from '../../ui/Cover';
import { Header } from '../../ui/Header';
import { Screen, Section } from '../../ui/layout';
import { RatingInput } from '../../ui/Rating';
import { Sheet, SheetItem } from '../../ui/Sheet';
import { Text } from '../../ui/Text';

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, toast } = useApp();
  const { colors } = useTheme();
  const { data, loading } = useQuery(
    ['books', 'sessions', 'notes', 'tags'],
    async () => {
      const detail = await getBook(db, id);
      if (!detail) return null;
      const [sessions, notes] = await Promise.all([listSessions(db, id), listNotes(db, id)]);
      return { detail, sessions: sortSessions(sessions), notes };
    },
    [id],
  );

  const [statusOpen, setStatusOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [rateSession, setRateSession] = useState<ReadingSession | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [editNote, setEditNote] = useState<Note | null>(null);
  const [newNote, setNewNote] = useState<'note' | 'quote' | null>(null);
  const [editSession, setEditSession] = useState<ReadingSession | null>(null);
  const [addSessionOpen, setAddSessionOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Header />
        {!loading ? <EmptyState icon={X} title={t.book.notFound} /> : null}
      </View>
    );
  }

  const { detail, sessions, notes } = data;
  const { book, tags } = detail;
  const author = book.authors.map((a) => a.name).join(', ') || t.common.unknownAuthor;
  const latest = sessions[0] ?? null;
  const open = latest && isOpen(latest) ? latest : null;
  const lastFinished = sessions.find((s) => s.status === 'finished') ?? null;
  const ratingTarget = lastFinished ?? (latest?.status === 'abandoned' ? latest : null);
  const StatusIcon = STATUS_ICONS[book.status];

  const onStatus = async (s: BookStatus) => {
    const plan = await changeStatus(db, book.id, s, today());
    if (plan.askForRating) {
      const fresh = sortSessions(await listSessions(db, book.id)).find((x) => x.status === 'finished');
      if (fresh && fresh.rating == null) setRateSession(fresh);
    }
  };

  const pickCover = async () => {
    setMoreOpen(false);
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (res.canceled || !res.assets[0]) return;
    setBusy(true);
    try {
      await replaceCoverFromGallery(db, book.id, book.coverFile, res.assets[0].uri);
    } catch {
      toast(t.errors.generic);
    } finally {
      setBusy(false);
    }
  };

  const reloadCover = async () => {
    setMoreOpen(false);
    setBusy(true);
    try {
      const old = book.coverFile;
      const ok = await fetchCover(db, book.id, book);
      if (ok && old) deleteCover(old);
      if (!ok) toast(t.form.coverDownloadFailed);
    } catch {
      toast(t.form.coverDownloadFailed);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = () => {
    setMoreOpen(false);
    Alert.alert(t.book.deleteTitle, t.book.deleteText(sessions.length, notes.length), [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: async () => {
          await removeBook(db, book.id);
          toast(t.book.deleted);
          router.back();
        },
      },
    ]);
  };

  const ratio = open ? progressRatio(open, book.pageCount) : 0;
  const progressLabel = open
    ? book.pageCount && open.progressPages != null
      ? t.book.pagesOf(open.progressPages, book.pageCount)
      : open.progressPercent != null
        ? t.book.percent(open.progressPercent)
        : t.book.setProgress
    : '';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        right={
          <>
            <IconButton
              icon={Heart}
              label={book.isFavorite ? t.a11y.favoriteOn : t.book.favorite}
              color={book.isFavorite ? colors.star : undefined}
              onPress={() => setFavorite(db, book.id, !book.isFavorite)}
            />
            <IconButton icon={Pencil} label={t.common.edit} onPress={() => router.push({ pathname: '/book/edit', params: { id: book.id } })} />
            <IconButton icon={MoreVertical} label="Mehr" onPress={() => setMoreOpen(true)} />
          </>
        }
      />
      <Screen bottomInset={48} contentStyle={{ paddingTop: 0 }}>
        {/* Hero */}
        <View style={styles.hero}>
          <Cover title={book.title} author={author} coverFile={book.coverFile} width={168} />
          <Text variant="title1" style={styles.center} selectable>
            {book.title}
          </Text>
          {book.subtitle ? (
            <Text variant="quote" muted style={[styles.center, { fontSize: 16, lineHeight: 22 }]}>
              {book.subtitle}
            </Text>
          ) : null}
          <Text variant="label" muted style={styles.center}>
            {author}
          </Text>
          <Pressable
            onPress={() => setStatusOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`${t.form.status}: ${t.status[book.status]}`}
            style={[styles.statusPill, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}
          >
            <StatusIcon size={16} color={colors.primary} strokeWidth={1.9} />
            <Text variant="label" color={colors.primary}>
              {t.status[book.status]}
            </Text>
            <ChevronDown size={16} color={colors.primary} />
          </Pressable>
          {busy ? (
            <Text variant="meta" muted>
              {t.settings.working}
            </Text>
          ) : null}
        </View>

        {/* Progress */}
        {open ? (
          <Section title={t.book.progress}>
            <Pressable onPress={() => setProgressOpen(true)} accessibilityRole="button" style={{ paddingHorizontal: space.page, gap: 8 }}>
              <View style={styles.between}>
                <Text variant="label">{progressLabel}</Text>
                <Text variant="label" color={colors.primary}>
                  {t.common.edit}
                </Text>
              </View>
              <ProgressBar ratio={ratio} height={6} />
            </Pressable>
          </Section>
        ) : null}

        {/* Rating + review */}
        {ratingTarget ? (
          <Section title={t.book.rating}>
            <View style={{ paddingHorizontal: space.page }}>
              <RatingInput value={ratingTarget.rating} onChange={(v) => updateSession(db, ratingTarget.id, { rating: v })} size={34} />
            </View>
          </Section>
        ) : null}
        {latest ? (
          <Section title={t.book.myThoughts} action={latest.review ? t.common.edit : undefined} onAction={() => setReviewOpen(true)}>
            <Pressable onPress={() => setReviewOpen(true)} accessibilityRole="button" style={{ paddingHorizontal: space.page }}>
              <Text variant={latest.review ? 'body' : 'meta'} muted={!latest.review}>
                {latest.review || t.book.reviewPlaceholder}
              </Text>
            </Pressable>
          </Section>
        ) : null}

        {/* Notes & quotes */}
        <Section title={t.book.notes}>
          <View style={[styles.row, { paddingHorizontal: space.page, marginBottom: space.lg }]}>
            <Chip label={t.book.addNote} icon={Plus} onPress={() => setNewNote('note')} />
            <Chip label={t.book.addQuote} icon={Plus} onPress={() => setNewNote('quote')} />
          </View>
          {notes.map((n) => (
            <NoteItem key={n.id} note={n} onPress={() => setEditNote(n)} />
          ))}
        </Section>

        {/* Tags */}
        <Section title={t.book.tags} action={t.common.edit} onAction={() => setTagsOpen(true)}>
          <View style={[styles.row, { paddingHorizontal: space.page, flexWrap: 'wrap' }]}>
            {tags.map((tag) => (
              <Chip key={tag} label={tag} icon={Tag} onPress={() => router.push({ pathname: '/library', params: { q: tag } })} />
            ))}
            {!tags.length ? <Chip label={t.book.addTag} icon={Plus} onPress={() => setTagsOpen(true)} /> : null}
          </View>
        </Section>

        {/* Reading sessions */}
        <Section title={t.book.readings} action={t.book.addReading} onAction={() => setAddSessionOpen(true)}>
          {sessions.length ? (
            sessions.map((s) => <SessionRow key={s.id} session={s} onPress={() => setEditSession(s)} />)
          ) : (
            <Text variant="meta" muted style={{ paddingHorizontal: space.page }}>
              {t.book.noReadings}
            </Text>
          )}
          {lastFinished && !open ? (
            <View style={{ paddingHorizontal: space.page, marginTop: space.md, alignItems: 'flex-start' }}>
              <Button label={t.book.reread} icon={RotateCcw} variant="secondary" compact onPress={() => startReread(db, book.id, today())} />
            </View>
          ) : null}
        </Section>

        <Section title={t.book.about}>
          <AboutBook detail={detail} />
        </Section>
      </Screen>

      <StatusSheet visible={statusOpen} current={book.status} onClose={() => setStatusOpen(false)} onPick={onStatus} />
      <RatingSheet session={rateSession} onClose={() => setRateSession(null)} />
      <ProgressSheet item={progressOpen ? { id: book.id, title: book.title, pageCount: book.pageCount } : null} onClose={() => setProgressOpen(false)} />
      <TextSheet
        visible={reviewOpen}
        title={t.book.myThoughts}
        initial={latest?.review ?? ''}
        placeholder={t.book.reviewPlaceholder}
        onClose={() => setReviewOpen(false)}
        onSave={async (text) => {
          if (latest) await updateSession(db, latest.id, { review: text.trim() || null });
        }}
      />
      <TagsSheet visible={tagsOpen} bookId={book.id} tags={tags} onClose={() => setTagsOpen(false)} />
      <NoteSheet
        bookId={book.id}
        note={editNote}
        kind={newNote}
        onClose={() => {
          setEditNote(null);
          setNewNote(null);
        }}
      />
      <SessionSheet
        bookId={book.id}
        session={editSession}
        isNew={addSessionOpen}
        pageCount={book.pageCount}
        onClose={() => {
          setEditSession(null);
          setAddSessionOpen(false);
        }}
      />
      <Sheet visible={moreOpen} onClose={() => setMoreOpen(false)} title={t.book.changeCover}>
        <SheetItem label={t.book.coverFromGallery} icon={ImagePlus} onPress={pickCover} />
        {book.sourceCoverId || book.isbn13 || book.isbn10 ? <SheetItem label={t.book.coverReload} icon={RefreshCw} onPress={reloadCover} /> : null}
        {book.coverFile ? (
          <SheetItem
            label={t.book.coverRemove}
            icon={X}
            onPress={() => {
              setMoreOpen(false);
              removeCover(db, book.id, book.coverFile);
            }}
          />
        ) : null}
        <View style={{ height: space.md }} />
        <SheetItem label={t.book.deleteTitle.replace('?', '')} icon={Trash2} danger onPress={confirmDelete} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingHorizontal: space.page, paddingTop: space.md, gap: space.sm },
  center: { textAlign: 'center' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    height: 44,
    marginTop: space.md,
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', gap: 8 },
});
