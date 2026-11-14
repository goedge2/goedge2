import { PageContainer } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { Card, Descriptions, Typography, Space, Button, message, Popconfirm } from "antd";
import { request, useIntl, useLocation, useNavigate, useParams } from "@umijs/max";
import { getNodeTabList } from "./_shared/nodeTabList";
import { clusterQueryKeys } from "@/queries/keys";
import { getNodeDetail } from "@/services/clusters";
import type { Node } from "@/pb/models/model_node_pb";
import { formatBytesSimple } from "@/utils";
import dayjs from "dayjs";
import NodeStatusTag from "@/components/NodeStatusTag";
import { useState } from "react";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

const { Paragraph } = Typography;

export default function NodeDetails() {
  const intl = useIntl();
  const { nodeId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const query = useQuery<{ node: Node }>({
    queryKey: clusterQueryKeys.nodeDetail(nodeId),
    queryFn: () => getNodeDetail(nodeId),
    enabled: Boolean(nodeId),
  });
  const data = query.data;
  const node = data?.node;
  const pageContainerLoading = query.isPending && !query.data;

  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);

  const handleStartNode = async () => {
    try {
      setStarting(true);
      await request(`/api/node/${nodeId}/start`, { method: "POST" });
      message.success(intl.formatMessage({ id: "node.startSent" }));
      void query.refetch();
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "common.startFailed" }), error));
    } finally {
      setStarting(false);
    }
  };

  const handleStopNode = async () => {
    try {
      setStopping(true);
      await request(`/api/node/${nodeId}/stop`, { method: "POST" });
      message.success(intl.formatMessage({ id: "node.stopSent" }));
      void query.refetch();
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "common.stopFailed" }), error));
    } finally {
      setStopping(false);
    }
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        entityName: node?.name,
        fallbackEntityLabel: intl.formatMessage({ id: "entity.node" }),
        tabList: getNodeTabList(nodeId!),
      })}
      header={{ title: node?.name || intl.formatMessage({ id: "page.nodeDetails" }) }}
      tabList={getNodeTabList(nodeId!)}
      tabActiveKey={location.pathname}
      loading={pageContainerLoading}
      onTabChange={(key) => navigate(key)}
    >
      <Space orientation="vertical" size="large" style={{ width: "100%" }}>
        <Card title={intl.formatMessage({ id: "cluster.basicInfo" })} variant="borderless">
          <Descriptions column={2}>
            <Descriptions.Item label={intl.formatMessage({ id: "cluster.nodeName" })}>{node?.name}</Descriptions.Item>
            <Descriptions.Item label={intl.formatMessage({ id: "cluster.belongsToCluster" })}>{node?.nodeCluster?.name || "-"}</Descriptions.Item>
            <Descriptions.Item label={intl.formatMessage({ id: "cluster.secondaryClusters" })}>
              {node?.secondaryNodeClusters && node.secondaryNodeClusters.length > 0 ? node.secondaryNodeClusters.map((c) => c.name).join(", ") : "-"}
            </Descriptions.Item>
            <Descriptions.Item label={intl.formatMessage({ id: "cluster.ipAddress" })}>
              {node?.ipAddresses && node.ipAddresses.length > 0 ? node.ipAddresses.map((ip) => ip.ip).join(", ") : "-"}
            </Descriptions.Item>
            <Descriptions.Item label={intl.formatMessage({ id: "cluster.belongsToGroup" })}>{node?.nodeGroup?.name || "-"}</Descriptions.Item>
            <Descriptions.Item label={intl.formatMessage({ id: "cluster.belongsToRegion" })}>{node?.nodeRegion?.name || "-"}</Descriptions.Item>
          </Descriptions>
        </Card>

        <Card title={intl.formatMessage({ id: "cluster.runtimeStatus" })} variant="borderless">
          {node && (
            <Descriptions column={2}>
              <Descriptions.Item label={intl.formatMessage({ id: "cluster.runtimeStatus" })}>
                <Space>
                  <NodeStatusTag node={node} onUpdate={() => void query.refetch()} />
                  {!node.isActive && (
                    <Button size="small" type="primary" onClick={handleStartNode} loading={starting}>
                      {intl.formatMessage({ id: "node.trySshStart" })}
                    </Button>
                  )}
                  {node.isActive && (
                    <Popconfirm
                      title={intl.formatMessage({ id: "node.stopConfirm" })}
                      onConfirm={handleStopNode}
                      okText={intl.formatMessage({ id: "common.confirm" })}
                      cancelText={intl.formatMessage({ id: "common.cancel" })}
                    >
                      <Button size="small" danger loading={stopping}>
                        {intl.formatMessage({ id: "node.sshStop" })}
                      </Button>
                    </Popconfirm>
                  )}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "node.cpuUsage" })}>
                {node.status?.cpuUsage?.toFixed(1)}% ({node.status?.cpuLogicalCount || 0} {intl.formatMessage({ id: "node.cores" })})
              </Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "node.memoryUsage" })}>
                {node.status?.memoryUsage?.toFixed(1)}% ({formatBytesSimple(Number(node.status?.memoryTotal) || 0)})
              </Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "cluster.connections" })}>{node.status?.connectionCount || 0}</Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "cluster.load" })}>
                {node.status?.load1m?.toFixed(2)} / {node.status?.load5m?.toFixed(2)} / {node.status?.load15m?.toFixed(2)}
              </Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "node.cacheUsage" })}>
                {intl.formatMessage({ id: "node.disk" })}: {formatBytesSimple(Number(node.status?.cacheTotalDiskSize) || 0)}
                {" / "}
                {intl.formatMessage({ id: "node.memory" })}: {formatBytesSimple(Number(node.status?.cacheTotalMemorySize) || 0)}
              </Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "node.version" })}>{node.status?.buildVersion || "-"}</Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "node.executablePath" })}>{node.status?.exePath || "-"}</Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "node.apiConnection" })}>
                {intl.formatMessage({ id: "node.successRate" })}: {node.status?.apiSuccessPercent?.toFixed(1)}%{" / "}
                {intl.formatMessage({ id: "node.averageLatency" })}: {node.status?.apiAvgCostSeconds?.toFixed(3)}s
              </Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "common.updatedAt" })}>
                {node.status?.updatedAt ? dayjs.unix(Number(node.status.updatedAt)).format("YYYY-MM-DD HH:mm:ss") : "-"}
              </Descriptions.Item>
            </Descriptions>
          )}
        </Card>

        <Card title={intl.formatMessage({ id: "cluster.installInfo" })} variant="borderless">
          <Descriptions column={2}>
            <Descriptions.Item label={intl.formatMessage({ id: "node.id" })}>
              <Paragraph copyable>{node?.uniqueId || "-"}</Paragraph>
            </Descriptions.Item>
            <Descriptions.Item label={intl.formatMessage({ id: "common.secret" })}>
              <Paragraph copyable>{node?.secret || "-"}</Paragraph>
            </Descriptions.Item>
            <Descriptions.Item label={intl.formatMessage({ id: "node.installDir" })}>
              {node?.installDir || intl.formatMessage({ id: "node.useClusterSettings" })}
            </Descriptions.Item>
            <Descriptions.Item label={intl.formatMessage({ id: "cluster.installState" })}>
              {node && <NodeStatusTag node={node} onUpdate={() => void query.refetch()} />}
            </Descriptions.Item>
          </Descriptions>
        </Card>
      </Space>
    </PageContainer>
  );
}
