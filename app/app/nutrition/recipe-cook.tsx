import { useLocalSearchParams } from 'expo-router';

import { RecipeCookScreen } from '@/components/nutrition/recipe/RecipeCookScreen';

export default function RecipeCookRoute() {
  const { id, servings, step } = useLocalSearchParams<{
    id?: string;
    servings?: string;
    step?: string;
  }>();

  return (
    <RecipeCookScreen
      mealId={typeof id === 'string' ? id : ''}
      servingsParam={typeof servings === 'string' ? servings : undefined}
      stepParam={typeof step === 'string' ? step : undefined}
    />
  );
}
