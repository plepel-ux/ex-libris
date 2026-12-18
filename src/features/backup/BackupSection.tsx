import { useSQLiteContext } from 'expo-sqlite';
import { Archive, FileSpreadsheet, FolderDown, RotateCcw, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { formatDate, toIsoDate } from '../../lib/dates';
import { createBackupFile, createCsvFile, cleanup, pickBackup, restoreBackup, saveToFolder, shareFile, type ExportFile } from '../../storage/backup/files';
import { BackupError } from '../../storage/backup/format';
import { t } from '../../strings/de';
import { space } from '../../theme';
import { Sheet, SheetItem } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { useApp } from '../app/AppProvider';
import { APP_VERSION } from '../app/config';

const localDate = (iso: string) => formatDate(toIsoDate(new Date(iso)));

/** Backup, restore and CSV export (SPEC 10). */
export function BackupSection() {
  const sqlite = useSQLiteContext();
  const { db, settings, setSetting, toast } = useApp();
  const [pending, setPending] = useState<{ file: ExportFile; isBackup: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const create = (isBackup: boolean) =>
    run(async () => {
      try {
        const file = isBackup ? await createBackupFile(db, APP_VERSION) : await createCsvFile(db);
        setPending({ file, isBackup });
      } catch {
        toast(t.settings.backupFailed);
      }
    });

  const finish = async (how: 'folder' | 'share') => {
    if (!pending) return;
    const { file, isBackup } = pending;
    setPending(null);
    try {
      if (how === 'folder') {
        const ok = await saveToFolder(file);
        if (!ok) return;
      } else {
        await shareFile(file);
      }
      if (isBackup) await setSetting('lastBackupAt', new Date().toISOString());
      toast(isBackup ? t.settings.backupDone : t.common.saved);
    } catch {
      toast(t.settings.backupFailed);
    }
  };

  const restore = () =>
    run(async () => {
      try {
        const contents = await pickBackup();
        if (!contents) return;
        const { manifest } = contents;
        Alert.alert(
          t.settings.restoreConfirmTitle,
          t.settings.restoreConfirm(manifest.counts.books, manifest.counts.reading_sessions, contents.covers.size, localDate(manifest.createdAt)),
          [
            { text: t.common.cancel, style: 'cancel' },
            {
              text: t.settings.restoreAction,
              style: 'destructive',
              onPress: async () => {
                setBusy(true);
                try {
                  const { missingCovers } = await restoreBackup(sqlite, db, contents);
                  toast(missingCovers ? `${t.settings.restoreDone} ${t.settings.restoreMissingCovers(missingCovers)}` : t.settings.restoreDone);
                } catch {
                  Alert.alert(t.errors.generic, t.settings.restoreFailed);
                } finally {
                  setBusy(false);
                }
              },
            },
          ],
        );
      } catch (e) {
        Alert.alert(t.settings.restore, e instanceof BackupError ? t.settings.backupErrors[e.code] : t.errors.generic);
      }
    });

  return (
    <View>
      <Text variant="meta" muted style={{ paddingHorizontal: space.page, marginBottom: space.sm }}>
        {busy ? t.settings.working : t.settings.lastBackup(settings.lastBackupAt ? localDate(settings.lastBackupAt) : null)}
      </Text>
      <SheetItem label={t.settings.createBackup} icon={Archive} onPress={() => create(true)} detail={t.settings.backupDetail} />
      <SheetItem label={t.settings.restore} icon={RotateCcw} onPress={restore} />
      <SheetItem label={t.settings.exportCsv} icon={FileSpreadsheet} onPress={() => create(false)} />

      <Sheet
        visible={!!pending}
        onClose={() => {
          if (pending) cleanup(pending.file);
          setPending(null);
        }}
        title={pending?.file.name}
      >
        <SheetItem label={t.settings.saveToFolder} icon={FolderDown} onPress={() => finish('folder')} detail={t.settings.saveToFolderDetail} />
        <SheetItem label={t.settings.share} icon={Share2} onPress={() => finish('share')} detail={t.settings.shareDetail} />
      </Sheet>
    </View>
  );
}
