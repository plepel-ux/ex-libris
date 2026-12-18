import { ChevronRight, Heart, Quote } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { BookDetail } from '../../data/repositories/books';
import type { Note, ReadingSession } from '../../domain/types';
import { formatDate } from '../../lib/dates';
import { t } from '../../strings/de';
import { space, useTheme } from '../../theme';
import { Divider } from '../../ui/layout';
import { Stars } from '../../ui/Rating';
import { Text } from '../../ui/Text';

/** One reading session as a tappable row. */
export function SessionRow({ session, onPress }: { session: ReadingSession; onPress: () => void }) {
  const { colors } = useTheme();
  const range = [
    session.startedOn ? formatDate(session.startedOn, session.startedPrecision) : null,
    session.finishedOn ? formatDate(session.finishedOn, session.finishedPrecision) : null,
  ];
  const dates = range[0] && range[1] ? `${range[0]} – ${range[1]}` : range[0] ? `${t.book.started} ${range[0]}` : range[1] ? `${t.book.finished} ${range[1]}` : t.session.noDate;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${t.status[session.status]}, ${dates}`}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceAlt : 'transparent' }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label">{t.status[session.status]}</Text>
        <Text variant="meta" muted>
          {dates}
        </Text>
        {session.review ? (
          <Text variant="meta" numberOfLines={2} style={{ marginTop: 2 }}>
            {session.review}
          </Text>
        ) : null}
      </View>
      <Stars value={session.rating} size={13} />
      <ChevronRight size={18} color={colors.textMuted} strokeWidth={1.75} />
    </Pressable>
  );
}

/** Note or quote card; quotes in serif italic with a highlighter accent. */
export function NoteItem({ note, onPress }: { note: Note; onPress: () => void }) {
  const { colors } = useTheme();
  const isQuote = note.kind === 'quote';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint={t.common.edit}
      style={({ pressed }) => [styles.note, { borderLeftColor: isQuote ? colors.highlight : colors.border, opacity: pressed ? 0.8 : 1 }]}
    >
      {isQuote ? <Quote size={14} color={colors.star} strokeWidth={2} style={{ marginBottom: 4 }} /> : null}
      <Text variant={isQuote ? 'quote' : 'body'} style={isQuote ? { fontSize: 17, lineHeight: 26 } : undefined}>
        {note.text}
      </Text>
      <View style={styles.noteMeta}>
        {note.page ? (
          <Text variant="meta" muted>
            {`${t.common.page} ${note.page}`}
          </Text>
        ) : null}
        {note.isFavorite ? <Heart size={13} color={colors.star} fill={colors.star} /> : null}
      </View>
    </Pressable>
  );
}

const LANGS: Record<string, string> = { de: 'Deutsch', en: 'Englisch', fr: 'Französisch', es: 'Spanisch', it: 'Italienisch', nl: 'Niederländisch', ru: 'Russisch', la: 'Latein', pt: 'Portugiesisch', sv: 'Schwedisch', da: 'Dänisch', no: 'Norwegisch', pl: 'Polnisch', cs: 'Tschechisch', ja: 'Japanisch' };

/** Bibliographic facts and description. Description collapses after 5 lines. */
export function AboutBook({ detail }: { detail: BookDetail }) {
  const { book, subjects, genreName } = detail;
  const [expanded, setExpanded] = useState(false);
  const { colors } = useTheme();
  const rows: [string, string | null][] = [
    [t.book.genre, [genreName, book.category ? t.form[book.category] : null].filter(Boolean).join(' · ') || null],
    [t.common.pages, book.pageCount ? String(book.pageCount) : null],
    [t.book.publisher, book.publisher],
    [t.book.edition, book.editionYear ? String(book.editionYear) : null],
    [t.book.firstPublished, book.firstPublishYear ? String(book.firstPublishYear) : null],
    [t.book.language, book.language ? LANGS[book.language] ?? book.language : null],
    [t.book.series, book.seriesName ? [book.seriesName, book.seriesIndex].filter(Boolean).join(', Band ') : null],
    [t.book.isbn, book.isbn13 ?? book.isbn10],
    [t.book.source, book.source === 'openlibrary' ? 'Open Library' : book.source === 'manual' ? 'Manuell angelegt' : null],
  ];
  return (
    <View style={{ paddingHorizontal: space.page }}>
      {book.description ? (
        <Pressable onPress={() => setExpanded(!expanded)} accessibilityRole="button" accessibilityState={{ expanded }}>
          <Text variant="body" numberOfLines={expanded ? undefined : 5}>
            {book.description}
          </Text>
          {!expanded ? (
            <Text variant="label" color={colors.primary} style={{ marginTop: 4 }}>
              Mehr anzeigen
            </Text>
          ) : null}
        </Pressable>
      ) : null}
      <View style={{ marginTop: space.lg }}>
        {rows
          .filter(([, v]) => v)
          .map(([k, v], i) => (
            <View key={k}>
              {i > 0 ? <Divider /> : null}
              <View style={styles.fact}>
                <Text variant="meta" muted style={{ width: 140 }}>
                  {k}
                </Text>
                <Text variant="meta" style={{ flex: 1 }} selectable>
                  {v}
                </Text>
              </View>
            </View>
          ))}
      </View>
      {subjects.length ? (
        <Text variant="meta" muted style={{ marginTop: space.md }}>
          {`${t.book.subjects}: ${subjects.join(', ')}`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.page, paddingVertical: space.md, minHeight: 56 },
  note: { borderLeftWidth: 3, paddingLeft: space.md, paddingVertical: space.sm, marginHorizontal: space.page, marginBottom: space.lg },
  noteMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  fact: { flexDirection: 'row', paddingVertical: 10 },
});
