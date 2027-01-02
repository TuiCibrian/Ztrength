import { Children, createContext, Fragment, isValidElement, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PlatedList } from '@/components/skin/PlatedList';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type ListGroupProps = {
  title?: string;
  heading?: string;
  footer?: string;
  children: ReactNode;
  testID?: string;
  flush?: boolean;
};

export const ListGroupContext = createContext<{ flush: boolean; index: number }>({
  flush: false,
  index: 0,
});

export function ListGroup({
  title,
  heading,
  footer,
  children,
  testID,
  flush = false,
}: ListGroupProps) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter((child) => isValidElement(child));
  const plated = isPlated(theme.skin) && !flush;
  const headingNode = heading ? (
    <View className="px-4 pb-1 pt-4">
      <Text className="text-base font-semibold text-text-primary">{heading}</Text>
    </View>
  ) : null;

  return (
    <View testID={testID}>
      {title ? <SectionLabel className="mb-2 px-1">{title}</SectionLabel> : null}
      {plated ? (
        <PlatedList header={headingNode}>
          {rows.map((row, index) => (
            <ListGroupContext.Provider
              key={isValidElement(row) && row.key != null ? row.key : index}
              value={{ flush, index }}
            >
              {row}
            </ListGroupContext.Provider>
          ))}
        </PlatedList>
      ) : (
        <View
          className={
            flush ? undefined : 'overflow-hidden rounded-card border border-border-light bg-bg-tint'
          }
        >
          {headingNode}
          {rows.map((row, index) => (
            <Fragment key={isValidElement(row) && row.key != null ? row.key : index}>
              {index > 0 ? (
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: theme.colors.background.ink10,
                    marginLeft: flush ? theme.spacing.padding.xl : theme.spacing.padding.base,
                  }}
                />
              ) : null}
              <ListGroupContext.Provider value={{ flush, index }}>{row}</ListGroupContext.Provider>
            </Fragment>
          ))}
        </View>
      )}
      {footer ? <Text className="mt-2 px-1 text-xs text-text-tertiary">{footer}</Text> : null}
    </View>
  );
}
