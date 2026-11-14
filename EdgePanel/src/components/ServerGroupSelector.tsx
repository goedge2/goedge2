import { useQuery } from "@tanstack/react-query";
import { Select, type SelectProps } from "antd";
import type { FindAllEnabledServerGroupsResponse } from "@/pb/service_server_group_pb";
import { serverQueryKeys } from "@/queries/keys";
import { listServerGroups } from "@/services/servers";
import { useIntl } from "@umijs/max";

type ServerGroupSelectorProps = Pick<SelectProps, "value" | "onChange" | "mode" | "placeholder"> & {
  userId?: string;
  includeUngrouped?: boolean;
};

export function ServerGroupSelector({ userId = "0", includeUngrouped = false, ...props }: ServerGroupSelectorProps) {
  const intl = useIntl();
  const params = new URLSearchParams({ userId });
  const query = useQuery<FindAllEnabledServerGroupsResponse>({
    queryKey: userId === "0" ? serverQueryKeys.groupsBase() : serverQueryKeys.groups(params),
    queryFn: () => listServerGroups(params),
  });
  const options = (query.data?.serverGroups ?? []).map((group) => ({ label: group.name, value: String(group.id) }));
  if (includeUngrouped) {
    options.unshift({ label: intl.formatMessage({ id: "selector.ungrouped" }), value: "-1" });
  }

  return (
    <Select
      allowClear
      showSearch={{ optionFilterProp: "label" }}
      placeholder={intl.formatMessage({ id: "selector.serverGroup" })}
      loading={query.isFetching}
      status={query.isError ? "error" : undefined}
      notFoundContent={query.isError ? intl.formatMessage({ id: "selector.serverGroupError" }) : undefined}
      onOpenChange={(open) => {
        if (open && query.isError) void query.refetch();
      }}
      options={options}
      {...props}
    />
  );
}
