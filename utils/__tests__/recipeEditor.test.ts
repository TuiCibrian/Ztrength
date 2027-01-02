import {
  moveRecipeStep,
  parseRecipeMinutesText,
  parseStepTimerText,
  recipeStepTimerInput,
} from '@/utils/recipeEditor';
import { recipeRules } from '@/utils/recipeMeta';

describe('recipe editor helpers', () => {
  it('reorders steps up and down without losing or duplicating any', () => {
    const steps = ['a', 'b', 'c'];
    expect(moveRecipeStep(steps, 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveRecipeStep(steps, 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveRecipeStep(steps, 0, -1)).toEqual(steps);
    expect(moveRecipeStep(steps, 2, 1)).toEqual(steps);
  });

  it('reads an optional total time in the locale separator', () => {
    expect(parseRecipeMinutesText('', '.')).toEqual({ value: null, valid: true });
    expect(parseRecipeMinutesText('35', '.')).toEqual({ value: 35, valid: true });
    expect(parseRecipeMinutesText(String(recipeRules.minTotalMinutes), '.')).toEqual({
      value: recipeRules.minTotalMinutes,
      valid: true,
    });
    expect(parseRecipeMinutesText('1.5', '.')).toEqual({ value: null, valid: false });
    expect(parseRecipeMinutesText('0', '.')).toEqual({ value: null, valid: false });
    expect(parseRecipeMinutesText('  ', ',')).toEqual({ value: null, valid: true });
    expect(parseRecipeMinutesText(String(recipeRules.maxTotalMinutes + 1), '.')).toEqual({
      value: null,
      valid: false,
    });
  });

  it('turns optional timer minutes into seconds', () => {
    expect(parseStepTimerText('', ',')).toEqual({ value: null, valid: true });
    expect(parseStepTimerText('8', '.')).toEqual({ value: 480, valid: true });
    expect(parseStepTimerText('1,5', ',')).toEqual({ value: 90, valid: true });
    expect(parseStepTimerText('0', '.')).toEqual({ value: null, valid: false });
    expect(parseStepTimerText('abc', '.')).toEqual({ value: null, valid: false });
    expect(parseStepTimerText(String(recipeRules.maxTimerSeconds / 60 + 1), '.')).toEqual({
      value: null,
      valid: false,
    });
  });

  it('shows stored timer seconds back as editable minutes', () => {
    expect(recipeStepTimerInput(null)).toBe('');
    expect(recipeStepTimerInput(0)).toBe('');
    expect(recipeStepTimerInput(480)).toBe('8');
    expect(recipeStepTimerInput(90)).toBe('1.5');
  });
});
