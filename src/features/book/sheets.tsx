import { BookCheck, BookMarked, BookOpen, Bookmark, CirclePause, CircleSlash, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { addNote, deleteNote, updateNote } from '../../data/repositories/notes';
import { addSession, deleteSession, updateSession } from '../../data/repositories/sessions';
import { setBookTags } from '../../data/repositories/books';
import { validateSession } from '../../domain/status';
import type { BookStatus, Note, ReadingSession, SessionStatus } from '../../domain/types';
import { parseGermanDate, toGermanInput, today, type DatePrecision } from '../../lib/dates';
import { t } from '../../strings/de';
import { space, useTheme } from '../../theme';
import { Button } from '../../ui/Button';
import { Chip, Segmented, TextField } from '../../ui/controls';
import { RatingInput } from '../../ui/Rating';
import { Sheet, SheetItem } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { useApp } from '../app/AppProvider';

export const STATUS_ICONS = {
  want_to_read: Bookmark,
  reading: BookOpen,
  finished: BookCheck,
  paused: CirclePause,
  abandoned: CircleSlash,
  none: BookMarked,
} as const;

export function StatusSheet({ visible, current, onClose, onPick }: { visible: boolean; current: BookStatus; onClose: () => void; onPick: (s: BookStatus) => void }) {
  const order: BookStatus[] = ['want_to_read', 'reading', 'finished', 'paused', 'abandoned', 'none'];
  return (
    <Sheet visible={visible} onClose={onClose} title={t.form.status}>
      {order.map((s) => (
        <SheetItem
          key={s}
          label={t.status[s]}
          icon={STATUS_ICONS[s]}
          selected={s === current}
          onPress={() => {
            onClose();
            if (s !== current) onPick(s);
          }}
        />
      ))}
    </Sheet>
  );
}

export function RatingSheet({ session, onClose }: { session: ReadingSession | null; onClose: () => void }) {
  const { db } = useApp();
  const [value, setValue] = useState<number | null>(null);
  useEffect(() => setValue(session?.rating ?? null), [session]);
  return (
    <Sheet
      visible={!!session}
      onClose={onClose}
      title={t.book.rate}
      footer={
        <Button
          label={t.common.save}
          onPress={async () => {
            if (session) await updateSession(db, session.id, { rating: value });
            onClose();
          }}
        />
      }
    >
      <View style={{ alignItems: 'center', paddingVertical: space.lg }}>
        <RatingInput value={value} onChange={setValue} size={40} />
      </View>
    </Sheet>
  );
}

export function TextSheet({
  visible,
  title,
  initial,
  placeholder,
  onClose,
  onSave,
}: {
  visible: boolean;
  title: string;
  initial: string;
  placeholder?: string;
  onClose: () => void;
  onSave: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState(initial);
  useEffect(() => {
    if (visible) setText(initial);
  }, [visible, initial]);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <Button
          label={t.common.save}
          onPress={async () => {
            await onSave(text);
            onClose();
          }}
        />
      }
    >
      <View style={{ paddingHorizontal: 8 }}>
        <TextField value={text} onChangeText={setText} multiline placeholder={placeholder} autoFocus />
      </View>
    </Sheet>
  );
}

export function TagsSheet({ visible, bookId, tags, onClose }: { visible: boolean; bookId: string; tags: string[]; onClose: () => void }) {
  const { db } = useApp();
  return (
    <TextSheet
      visible={visible}
      title={t.book.tags}
      initial={tags.join(', ')}
      placeholder={t.form.tags}
      onClose={onClose}
      onSave={(text) =>
        setBookTags(
          db,
          bookId,
          text.split(',').map((x) => x.trim()).filter(Boolean),
        )
      }
    />
  );
}

export function NoteSheet({
  bookId,
  note,
  kind,
  onClose,
}: {
  bookId: string;
  note: Note | null;
  kind: 'note' | 'quote' | null;
  onClose: () => void;
}) {
  const { db } = useApp();
  const { colors } = useTheme();
  const visible = !!note || !!kind;
  const k = note?.kind ?? kind ?? 'note';
  const [text, setText] = useState('');
  const [page, setPage] = useState('');
  const [fav, setFav] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setText(note?.text ?? '');
    setPage(note?.page ?? '');
    setFav(note?.isFavorite ?? false);
  }, [visible, note]);

  const save = async () => {
    if (!text.trim()) return onClose();
    if (note) await updateNote(db, note.id, { text, page, isFavorite: fav });
    else await addNote(db, bookId, { kind: k, text, page, isFavorite: fav });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={note ? t.note.editNote : k === 'quote' ? t.note.newQuote : t.note.newNote}
      footer={
        <View style={{ gap: space.sm }}>
          <Button label={t.common.save} onPress={save} />
          {note ? (
            <Button
              label={t.common.delete}
              variant="ghost"
              icon={Trash2}
              onPress={() =>
                Alert.alert(t.note.deleteTitle, undefined, [
                  { text: t.common.cancel, style: 'cancel' },
                  {
                    text: t.common.delete,
                    style: 'destructive',
                    onPress: async () => {
                      await deleteNote(db, note.id);
                      onClose();
                    },
                  },
                ])
              }
            />
          ) : null}
        </View>
      }
    >
      <View style={{ paddingHorizontal: 8 }}>
        <TextField value={text} onChangeText={setText} multiline placeholder={k === 'quote' ? t.note.quotePlaceholder : t.note.textPlaceholder} autoFocus />
        <TextField label={t.note.page} value={page} onChangeText={setPage} keyboardType="numbers-and-punctuation" style={{ width: 120 }} />
        {k === 'quote' ? <Chip label={t.note.favorite} selected={fav} onPress={() => setFav(!fav)} style={{ alignSelf: 'flex-start' }} /> : null}
        <Text variant="meta" color={colors.textMuted} style={{ marginTop: 8 }}>
          {' '}
        </Text>
      </View>
    </Sheet>
  );
}

function DateField({ label, iso, precision, onChange }: { label: string; iso: string | null; precision: DatePrecision | null; onChange: (iso: string | null, p: DatePrecision | null, valid: boolean) => void }) {
  const [p, setP] = useState<DatePrecision>(precision ?? 'day');
  const [text, setText] = useState(toGermanInput(iso, precision ?? 'day'));
  const [err, setErr] = useState<string | null>(null);
  const update = (v: string, prec: DatePrecision) => {
    setText(v);
    if (!v.trim()) {
      setErr(null);
      onChange(null, null, true);
      return;
    }
    const parsed = parseGermanDate(v, prec);
    setErr(parsed ? null : t.session.invalidDate);
    onChange(parsed, prec, !!parsed);
  };
  return (
    <View style={{ marginBottom: space.md }}>
      <Text variant="meta" muted style={{ marginBottom: 6 }}>
        {label}
      </Text>
      <Segmented
        value={p}
        onChange={(np) => {
          setP(np);
          update(toGermanInput(iso, np) || text, np);
        }}
        options={(['day', 'month', 'year'] as DatePrecision[]).map((x) => ({ value: x, label: t.session.precision[x] }))}
      />
      <TextField value={text} onChangeText={(v) => update(v, p)} placeholder={t.session.datePlaceholder[p]} keyboardType="numbers-and-punctuation" error={err} style={{ marginTop: 8 }} />
    </View>
  );
}

/** Edit or add a reading session (dates with precision, status, rating, review). */
export function SessionSheet({
  bookId,
  session,
  isNew,
  pageCount,
  onClose,
}: {
  bookId: string;
  session: ReadingSession | null;
  isNew: boolean;
  pageCount: number | null;
  onClose: () => void;
}) {
  const { db, toast } = useApp();
  const visible = !!session || isNew;
  const [status, setStatus] = useState<SessionStatus>('finished');
  const [start, setStart] = useState<{ iso: string | null; p: DatePrecision | null; ok: boolean }>({ iso: null, p: null, ok: true });
  const [end, setEnd] = useState<{ iso: string | null; p: DatePrecision | null; ok: boolean }>({ iso: null, p: null, ok: true });
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [key, setKey] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setStatus(session?.status ?? 'finished');
    setStart({ iso: session?.startedOn ?? null, p: session?.startedPrecision ?? null, ok: true });
    setEnd({ iso: session?.finishedOn ?? null, p: session?.finishedPrecision ?? null, ok: true });
    setRating(session?.rating ?? null);
    setReview(session?.review ?? '');
    setError(null);
    setKey((k) => k + 1);
  }, [visible, session]);

  const save = async () => {
    if (!start.ok || !end.ok) return setError(t.session.invalidDate);
    const closed = status === 'finished' || status === 'abandoned';
    const patch: Partial<ReadingSession> = {
      status,
      startedOn: start.iso,
      startedPrecision: start.iso ? start.p : null,
      finishedOn: closed ? end.iso : null,
      finishedPrecision: closed && end.iso ? end.p : null,
      rating,
      review: review.trim() || null,
    };
    const v = validateSession({ startedOn: patch.startedOn!, finishedOn: patch.finishedOn!, rating, progressPages: session?.progressPages ?? null }, pageCount, today());
    if (!v.ok) return setError(t.session.errors[v.error!]);
    if (isNew) await addSession(db, bookId, { ...patch, status, progressPercent: status === 'finished' ? 100 : null });
    else if (session) await updateSession(db, session.id, patch);
    toast(t.common.saved);
    onClose();
  };

  const remove = () =>
    Alert.alert(t.book.deleteSession, t.book.deleteSessionText, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: async () => {
          if (session) await deleteSession(db, session.id);
          onClose();
        },
      },
    ]);

  const statuses: SessionStatus[] = ['finished', 'reading', 'paused', 'abandoned'];
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={isNew ? t.book.addReading : t.book.editSession}
      footer={
        <View style={{ gap: space.sm }}>
          {error ? (
            <Text variant="meta" color="#A63D32" style={{ textAlign: 'center' }}>
              {error}
            </Text>
          ) : null}
          <Button label={t.common.save} onPress={save} />
          {!isNew ? <Button label={t.common.delete} variant="ghost" icon={Trash2} onPress={remove} /> : null}
        </View>
      }
    >
      <View style={{ paddingHorizontal: 8 }} key={key}>
        <Text variant="meta" muted style={{ marginBottom: 6 }}>
          {t.session.status}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: space.lg }}>
          {statuses.map((s) => (
            <Chip key={s} label={t.status[s]} selected={status === s} onPress={() => setStatus(s)} />
          ))}
        </View>
        <DateField label={t.session.start} iso={start.iso} precision={start.p} onChange={(iso, p, ok) => setStart({ iso, p, ok })} />
        {status === 'finished' || status === 'abandoned' ? (
          <DateField label={t.session.end} iso={end.iso} precision={end.p} onChange={(iso, p, ok) => setEnd({ iso, p, ok })} />
        ) : null}
        <Text variant="meta" muted style={{ marginBottom: 6 }}>
          {t.book.rating}
        </Text>
        <RatingInput value={rating} onChange={setRating} size={30} />
        <View style={{ height: space.lg }} />
        <TextField label={t.session.review} value={review} onChangeText={setReview} multiline placeholder={t.book.reviewPlaceholder} />
      </View>
    </Sheet>
  );
}
