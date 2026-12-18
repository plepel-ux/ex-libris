import { Check, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { addGenre, listGenres } from '../../data/repositories/books';
import { useQuery } from '../../lib/query';
import { t } from '../../strings/de';
import { Button } from '../../ui/Button';
import { TextField } from '../../ui/controls';
import { Sheet, SheetItem } from '../../ui/Sheet';
import { useApp } from '../app/AppProvider';

export function useGenres() {
  const { db } = useApp();
  return useQuery(['books'], () => listGenres(db)).data ?? [];
}

export function GenrePicker({ visible, value, onClose, onChange }: { visible: boolean; value: string | null; onClose: () => void; onChange: (id: string | null) => void }) {
  const { db } = useApp();
  const genres = useGenres();
  const [newName, setNewName] = useState('');
  const pick = (id: string | null) => {
    onChange(id);
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={t.form.genre}>
      <SheetItem label="–" onPress={() => pick(null)} selected={value == null} />
      {genres.map((g) => (
        <SheetItem key={g.id} label={g.name} onPress={() => pick(g.id)} selected={g.id === value} icon={g.id === value ? Check : undefined} />
      ))}
      <View style={{ paddingHorizontal: 8, paddingTop: 16 }}>
        <TextField label={t.form.newGenre} value={newName} onChangeText={setNewName} />
        <Button
          label={t.form.newGenre}
          icon={Plus}
          variant="secondary"
          disabled={!newName.trim()}
          onPress={async () => {
            const id = await addGenre(db, newName);
            setNewName('');
            pick(id);
          }}
        />
      </View>
    </Sheet>
  );
}
