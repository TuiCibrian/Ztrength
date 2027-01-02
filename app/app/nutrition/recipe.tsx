import { useLocalSearchParams } from 'expo-router';

import { RecipeScreen } from '@/components/nutrition/recipe/RecipeScreen';

export default function RecipeRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();

  return <RecipeScreen mealId={typeof id === 'string' ? id : ''} />;
}
