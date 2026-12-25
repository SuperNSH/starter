import { cleanup, effect, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { useMutation, useQuery, type Mutation } from "nsh-query";
import { GroupRow } from "../../ui/GroupCard";
import { Badge } from "../../ui/Layout";
import { ChoiceButton } from "../../ui/Button";
import { SwitchRow } from "../../ui/Controls";
import { TextField } from "../../ui/Field";
import * as design from "../../ui/Design";
import { Muted } from "../../ui/Text";
import { LabAction, LabCard, LabRow, Readout, StatusBadge } from "./parts";
import { DEFAULT_STALE_MS, labClient, labKey } from "./queries";
import { addTodo, readDetail, readTodos } from "./api";
import { cacheTick, labState, type Todo } from "./state";

const PENDING_ID = -1;
const ITEMS = [1, 2, 3, 4, 5];

export function MutationCard(): JSX.Element {
  const force = signal(false);
  const title = signal("");
  const rollback = signal<string | null>(null);
  const todos = useQuery(
    () => ({ queryKey: labKey("todos"), queryFn: readTodos, staleTime: DEFAULT_STALE_MS }),
    labClient,
  );
  let placeholder: Mutation<Todo, Error, string, unknown> | null = null;
  effect(() => {
    const timer = setTimeout(() => {
      placeholder = labClient.getMutationCache().build(labClient, { mutationFn: (value: string) => addTodo(value, force()) });
    }, 0);
    cleanup(() => {
      clearTimeout(timer);
      if (placeholder !== null) labClient.getMutationCache().remove(placeholder);
      placeholder = null;
    });
  });
  const add = useMutation<Todo, Error, string, { previous: Todo[] }>(
    () => ({
      mutationFn: (value: string) => addTodo(value, force()),
      onMutate: async (value: string) => {
        if (placeholder !== null) {
          labClient.getMutationCache().remove(placeholder);
          placeholder = null;
        }
        await labClient.cancelQueries({ queryKey: labKey("todos") });
        const previous = labClient.getQueryData<Todo[]>(labKey("todos")) ?? [];
        labClient.setQueryData<Todo[]>(labKey("todos"), [...previous, { id: PENDING_ID, title: value }]);
        rollback.set(null);
        return { previous };
      },
      onError: (error: Error, _value: string, context?: { previous: Todo[] }) => {
        if (context) labClient.setQueryData<Todo[]>(labKey("todos"), context.previous);
        rollback.set(error.message);
      },
      onSettled: () => void labClient.invalidateQueries({ queryKey: labKey("todos") }),
    }),
    labClient,
  );
  const status = () => (add.isPending ? t("query_lab.mutation.loading") : add.isError ? t("query_lab.mutation.failed") : add.isSuccess ? t("query_lab.mutation.saved") : t("query_lab.mutation.idle"));
  return (
    <LabCard testID="query_lab-mutation" title="query_lab.mutation.title">
      <SwitchRow label={t("query_lab.mutation.force")} checked={() => force()} onChange={(on) => force.set(on)} />
      <LabRow>
        <View class="flex-1" style={{ minWidth: design.layout.factMin, maxWidth: design.layout.fieldMax }}>
          <TextField
            value={title()}
            accessibilityLabel={t("query_lab.mutation.placeholder")}
            placeholder={t("query_lab.mutation.placeholder")}
            onChange={(text) => title.set(text)}
          />
        </View>
        <View class="flex-row gap-2">
          <LabAction
            name="Add todo"
            disabled={title().trim() === ""}
            label={t("query_lab.mutation.add")}
            onPress={() => {
              const value = title();
              title.set("");
              add.mutate(value);
            }}
          />
          <LabAction name="Invalidate todos" label={t("query_lab.mutation.invalidate")} onPress={() => void labClient.invalidateQueries({ queryKey: labKey("todos") })} />
        </View>
      </LabRow>
      <LabRow>
        <View>
          <StatusBadge status={!todos.isFetching ? "success" : todos.data === undefined ? "loadingEmpty" : "loadingWithData"} />
        </View>
        <Muted>{status()}</Muted>
      </LabRow>
      {() => (rollback() === null ? null : <Readout testID="query_lab-rollback" text={t("query_lab.mutation.rolled_back", { error: rollback() ?? "" })} />)}
      {() => (
        <View class="flex-col">
          {(todos.data ?? []).map((todo, index) => (
            <GroupRow
              first={index === 0}
              label={todo.title}
              control={todo.id === PENDING_ID ? <Badge tone="neutral">{t("query_lab.mutation.saving")}</Badge> : undefined}
            />
          ))}
        </View>
      )}
    </LabCard>
  );
}

function prefetchDetail(id: number): Promise<void> {
  return labClient.prefetchQuery({
    queryKey: labKey("detail", String(id)),
    queryFn: () => readDetail(id),
    staleTime: DEFAULT_STALE_MS,
  });
}

export function PrefetchCard(): JSX.Element {
  const selected = signal(ITEMS[0]);
  const detail = useQuery(
    () => ({
      queryKey: labKey("detail", String(selected())),
      queryFn: () => readDetail(selected()),
      staleTime: DEFAULT_STALE_MS,
    }),
    labClient,
  );
  const readout = () => {
    if (detail.data === undefined) return t("query_lab.prefetch.loading", { n: selected() });
    return t("query_lab.prefetch.read", { n: selected(), read: detail.data.read });
  };
  return (
    <LabCard testID="query_lab-prefetch" title="query_lab.prefetch.title">
      <View class="flex-row flex-wrap gap-2">
        {ITEMS.map((id) => (
          <View onMouseEnter={() => void prefetchDetail(id)}>
            <ChoiceButton
              name={t("query_lab.prefetch.item", { n: id })}
              selected={selected() === id}
              onPress={() => selected.set(id)}
            >
              {() => {
                cacheTick();
                const cached = labClient.getQueryData(labKey("detail", String(id))) !== undefined;
                const item = t("query_lab.prefetch.item", { n: id });
                return cached ? t("query_lab.prefetch.cached", { item }) : item;
              }}
            </ChoiceButton>
          </View>
        ))}
      </View>
      <LabRow>
        <Readout testID="query_lab-detail" text={readout()} />
        <View>
          {() => {
            cacheTick();
            return <Muted>{t("query_lab.prefetch.reads", { n: labState().detailReads })}</Muted>;
          }}
        </View>
      </LabRow>
      <LabAction name="Invalidate details" label={t("query_lab.prefetch.invalidate")} onPress={() => void labClient.invalidateQueries({ queryKey: labKey("detail") })} />
    </LabCard>
  );
}
