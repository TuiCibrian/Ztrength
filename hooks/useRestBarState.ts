import { useState } from 'react';

export type RestBarState = ReturnType<typeof useRestBarState>;

export function useRestBarState({
  view,
  resting,
  restId,
  autoStart,
}: {
  view: 'inline' | 'guided';
  resting: boolean;
  restId: number;
  autoStart: boolean;
}) {
  const [panel, setPanel] = useState<{ restId: number; expanded: boolean } | null>(null);
  const [idleChoice, setIdleChoice] = useState<boolean | null>(null);
  const expanded = panel?.restId === restId ? panel.expanded : resting && view === 'guided';
  const idleVisible = view === 'guided' || (idleChoice ?? !autoStart);
  const toggleExpanded = () => setPanel({ restId, expanded: !expanded });

  return {
    expanded,
    visible: resting || idleVisible,
    toggleExpanded,
    pressClock: () => (resting ? toggleExpanded() : setIdleChoice(!idleVisible)),
    resetIdle: () => setIdleChoice(null),
  };
}
