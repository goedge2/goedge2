import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntl } from "@umijs/max";
import { Button, Form, Input, Select, Space, Typography, message } from "antd";

import { clusterQueryKeys } from "@/queries/keys";
import { listDNSDomainRoutes, syncDNSDomainRoutes } from "@/services/nodeDNS";
import { formatErrorMessage } from "@/utils";

const { Text } = Typography;

export function NodeDNSSettingsFields({
  dnsDomainId,
  dnsDomainName,
  namePrefix,
  requireIPAddress = true,
}: {
  dnsDomainId: string;
  dnsDomainName?: string;
  namePrefix?: string;
  requireIPAddress?: boolean;
}) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id });
  const form = Form.useFormInstance();
  const queryClient = useQueryClient();
  const [syncingRoutes, setSyncingRoutes] = useState(false);
  const fieldName = (name: string) => (namePrefix ? [namePrefix, name] : name);
  const routesQuery = useQuery({
    queryKey: clusterQueryKeys.nodeDNSRoutes(dnsDomainId),
    queryFn: async () => (await listDNSDomainRoutes(dnsDomainId)).routes ?? [],
    enabled: dnsDomainId !== "0",
  });
  const availableRoutes = routesQuery.data ?? [];

  const handleSyncRoutes = async () => {
    try {
      setSyncingRoutes(true);
      const result = await syncDNSDomainRoutes(dnsDomainId);
      if (result.isOk) {
        message.success(text("nodeSettings.routesSuccess"));
      } else {
        message.error(result.error || text("nodeSettings.routesFailed"));
      }
      await queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodeDNSRoutes(dnsDomainId) });
    } catch (error) {
      message.error(formatErrorMessage(text("nodeSettings.routesFailed"), error));
    } finally {
      setSyncingRoutes(false);
    }
  };

  return (
    <>
      <Form.Item name={fieldName("dnsDomainId")} hidden>
        <Input />
      </Form.Item>
      <Form.Item name={fieldName("nodeIPAddressId")} hidden>
        <Input />
      </Form.Item>
      <Form.Item label={text("nodeSettings.primaryDomain")}>
        <Space orientation="vertical" size={4}>
          <Text>{dnsDomainName || "-"}</Text>
          <Text type="secondary">{text("nodeSettings.domainFromCluster")}</Text>
        </Space>
      </Form.Item>
      <Form.Item
        label={text("common.ipAddress")}
        name={fieldName("ipAddr")}
        rules={[{ required: requireIPAddress, message: text("nodeSettings.ipRequired") }]}
      >
        <Input
          placeholder={text("nodeSettings.ipPlaceholder")}
          onPressEnter={(event) => {
            event.preventDefault();
            event.stopPropagation();
            form.submit();
          }}
        />
      </Form.Item>
      <Form.Item
        label={text("nodeSettings.routes")}
        name={fieldName("routes")}
        extra={
          dnsDomainId !== "0" ? (
            <Space size={4}>
              {availableRoutes.length > 0 ? <Text type="secondary">{text("nodeSettings.routesForIp")}</Text> : null}
              <Button type="link" size="small" style={{ paddingInline: 0 }} loading={syncingRoutes} onClick={() => void handleSyncRoutes()}>
                {text(availableRoutes.length > 0 ? "nodeSettings.refreshRoutes" : "nodeSettings.fetchRoutes")}
              </Button>
            </Space>
          ) : undefined
        }
      >
        {dnsDomainId === "0" ? (
          <Text type="secondary">{text("nodeSettings.noDomain")}</Text>
        ) : routesQuery.isPending || availableRoutes.length > 0 ? (
          <Select
            mode="multiple"
            options={availableRoutes.map((route) => ({ label: route.name || route.code || "-", value: `${route.code ?? ""}@${dnsDomainId}` }))}
            placeholder={text("nodeSettings.selectRoutes")}
            loading={routesQuery.isPending}
            showSearch={{ optionFilterProp: "label" }}
            allowClear
          />
        ) : (
          <Text type="secondary">{text("nodeSettings.noRoutes")}</Text>
        )}
      </Form.Item>
    </>
  );
}
