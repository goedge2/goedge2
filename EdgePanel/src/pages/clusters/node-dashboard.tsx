import { PageContainer, StatisticCard } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { Badge, Col, Row, Space, theme } from "antd";
import { useIntl, useLocation, useNavigate, useParams } from "@umijs/max";
import { getNodeTabList } from "./_shared/nodeTabList";
import type { ComposeServerStatNodeBoardResponse } from "@/pb/service_server_stat_board_pb";
import type { Node } from "@/pb/models/model_node_pb";
import { clusterQueryKeys } from "@/queries/keys";
import { getNodeBoard } from "@/services/clusters";
import { formatBytesSimple } from "@/utils";
import {
  dashboardCardStyle,
  dashboardStatisticStyles,
  dashboardStatisticValueStyle,
  NodeValueChart,
  TrafficTrendChart,
  RequestTrendChart,
  MetricChartGrid,
} from "@/components/dashboard";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

const responsiveProps = { xs: 24, sm: 12, md: 8, lg: 6, xl: { flex: 1 } };
const firstRowResponsiveProps = { xs: 24, sm: 12, md: 6, lg: 6, xl: 6 };

export default function NodeDashboard() {
  const intl = useIntl();
  const { nodeId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { token } = theme.useToken();
  const query = useQuery<{
    node?: Node;
    board: ComposeServerStatNodeBoardResponse;
  }>({
    queryKey: clusterQueryKeys.nodeBoard(nodeId),
    queryFn: () => getNodeBoard(nodeId),
    enabled: Boolean(nodeId),
  });
  const data = query.data;
  const pageContainerLoading = query.isPending && !query.data;

  const node = data?.node;
  const board = data?.board;

  if (!node || !board) {
    return null;
  }

  const {
    isActive,
    cpuUsage,
    memoryUsage,
    memoryTotalSize,
    load,
    trafficInBytes,
    trafficOutBytes,
    countRequests,
    countAttackRequests,
    countConnections,
    cacheDiskSize,
    cacheMemorySize,
    monthlyTrafficBytes,
    dailyTrafficBytes,
    lastDailyTrafficBytes,
  } = board;

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        entityName: node?.name,
        fallbackEntityLabel: intl.formatMessage({ id: "entity.node" }),
        tabList: getNodeTabList(nodeId!),
      })}
      header={{ title: node?.name || intl.formatMessage({ id: "page.nodeDashboard" }) }}
      tabList={getNodeTabList(nodeId!)}
      tabActiveKey={location.pathname}
      loading={pageContainerLoading}
      onTabChange={(key) => navigate(key)}
    >
      <Space orientation="vertical" size="large" style={{ width: "100%" }}>
        <Row gutter={[16, 16]}>
          <Col {...firstRowResponsiveProps}>
            <StatisticCard
              style={dashboardCardStyle}
              statistic={{
                title: intl.formatMessage({ id: "dashboard.nodeStatus" }),
                value: intl.formatMessage({ id: isActive ? "dashboard.running" : "dashboard.offline" }),
                styles: dashboardStatisticStyles,
                valueRender: (val) => (
                  <Space>
                    <Badge status={isActive ? "success" : "error"} />
                    <span style={{ color: isActive ? "#52c41a" : "#ff4d4f" }}>{val}</span>
                  </Space>
                ),
              }}
            />
          </Col>
          <Col {...firstRowResponsiveProps}>
            <StatisticCard
              style={dashboardCardStyle}
              statistic={{ title: "CPU", value: `${(Number(cpuUsage || 0) * 100).toFixed(2)}%`, styles: dashboardStatisticStyles }}
            />
          </Col>
          <Col {...firstRowResponsiveProps}>
            <StatisticCard
              style={dashboardCardStyle}
              statistic={{
                title: intl.formatMessage({ id: "dashboard.memory" }),
                value: `${(Number(memoryUsage || 0) * 100).toFixed(2)}%`,
                styles: dashboardStatisticStyles,
                valueRender: (val) => (
                  <Space size={6} align="baseline">
                    <span>{val}</span>
                    {memoryTotalSize ? (
                      <span style={{ color: token.colorTextSecondary, fontSize: 12 }}>
                        {intl.formatMessage({ id: "dashboard.totalMemory" }, { value: formatBytesSimple(memoryTotalSize) })}
                      </span>
                    ) : null}
                  </Space>
                ),
              }}
            />
          </Col>
          <Col {...firstRowResponsiveProps}>
            <StatisticCard
              style={dashboardCardStyle}
              statistic={{
                title: intl.formatMessage({ id: "dashboard.load" }),
                value: load ? load.toFixed(2) : "0.00",
                styles: dashboardStatisticStyles,
              }}
            />
          </Col>
        </Row>

        <Row gutter={[16, 16]}>
          {[
            ["dashboard.totalRequests", Number(countRequests || 0).toLocaleString()],
            ["dashboard.attackRequests", Number(countAttackRequests || 0).toLocaleString()],
            ["dashboard.connections", Number(countConnections || 0).toLocaleString()],
            ["dashboard.receivedTraffic", formatBytesSimple(trafficInBytes || 0)],
            ["dashboard.sentTraffic", formatBytesSimple(trafficOutBytes || 0)],
          ].map(([titleId, value]) => (
            <Col key={titleId} {...responsiveProps}>
              <StatisticCard
                style={dashboardCardStyle}
                statistic={{
                  title: intl.formatMessage({ id: titleId }),
                  value,
                  styles: {
                    content: {
                      ...dashboardStatisticValueStyle,
                      ...(titleId === "dashboard.attackRequests" && (countAttackRequests || 0) > 0 ? { color: "#cf1322" } : {}),
                    },
                  },
                }}
              />
            </Col>
          ))}
        </Row>

        <Row gutter={[16, 16]}>
          {[
            ["dashboard.monthTraffic", formatBytesSimple(monthlyTrafficBytes || 0)],
            ["dashboard.todayTrafficShort", formatBytesSimple(dailyTrafficBytes || 0)],
            ["dashboard.yesterdayTraffic", formatBytesSimple(lastDailyTrafficBytes || 0)],
            ["dashboard.cacheDisk", formatBytesSimple(cacheDiskSize || 0)],
            ["dashboard.cacheMemory", formatBytesSimple(cacheMemorySize || 0)],
          ].map(([titleId, value]) => (
            <Col key={titleId} {...responsiveProps}>
              <StatisticCard
                style={dashboardCardStyle}
                statistic={{ title: intl.formatMessage({ id: titleId }), value, styles: dashboardStatisticStyles }}
              />
            </Col>
          ))}
        </Row>

        <NodeValueChart
          title={intl.formatMessage({ id: "dashboard.nodeResource" })}
          cpuValues={board.cpuNodeValues}
          memoryValues={board.memoryNodeValues}
          loadValues={board.loadNodeValues}
        />

        <TrafficTrendChart hourlyTrafficStats={board.hourlyTrafficStats} dailyTrafficStats={board.dailyTrafficStats} />

        <RequestTrendChart hourlyTrafficStats={board.hourlyTrafficStats} dailyTrafficStats={board.dailyTrafficStats} showDailyIPs={false} />

        <MetricChartGrid metricDataCharts={board.metricDataCharts} />
      </Space>
    </PageContainer>
  );
}
