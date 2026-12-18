import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { listSessions, updateSession } from '../../data/repositories/sessions';
import { openSession } from '../../domain/status';
import { t } from '../../strings/de';
import { Button } from '../../ui/Button';
import { TextField } from '../../ui/controls';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { useApp } from '../app/AppProvider';

interface Target {
  id: string;
  title: string;
  pageCount: number | null;
}

/** Quick progress update for the currently open reading session. */
export function ProgressSheet({ item, onClose }: { item: Target | null; onClose: () => void }) {
  const { db, toast } = useApp();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const usePages = !!item?.pageCount;

  useEffect(() => {
    if (!item) return;
    setError(null);
    listSessions(db, item.id).then((s) => {
      const open = openSession(s);
      setSessionId(open?.id ?? null);
      const v = usePages ? open?.progressPages : open?.progressPercent;
      setValue(v != null ? String(Math.round(v)) : '');
    });
  }, [db, item, usePages]);

  const save = async () => {
    if (!sessionId || !item) return onClose();
    const n = value.trim() === '' ? null : Number(value.replace(',', '.'));
    if (n != null && (!Number.isFinite(n) || n < 0 || (usePages ? n > item.pageCount! : n > 100))) {
      setError(t.session.errors.progress_range);
      return;
    }
    await updateSession(db, sessionId, usePages ? { progressPages: n == null ? null : Math.round(n) } : { progressPercent: n });
    toast(t.common.saved);
    onClose();
  };

  return (
    <Sheet visible={!!item} onClose={onClose} title={t.book.setProgress} footer={<Button label={t.common.save} onPress={save} />}>
      <View style={{ paddingHorizontal: 8 }}>
        <Text variant="meta" muted style={{ marginBottom: 12 }} numberOfLines={2}>
          {item?.title}
        </Text>
        <TextField
          label={usePages ? `${t.book.currentPage} (max. ${item?.pageCount})` : t.book.currentPercent}
          value={value}
          onChangeText={setValue}
          keyboardType="number-pad"
          autoFocus
          error={error}
          onSubmitEditing={save}
          returnKeyType="done"
        />
      </View>
    </Sheet>
  );
}
