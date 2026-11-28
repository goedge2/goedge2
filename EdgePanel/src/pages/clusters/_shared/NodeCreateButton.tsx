import { CloudOutlined, EllipsisOutlined, PlusOutlined } from "@ant-design/icons";
import { useIntl, useNavigate } from "@umijs/max";
import { Button, Dropdown, Space } from "antd";

export function NodeCreateButton({ clusterId }: { clusterId?: string }) {
  const intl = useIntl();
  const navigate = useNavigate();
  const search = clusterId ? `?${new URLSearchParams({ clusterId })}` : "";

  return (
    <Space.Compact>
      <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(`/clusters/node/create${search}`)}>
        {intl.formatMessage({ id: "cluster.createNode" })}
      </Button>
      <Dropdown
        placement="bottomRight"
        trigger={["click"]}
        autoFocus
        menu={{
          items: [
            {
              key: "createVirtual",
              icon: <CloudOutlined />,
              label: intl.formatMessage({ id: "virtualNode.create" }),
            },
          ],
          onClick: () => navigate(`/clusters/virtual-nodes/create${search}`),
        }}
      >
        <Button type="primary" icon={<EllipsisOutlined />} aria-label={intl.formatMessage({ id: "settings.more" })} aria-haspopup="menu" />
      </Dropdown>
    </Space.Compact>
  );
}
