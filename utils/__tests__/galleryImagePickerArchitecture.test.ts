import { readFileSync, readdirSync } from 'fs';
import { join, relative } from 'path';

const repositoryRoot = join(__dirname, '..', '..');
const ignoredDirectories = new Set([
  '.expo',
  '.git',
  'android',
  'coverage',
  'dist',
  'ios',
  'node_modules',
]);

const sharedGalleryPicker = 'utils/galleryImagePicker.ts';
const cameraOnlyImagePickerHelpers = [
  'utils/personalPhotoPicker.ts',
  'utils/personalPhotoPicker.web.ts',
];
const expoImagePickerImportPattern =
  /(?:\bfrom\s+|\brequire\s*\(\s*|\bimport\s*\(\s*|\bimport\s+)['"]expo-image-picker['"]/;
const directGalleryPickPattern = /\blaunchImageLibraryAsync\b/;
const libraryPermissionPattern =
  /\b(?:requestMediaLibraryPermissionsAsync|getMediaLibraryPermissionsAsync|useMediaLibraryPermissions)\b/;
const legacyPickerPattern = /legacy\s*:\s*true/;

type SourceFile = { path: string; source: string };

function normalizePath(path: string): string {
  return path.replace(/\\/g, '/');
}

function productionTypeScriptFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      if (
        entry.name === '__tests__' ||
        entry.name.startsWith('.') ||
        ignoredDirectories.has(entry.name)
      ) {
        return [];
      }
      return productionTypeScriptFiles(path);
    }

    return /\.(?:ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

function repositoryRelativePath(path: string): string {
  return normalizePath(relative(repositoryRoot, path));
}

function source(path: string): string {
  return readFileSync(join(repositoryRoot, path), 'utf8');
}

function scanProductionFiles(): SourceFile[] {
  return productionTypeScriptFiles(repositoryRoot).map((path) => ({
    path: repositoryRelativePath(path),
    source: readFileSync(path, 'utf8'),
  }));
}

function importsExpoImagePicker(sourceText: string): boolean {
  return expoImagePickerImportPattern.test(sourceText);
}

function filesImportingExpoImagePicker(files: SourceFile[]): string[] {
  return files
    .filter((file) => importsExpoImagePicker(file.source))
    .map((file) => normalizePath(file.path))
    .sort();
}

function galleryPickerBoundaryViolations(files: SourceFile[]): string[] {
  return files.flatMap((file) => {
    const path = normalizePath(file.path);
    const violations: string[] = [];

    if (
      importsExpoImagePicker(file.source) &&
      path !== sharedGalleryPicker &&
      !cameraOnlyImagePickerHelpers.includes(path)
    ) {
      violations.push(
        `${path}: imports expo-image-picker outside the shared gallery picker or camera-only helpers`
      );
    }

    if (path !== sharedGalleryPicker && directGalleryPickPattern.test(file.source)) {
      violations.push(`${path}: calls launchImageLibraryAsync outside ${sharedGalleryPicker}`);
    }

    if (libraryPermissionPattern.test(file.source)) {
      violations.push(`${path}: asks for media-library permission`);
    }

    if (legacyPickerPattern.test(file.source)) {
      violations.push(`${path}: enables the legacy picker`);
    }

    return violations;
  });
}

describe('gallery picker architecture', () => {
  const productionFiles = scanProductionFiles();

  it('keeps expo-image-picker access behind the shared gallery picker and camera-only helpers', () => {
    expect(filesImportingExpoImagePicker(productionFiles)).toEqual([
      'utils/galleryImagePicker.ts',
      'utils/personalPhotoPicker.ts',
      'utils/personalPhotoPicker.web.ts',
    ]);
  });

  it('restricts gallery/library pick APIs to the shared gallery picker', () => {
    expect(galleryPickerBoundaryViolations(productionFiles)).toEqual([]);
  });

  it('does not restore permission prompts or the legacy document picker', () => {
    const pickerSource = source('utils/galleryImagePicker.ts');

    expect(pickerSource).not.toContain('requestMediaLibraryPermissionsAsync');
    expect(pickerSource).not.toMatch(/legacy\s*:\s*true/);
  });

  describe('gallery boundary guard', () => {
    const sharedPickerFixture: SourceFile = {
      path: sharedGalleryPicker,
      source:
        "import * as ImagePicker from 'expo-image-picker';\nexport const pick = () => ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });",
    };
    const nativeCameraHelperFixture: SourceFile = {
      path: 'utils/personalPhotoPicker.ts',
      source:
        "import * as ImagePicker from 'expo-image-picker';\nimport { pickImageFromGallery } from '@/utils/galleryImagePicker';\nexport const take = () => ImagePicker.launchCameraAsync();\nexport const pick = () => pickImageFromGallery();",
    };
    const webCameraHelperFixture: SourceFile = {
      path: 'utils/personalPhotoPicker.web.ts',
      source:
        "import * as ImagePicker from 'expo-image-picker';\nimport { pickImageFromGallery } from '@/utils/galleryImagePicker';\nexport const take = () => ImagePicker.launchCameraAsync();\nexport const pick = () => pickImageFromGallery();",
    };

    it('accepts the shared picker and the camera-only helpers', () => {
      expect(
        galleryPickerBoundaryViolations([
          sharedPickerFixture,
          nativeCameraHelperFixture,
          webCameraHelperFixture,
        ])
      ).toEqual([]);
    });

    it('rejects a direct gallery pick from a new caller', () => {
      const callerFixture: SourceFile = {
        path: 'components/modals/NewImageModal.tsx',
        source:
          "import * as ImagePicker from 'expo-image-picker';\nexport const pick = () => ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });",
      };

      expect(
        galleryPickerBoundaryViolations([
          sharedPickerFixture,
          nativeCameraHelperFixture,
          callerFixture,
        ])
      ).toEqual([
        'components/modals/NewImageModal.tsx: imports expo-image-picker outside the shared gallery picker or camera-only helpers',
        'components/modals/NewImageModal.tsx: calls launchImageLibraryAsync outside utils/galleryImagePicker.ts',
      ]);
    });

    it('rejects a direct gallery pick from a camera-only helper', () => {
      const cameraHelperFixture: SourceFile = {
        path: 'utils/personalPhotoPicker.ts',
        source:
          "import * as ImagePicker from 'expo-image-picker';\nexport const take = () => ImagePicker.launchCameraAsync();\nexport const pick = () => ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });",
      };

      expect(galleryPickerBoundaryViolations([sharedPickerFixture, cameraHelperFixture])).toEqual([
        'utils/personalPhotoPicker.ts: calls launchImageLibraryAsync outside utils/galleryImagePicker.ts',
      ]);
    });

    it('rejects a direct gallery pick even when the helper path uses Windows separators', () => {
      const cameraHelperFixture: SourceFile = {
        path: 'utils\\personalPhotoPicker.ts',
        source:
          "import * as ImagePicker from 'expo-image-picker';\nexport const pick = () => ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });",
      };

      expect(galleryPickerBoundaryViolations([sharedPickerFixture, cameraHelperFixture])).toEqual([
        'utils/personalPhotoPicker.ts: calls launchImageLibraryAsync outside utils/galleryImagePicker.ts',
      ]);
    });

    it('rejects a direct gallery pick without an expo-image-picker import', () => {
      const callerFixture: SourceFile = {
        path: 'hooks/useDirectGalleryPick.ts',
        source: 'export const pick = () => launchImageLibraryAsync({ mediaTypes: ["images"] });',
      };

      expect(galleryPickerBoundaryViolations([sharedPickerFixture, callerFixture])).toEqual([
        'hooks/useDirectGalleryPick.ts: calls launchImageLibraryAsync outside utils/galleryImagePicker.ts',
      ]);
    });

    it('rejects a new expo-image-picker import that is not a camera-only helper', () => {
      const callerFixture: SourceFile = {
        path: 'utils/newCameraHelper.ts',
        source:
          "import * as ImagePicker from 'expo-image-picker';\nexport const take = () => ImagePicker.launchCameraAsync();",
      };

      expect(galleryPickerBoundaryViolations([sharedPickerFixture, callerFixture])).toEqual([
        'utils/newCameraHelper.ts: imports expo-image-picker outside the shared gallery picker or camera-only helpers',
      ]);
    });

    it('rejects media-library permission prompts outside or inside the shared picker', () => {
      const sharedPickerFixtureWithPrompt: SourceFile = {
        path: sharedGalleryPicker,
        source:
          "import * as ImagePicker from 'expo-image-picker';\nexport const pick = async () => {\n  await ImagePicker.requestMediaLibraryPermissionsAsync();\n  return ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });\n};",
      };
      const callerFixture: SourceFile = {
        path: 'hooks/useGalleryPermission.ts',
        source: 'export const ask = () => getMediaLibraryPermissionsAsync();',
      };

      expect(
        galleryPickerBoundaryViolations([
          sharedPickerFixtureWithPrompt,
          nativeCameraHelperFixture,
          callerFixture,
        ])
      ).toEqual([
        'utils/galleryImagePicker.ts: asks for media-library permission',
        'hooks/useGalleryPermission.ts: asks for media-library permission',
      ]);
    });

    it('rejects the legacy picker flag in any production file', () => {
      const sharedPickerFixtureWithLegacy: SourceFile = {
        path: sharedGalleryPicker,
        source:
          "import * as ImagePicker from 'expo-image-picker';\nexport const pick = () => ImagePicker.launchImageLibraryAsync({ legacy: true });",
      };
      const callerFixture: SourceFile = {
        path: 'hooks/useLegacyGalleryPick.ts',
        source: 'export const options = { legacy: true };',
      };

      expect(
        galleryPickerBoundaryViolations([
          sharedPickerFixtureWithLegacy,
          nativeCameraHelperFixture,
          callerFixture,
        ])
      ).toEqual([
        'utils/galleryImagePicker.ts: enables the legacy picker',
        'hooks/useLegacyGalleryPick.ts: enables the legacy picker',
      ]);
    });
  });

  it.each([
    'components/modals/CoachModal.tsx',
    'hooks/useFoodImageField.ts',
    'components/modals/CreateExerciseModal.tsx',
    'components/modals/CreateMealModal.tsx',
    'hooks/useCoachPersonaPicker.ts',
  ])('%s picks and crops through the shared high-level helper', (path) => {
    const componentSource = source(path);

    expect(componentSource).toContain(
      "import { pickAndCropImageFromGallery } from '@/utils/galleryImagePicker';"
    );
    expect(componentSource).toMatch(/await pickAndCropImageFromGallery\(\)/);
  });

  it('keeps the camera flow on the instrumented low-level picker and crop steps', () => {
    const hookSource = source('hooks/useGalleryCaptureFlow.ts');

    expect(source('hooks/useCameraCaptureFlow.ts')).toContain('useGalleryCaptureFlow({');

    expect(hookSource).toContain(
      "import { pickImagesFromGallery } from '@/utils/galleryImagePicker';"
    );
    expect(hookSource).toMatch(/await pickImagesFromGallery\(/);
    expect(hookSource).toMatch(/await openCropperAsync\(/);
  });
});
