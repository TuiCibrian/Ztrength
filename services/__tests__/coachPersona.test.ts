import { COACH_PRESETS } from '@/constants/coachPersonas';
import { SettingsService } from '@/database/services/SettingsService';
import { settingsGetMock } from '@/database/services/__tests__/settingsGetMock';
import { getActiveCoachPersona } from '@/services/coachPersona';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));

describe('getActiveCoachPersona', () => {
  it('uses the picked preset', async () => {
    SettingsService.get = settingsGetMock({ coachPersona: 'cthulhu' });

    expect(await getActiveCoachPersona('openai')).toMatchObject({
      id: 'cthulhu',
      promptName: COACH_PRESETS.cthulhu.promptName,
    });
  });

  it('uses the custom persona once it is complete', async () => {
    SettingsService.get = settingsGetMock({
      coachPersona: 'custom',
      coachCustomPersona: { name: 'Atlas', voice: 'Calm.', avatar: '' },
    });

    expect(await getActiveCoachPersona('gateway')).toMatchObject({
      id: 'custom',
      promptName: 'Atlas',
      nameKey: null,
    });
  });

  it('falls back to Coach for a custom pick that is still empty', async () => {
    SettingsService.get = settingsGetMock({ coachPersona: 'custom' });

    expect(await getActiveCoachPersona('gemini')).toMatchObject({ id: 'coach' });
  });

  it('gives on-device AI Coach whatever was picked', async () => {
    SettingsService.get = settingsGetMock({ coachPersona: 'dracula' });

    expect(await getActiveCoachPersona('on-device')).toMatchObject({ id: 'coach' });
  });

  it('falls back to Coach when the settings cannot be read', async () => {
    SettingsService.get = jest.fn().mockRejectedValue(new Error('db not ready'));
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(await getActiveCoachPersona('gemini')).toMatchObject({ id: 'coach' });
    error.mockRestore();
  });
});
