import { useIntl } from "@umijs/max";
import { Space, Tag, Typography } from "antd";
import type { NodeDNSAddress } from "@/pb/models/model_node_ip_address_pb";

export function NodeDNSRouteSummary({ addresses }: { addresses?: NodeDNSAddress[] }) {
  const intl = useIntl();
  if (!addresses?.length) return <span>-</span>;
  return (
    <Space orientation="vertical" size={4}>
      {addresses.map((address) => (
        <Space key={String(address.nodeIPAddressId)} size={[4, 0]} wrap>
          <Typography.Text>{address.ip}</Typography.Text>
          {address.routes?.map((route) => (
            <Tag key={route.code}>{route.name || route.code}</Tag>
          ))}
          {address.inherits && (
            <Typography.Text type="secondary">
              {intl.formatMessage({ id: address.routes?.length ? "nodeSettings.inheritsDnsRoute" : "nodeSettings.providerDefaultDnsRoute" })}
            </Typography.Text>
          )}
        </Space>
      ))}
    </Space>
  );
}
