import type { UploadErrorLike } from '@/services/sync/uploader';

export type MockSupabaseResponse = {
  data: Record<string, unknown>[] | null;
  error: UploadErrorLike | null;
  status?: number;
};

export type MockSupabaseTableState = {
  upsertResponses: MockSupabaseResponse[];
  updateResponses: MockSupabaseResponse[];
  calls: {
    action: 'upsert' | 'update';
    table: string;
    payload: Record<string, unknown>;
    eq?: { column: string; value: string };
    returning?: string;
  }[];
};

export type MockSupabaseClient = {
  state: MockSupabaseTableState;
  from(table: string): {
    upsert(row: Record<string, unknown>): { select(column: string): Promise<MockSupabaseResponse> };
    update(changes: Record<string, unknown>): {
      eq(column: string, value: string): { select(column: string): Promise<MockSupabaseResponse> };
    };
  };
};

function nextResponse(
  queue: MockSupabaseResponse[],
  fallbackRow?: Record<string, unknown>,
): MockSupabaseResponse {
  return (
    queue.shift() ?? {
      data: fallbackRow ? [fallbackRow] : [],
      error: null,
      status: 200,
    }
  );
}

/**
 * Chainable Supabase write mock for uploader tests. Responses can be queued per test
 * with upsertResponses/updateResponses; every call is recorded for assertions.
 */
export function createMockSupabaseClient(
  options: {
    upsertResponses?: MockSupabaseResponse[];
    updateResponses?: MockSupabaseResponse[];
  } = {},
): MockSupabaseClient {
  const state: MockSupabaseTableState = {
    upsertResponses: [...(options.upsertResponses ?? [])],
    updateResponses: [...(options.updateResponses ?? [])],
    calls: [],
  };

  return {
    state,
    from(table) {
      return {
        upsert(row) {
          return {
            async select(column) {
              state.calls.push({ action: 'upsert', table, payload: row, returning: column });
              return nextResponse(state.upsertResponses, { id: row.id, user_id: row.user_id });
            },
          };
        },
        update(changes) {
          return {
            eq(column, value) {
              return {
                async select(returning) {
                  state.calls.push({
                    action: 'update',
                    table,
                    payload: changes,
                    eq: { column, value },
                    returning,
                  });
                  return nextResponse(state.updateResponses, {
                    id: value,
                    user_id: value,
                  });
                },
              };
            },
          };
        },
      };
    },
  };
}
