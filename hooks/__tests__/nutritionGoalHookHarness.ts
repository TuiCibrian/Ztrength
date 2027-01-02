import { Subject } from 'rxjs';

export type FakeTable = {
  name: string;
  subject: Subject<unknown>;
  unsubscribe: jest.Mock;
  query: unknown[];
  columns: string[] | null;
};

export function createFakeDatabase() {
  const subscribed: FakeTable[] = [];

  const get = jest.fn((name: string) => ({
    query: jest.fn((...clauses: unknown[]) => {
      const observeSource = (columns: string[] | null = null) => ({
        subscribe: (observer: { next?: (value: unknown) => void }) => {
          const subject = new Subject<unknown>();
          const unsubscribe = jest.fn();
          const subscription = subject.subscribe(observer);
          subscribed.push({ name, subject, unsubscribe, query: clauses, columns });
          observer.next?.([]);

          return {
            unsubscribe: () => {
              unsubscribe();
              subscription.unsubscribe();
            },
          };
        },
      });

      return {
        observe: () => observeSource(),
        observeWithColumns: (columns: string[]) => observeSource(columns),
      };
    }),
  }));

  return {
    database: { get },
    subscribed,
    subscriptionsTo: (name: string) => subscribed.filter((entry) => entry.name === name),
  };
}

export function whereCondition(entry: FakeTable, field: string): unknown {
  const clause = entry.query.find((item: any) => item?.kind === 'where' && item.field === field) as
    { condition?: unknown } | undefined;
  return clause?.condition;
}

export function fakeGoal(id: string, isDynamic = false) {
  return { id, isDynamic } as never;
}
