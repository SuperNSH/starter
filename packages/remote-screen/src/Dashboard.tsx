import { View } from "nsh";
import { createQuery } from "nsh-query";
import { API, getJson, type Metric } from "./api";
import { Button, Card, Muted, Problem, Row } from "./ui";

export const dashboardKey = ["dashboard"] as const;

export function Dashboard() {
  const metrics = createQuery<Metric[]>(() => ({
    queryKey: dashboardKey,
    staleTime: 30_000,
    retry: false,
    queryFn: ({ signal }) => getJson<Metric[]>(`${API}/metrics`, signal),
  }));
  return (
    <Card>
      <If when={metrics.isPending}>
        <Muted>Loading metrics…</Muted>
      </If>
      <If when={metrics.error}>
        {(error) => (
          <View class="gap-2">
            <Problem>{`Couldn't load the dashboard: ${String(error())}`}</Problem>
            <Button label="Try again" variant="outline" onPress={() => void metrics.refetch()} />
          </View>
        )}
      </If>
      <If when={metrics.isSuccess}>
        <Each of={metrics.data ?? []} key={(metric) => metric.id}>
          {(metric) => <Row label={metric().label} value={metric().value} />}
        </Each>
        <Button
          label="Refresh"
          variant="outline"
          disabled={metrics.isFetching}
          onPress={() => void metrics.refetch()}
        />
      </If>
    </Card>
  );
}
