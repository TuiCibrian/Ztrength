import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

export function Tappable(props: ComponentProps<typeof Pressable>) {
  return <Pressable {...props} />;
}
