import { Tag, Button, theme, Popover, message, Space } from "antd";
import { request, useIntl } from "@umijs/max";
import type { Node } from "../pb/models/model_node_pb";
import { ReloadOutlined } from "@ant-design/icons";
import { useState } from "react";

const { useToken } = theme;

interface NodeStatusTagProps {
  node: Node;
  onUpdate?: () => void;
}

export default function NodeStatusTag({ node, onUpdate }: NodeStatusTagProps) {
  const intl = useIntl();
  const { token } = useToken();
  const [loading, setLoading] = useState(false);

  if (node.isVirtual) {
    return (
      <Tag color={node.isOn ? token.colorSuccess : token.colorError}>
        {intl.formatMessage({ id: node.isOn ? "common.enabled" : "common.disabled" })}
      </Tag>
    );
  }

  const handleUpdateUp = async () => {
    try {
      setLoading(true);
      await request(`/api/node/${node.id}/up`, {
        method: "PUT",
        data: {
          nodeId: node.id,
          isUp: true,
        },
      });
      message.success(intl.formatMessage({ id: "node.forcedUp" }));
      if (onUpdate) onUpdate();
    } catch {
      message.error(intl.formatMessage({ id: "common.operationFailed" }));
    } finally {
      setLoading(false);
    }
  };

  // 1. isUp false
  if (!node.isUp) {
    return (
      <Space size={8}>
        <Tag color={token.colorError}>{intl.formatMessage({ id: "node.healthDown" })}</Tag>
        <Button type="link" size="small" onClick={handleUpdateUp} loading={loading} style={{ padding: 0, fontSize: 12 }}>
          {intl.formatMessage({ id: "node.bringUp" })}
        </Button>
      </Space>
    );
  }

  // 2. isOn false
  if (!node.isOn) {
    return (
      <Tag color="default" style={{ color: token.colorTextDisabled }}>
        {intl.formatMessage({ id: "common.disabled" })}
      </Tag>
    );
  }

  // 3. isInstalled true
  if (node.isInstalled) {
    if (node.isActive) {
      return <Tag color={token.colorSuccess}>{intl.formatMessage({ id: "node.running" })}</Tag>;
    }
    const updatedAt = Number(node.status?.updatedAt || 0);
    if (updatedAt > 0) {
      return <Tag color={token.colorError}>{intl.formatMessage({ id: "node.disconnected" })}</Tag>;
    }
    return <Tag color={token.colorWarning}>{intl.formatMessage({ id: "node.notConnected" })}</Tag>;
  }

  // 4. isInstalled false
  const installStatus = node.installStatus;
  if (installStatus?.isRunning) {
    return (
      <Tag color={token.colorPrimary} icon={<ReloadOutlined spin />}>
        {intl.formatMessage({ id: "node.installing" })}
      </Tag>
    );
  }
  if (installStatus?.isFinished && !installStatus.isOk) {
    return (
      <Popover
        content={
          <div style={{ maxWidth: 300, wordBreak: "break-all" }}>
            <div>
              <span style={{ fontWeight: "bold" }}>Code:</span> {installStatus.errorCode}
            </div>
            <div style={{ marginTop: 4 }}>
              <span style={{ fontWeight: "bold" }}>Error:</span> {installStatus.error}
            </div>
          </div>
        }
        title={intl.formatMessage({ id: "node.installError" })}
      >
        <Tag color={token.colorError} style={{ cursor: "pointer" }}>
          {intl.formatMessage({ id: "node.installError" })}
        </Tag>
      </Popover>
    );
  }

  return (
    <Tag color="default" style={{ color: token.colorTextDisabled }}>
      {intl.formatMessage({ id: "node.notInstalled" })}
    </Tag>
  );
}
