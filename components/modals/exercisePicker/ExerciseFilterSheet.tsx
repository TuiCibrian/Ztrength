import { BottomPopUp } from '@/components/BottomPopUp';
import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';

type ExerciseFilterSheetProps<T extends string> = {
  visible: boolean;
  title: string;
  allLabel: string;
  options: readonly { id: T; label: string }[];
  selected: T | null;
  onSelect: (id: T | null) => void;
  onClose: () => void;
};

export function ExerciseFilterSheet<T extends string>({
  visible,
  title,
  allLabel,
  options,
  selected,
  onSelect,
  onClose,
}: ExerciseFilterSheetProps<T>) {
  const rows = [{ id: null, label: allLabel }, ...options];

  return (
    <BottomPopUp visible={visible} onClose={onClose} title={title}>
      <ListGroup>
        {rows.map((row) => (
          <ListRow
            key={row.id ?? 'all'}
            variant="grouped"
            title={row.label}
            selected={row.id === selected}
            onPress={() => {
              onSelect(row.id);
              onClose();
            }}
          />
        ))}
      </ListGroup>
    </BottomPopUp>
  );
}
