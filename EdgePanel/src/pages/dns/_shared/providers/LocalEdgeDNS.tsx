import { Form, InputNumber, Select, type DescriptionsProps } from "antd";
import { request, useIntl } from "@umijs/max";
import { formatPanelMessage } from "@/runtime/i18n";
import { useEffect, useState } from "react";
import type { ProviderApiParams } from "./types";

const { Option } = Select;

export const LocalEdgeDNSForm = () => {
  const intl = useIntl();
  const [clusters, setClusters] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchClusters = async () => {
      try {
        setLoading(true);
        const data = await request<{ nodeClusters?: { id: string; name: string }[] }>("/api/ns/clusters");
        if (data?.nodeClusters) {
          setClusters(data.nodeClusters);
        }
      } catch (err) {
        console.warn("Failed to load NS clusters", err);
      } finally {
        setLoading(false);
      }
    };
    fetchClusters();
  }, []);

  return (
    <>
      <Form.Item name={["apiParams", "clusterId"]} label={intl.formatMessage({ id: "dns.clusterId" })} rules={[{ required: true }]}>
        {clusters.length > 0 ? (
          <Select loading={loading} placeholder={intl.formatMessage({ id: "dns.selectCluster" })}>
            {clusters.map((c) => (
              <Option key={c.id} value={c.id}>
                {c.name}
              </Option>
            ))}
          </Select>
        ) : (
          <InputNumber style={{ width: "100%" }} placeholder={intl.formatMessage({ id: "dns.enterClusterId" })} />
        )}
      </Form.Item>
    </>
  );
};

export const getLocalEdgeDNSDescriptionItems = (apiParams: ProviderApiParams): DescriptionsProps["items"] => {
  return [{ key: "clusterId", label: formatPanelMessage("dns.clusterId"), children: apiParams.clusterId }].filter(
    Boolean,
  ) as DescriptionsProps["items"];
};
