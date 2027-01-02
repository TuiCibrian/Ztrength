import { readFileSync } from 'fs';
import { join } from 'path';

const WORKOUTS = readFileSync(
  join(process.cwd(), 'app', 'app', '(tabs)', 'workout', 'workouts.tsx'),
  'utf8'
);
const DETAILS_MENU = readFileSync(
  join(process.cwd(), 'components', 'WorkoutDetailsMenu.tsx'),
  'utf8'
);

describe('workouts screen modal hand-offs', () => {
  it('does not hide sibling modal warnings for the whole screen', () => {
    expect(WORKOUTS).not.toMatch(/eslint-disable\s+local\/no-sibling-modals/);
  });

  it('nests the folder name sheet inside the menu that opens it', () => {
    expect(WORKOUTS).toMatch(
      /folderModal\?\.origin === 'screenMenu' \? renderFolderNameModal\(\) : undefined/
    );
    expect(WORKOUTS).toMatch(
      /folderModal\?\.origin === 'folderMenu' \? renderFolderNameModal\(\) : undefined/
    );
    expect(WORKOUTS).toMatch(
      /testID: 'folder-menu-rename',\s+keepOpenOnPress: true,\s+onPress: \(\) => \{\s+setFolderModal\(\{\s+mode: 'rename',\s+folderId: folderMenuFolder\.id,\s+origin: 'folderMenu',\s+\}\);\s+\},/
    );
    expect(WORKOUTS).toMatch(
      /testID: 'workouts-new-folder',\s+keepOpenOnPress: true,\s+onPress: \(\) => \{\s+setFolderModal\(\{ mode: 'create', origin: 'screenMenu' \}\);\s+\},/
    );
  });

  it('nests the move-to-folder sheet inside the workout menu', () => {
    expect(WORKOUTS).toMatch(
      /nestedModals=\{\s+moveFolderTarget \? \(\s+<BottomPopUpMenu\s+visible\s+onClose=\{\(\) => \{\s+setMoveFolderTarget\(null\);\s+setIsMenuVisible\(false\);\s+\}\}/
    );
    expect(DETAILS_MENU).toMatch(
      /testID: 'workout-details-move-to-folder',\s+keepOpenOnPress: true,\s+onPress: \(\) => onMoveToFolder\(\),/
    );
    expect(DETAILS_MENU).toContain('nestedModals={nestedModals}');
  });
});
