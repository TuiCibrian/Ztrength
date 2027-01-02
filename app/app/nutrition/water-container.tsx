import { useLocalSearchParams } from 'expo-router';

import { WaterContainerEditor } from '@/components/water/WaterContainerEditor';

export default function WaterContainerScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();

  return <WaterContainerEditor containerId={id ?? ''} />;
}
