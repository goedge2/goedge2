import { BarChartOutlined } from "@ant-design/icons";
import { PageContainer } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { Card, Result } from "antd";
import { useIntl, useLocation, useNavigate, useParams } from "@umijs/max";
import { serverQueryKeys } from "@/queries/keys";
import { getServerSettings } from "@/services/servers";
import { getServerTabList } from "./_shared/serverTabList";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

export default function ServerStats() {
  const intl = useIntl();
  const { serverId } = useParams<{ serverId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const query = useQuery<{ server?: { name?: string } }>({
    queryKey: serverQueryKeys.stats(serverId),
    queryFn: () => getServerSettings(serverId),
    enabled: Boolean(serverId),
  });
  const data = query.data;
  const pageContainerLoading = query.isPending && !query.data;

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({
        pathname: location.pathname,
        entityName: data?.server?.name,
        currentLabel: intl.formatMessage({ id: "metric.stats" }),
        fallbackEntityLabel: intl.formatMessage({ id: "common.websiteName" }),
        tabList: getServerTabList(serverId!),
      })}
      header={{ title: data?.server?.name || intl.formatMessage({ id: "metric.stats" }) }}
      tabList={getServerTabList(serverId!)}
      tabActiveKey={location.pathname}
      loading={pageContainerLoading}
      onTabChange={(key) => navigate(key)}
    >
      <Card>
        <Result
          icon={<BarChartOutlined style={{ fontSize: 48 }} />}
          title={intl.formatMessage({ id: "metric.stats" })}
          subTitle={intl.formatMessage({ id: "metric.comingSoon" })}
        />
      </Card>
    </PageContainer>
  );
}
