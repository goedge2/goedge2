import { DatabaseOutlined, GlobalOutlined, SearchOutlined } from "@ant-design/icons";
import { PageContainer } from "@ant-design/pro-components";
import { useQuery } from "@tanstack/react-query";
import { Alert, Card, Col, Descriptions, Empty, Input, Row, Space, Statistic, Tag, Typography } from "antd";
import { useState } from "react";
import { useIntl, useLocation, useNavigate } from "@umijs/max";

import type { IPRegion } from "@/pb/service_ip_library_pb";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";
import { lookupIPRegion, readIPLibraryStatistics } from "@/services/ipLibrary";
import { formatErrorMessage } from "@/utils";

import { useAdvancedSettingTabs } from "./_shared/useAdvancedSettingTabs";

function isValidIPv4(value: string) {
  const parts = value.split(".");
  return parts.length === 4 && parts.every((part) => /^(?:0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255);
}

function isValidIPv6(value: string) {
  if (!value || value.includes("%")) {
    return false;
  }

  let address = value;
  if (address.includes(".")) {
    const separatorIndex = address.lastIndexOf(":");
    const ipv4 = address.slice(separatorIndex + 1);
    if (separatorIndex < 0 || !isValidIPv4(ipv4)) {
      return false;
    }
    const parts = ipv4.split(".").map(Number);
    const first = ((parts[0] << 8) | parts[1]).toString(16);
    const second = ((parts[2] << 8) | parts[3]).toString(16);
    address = `${address.slice(0, separatorIndex + 1)}${first}:${second}`;
  }

  const compressionIndex = address.indexOf("::");
  if (compressionIndex >= 0 && address.indexOf("::", compressionIndex + 1) >= 0) {
    return false;
  }

  const groups = address.split("::");
  const left = groups[0] ? groups[0].split(":") : [];
  const right = groups.length > 1 && groups[1] ? groups[1].split(":") : [];
  const allGroups = [...left, ...right];
  if (allGroups.some((group) => !/^[0-9a-fA-F]{1,4}$/.test(group))) {
    return false;
  }

  return groups.length === 2 ? allGroups.length < 8 : allGroups.length === 8;
}

export function isValidIPAddress(value: string) {
  const normalized = value.trim();
  return isValidIPv4(normalized) || isValidIPv6(normalized);
}

function displayValue(value: string | undefined) {
  return value?.trim() || "—";
}

function displayNumber(value: bigint | undefined) {
  return value === undefined ? "—" : String(value);
}

function displayCodes(value: string[] | undefined) {
  return value && value.length > 0 ? value.join(", ") : "—";
}

function getIPVersion(value: string) {
  return value.includes(":") ? "IPv6" : "IPv4";
}

function IPRegionDetails({ region, ip }: { region: IPRegion; ip: string }) {
  const intl = useIntl();

  return (
    <Card
      title={
        <Space>
          <GlobalOutlined />
          {intl.formatMessage({ id: "ipLibrary.result" })}
        </Space>
      }
      extra={
        <Space>
          <Tag color="blue">{getIPVersion(ip)}</Tag>
          <Typography.Text code>{ip}</Typography.Text>
        </Space>
      }
      style={{ marginTop: 16 }}
    >
      <Descriptions
        bordered
        column={{ xs: 1, sm: 2, md: 3 }}
        items={[
          { key: "summary", label: intl.formatMessage({ id: "ipLibrary.summary" }), children: displayValue(region.summary), span: 3 },
          { key: "country", label: intl.formatMessage({ id: "ipLibrary.country" }), children: displayValue(region.country) },
          { key: "region", label: intl.formatMessage({ id: "ipLibrary.region" }), children: displayValue(region.region) },
          { key: "province", label: intl.formatMessage({ id: "ipLibrary.province" }), children: displayValue(region.province) },
          { key: "city", label: intl.formatMessage({ id: "ipLibrary.city" }), children: displayValue(region.city) },
          { key: "town", label: intl.formatMessage({ id: "ipLibrary.town" }), children: displayValue(region.town) },
          { key: "isp", label: intl.formatMessage({ id: "ipLibrary.isp" }), children: displayValue(region.isp) },
          { key: "countryId", label: intl.formatMessage({ id: "ipLibrary.countryId" }), children: displayNumber(region.countryId) },
          { key: "provinceId", label: intl.formatMessage({ id: "ipLibrary.provinceId" }), children: displayNumber(region.provinceId) },
          { key: "cityId", label: intl.formatMessage({ id: "ipLibrary.cityId" }), children: displayNumber(region.cityId) },
          { key: "townId", label: intl.formatMessage({ id: "ipLibrary.townId" }), children: displayNumber(region.townId) },
          { key: "providerId", label: intl.formatMessage({ id: "ipLibrary.providerId" }), children: displayNumber(region.providerId) },
          { key: "countryCodes", label: intl.formatMessage({ id: "ipLibrary.countryCodes" }), children: displayCodes(region.countryCodes) },
          { key: "provinceCodes", label: intl.formatMessage({ id: "ipLibrary.provinceCodes" }), children: displayCodes(region.provinceCodes) },
          { key: "cityCodes", label: intl.formatMessage({ id: "ipLibrary.cityCodes" }), children: displayCodes(region.cityCodes) },
          { key: "townCodes", label: intl.formatMessage({ id: "ipLibrary.townCodes" }), children: displayCodes(region.townCodes) },
          { key: "providerCodes", label: intl.formatMessage({ id: "ipLibrary.providerCodes" }), children: displayCodes(region.providerCodes) },
        ]}
      />
    </Card>
  );
}

export default function IPLibrarySettings() {
  const intl = useIntl();
  const location = useLocation();
  const navigate = useNavigate();
  const tabs = useAdvancedSettingTabs();
  const statisticsQuery = useQuery({
    queryKey: ["settings", "ip-library", "statistics"],
    queryFn: readIPLibraryStatistics,
  });
  const [ip, setIP] = useState("");
  const [searchedIP, setSearchedIP] = useState("");
  const [region, setRegion] = useState<IPRegion>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  const handleLookup = async (value: string) => {
    const normalized = value.trim();
    setIP(normalized);
    setError(undefined);
    if (!isValidIPAddress(normalized)) {
      setSearchedIP("");
      setRegion(undefined);
      setError(intl.formatMessage({ id: "ipLibrary.invalidIP" }));
      return;
    }

    setSearchedIP("");
    setRegion(undefined);
    setLoading(true);
    try {
      const response = await lookupIPRegion(normalized);
      setSearchedIP(normalized);
      setRegion(response.ipRegion);
    } catch (lookupError) {
      setSearchedIP("");
      setRegion(undefined);
      setError(formatErrorMessage(intl.formatMessage({ id: "ipLibrary.lookupFailed" }), lookupError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: location.pathname, tabList: tabs })}
      header={{ title: intl.formatMessage({ id: "menu.settings.apiNodes" }) }}
      tabList={tabs}
      tabActiveKey={location.pathname}
      onTabChange={(key) => navigate(key)}
    >
      <Card
        title={
          <Space>
            <DatabaseOutlined />
            {intl.formatMessage({ id: "ipLibrary.statistics" })}
          </Space>
        }
        loading={statisticsQuery.isPending}
        style={{ marginBottom: 16 }}
      >
        {statisticsQuery.isError ? (
          <Alert showIcon type="error" title={formatErrorMessage(intl.formatMessage({ id: "ipLibrary.statisticsFailed" }), statisticsQuery.error)} />
        ) : statisticsQuery.data ? (
          <>
            <Row gutter={[16, 16]}>
              <Col xs={24} sm={12}>
                <Statistic
                  title={intl.formatMessage({ id: "ipLibrary.ipv4Count" })}
                  value={Number(statisticsQuery.data.ipv4Count)}
                  suffix={intl.formatMessage({ id: "ipLibrary.rangeSuffix" })}
                />
              </Col>
              <Col xs={24} sm={12}>
                <Statistic
                  title={intl.formatMessage({ id: "ipLibrary.ipv6Count" })}
                  value={Number(statisticsQuery.data.ipv6Count)}
                  suffix={intl.formatMessage({ id: "ipLibrary.rangeSuffix" })}
                />
              </Col>
            </Row>
          </>
        ) : null}
      </Card>

      <Card
        title={
          <Space>
            <SearchOutlined />
            {intl.formatMessage({ id: "ipLibrary.lookup" })}
          </Space>
        }
      >
        <Typography.Paragraph type="secondary">{intl.formatMessage({ id: "ipLibrary.description" })}</Typography.Paragraph>
        <Input.Search
          value={ip}
          allowClear
          enterButton={intl.formatMessage({ id: "ipLibrary.search" })}
          loading={loading}
          placeholder={intl.formatMessage({ id: "ipLibrary.placeholder" })}
          onChange={(event) => {
            setIP(event.target.value);
            setError(undefined);
          }}
          onSearch={(value) => void handleLookup(value)}
          style={{ maxWidth: 720 }}
        />
        {error ? <Alert showIcon type="error" title={error} style={{ marginTop: 16, maxWidth: 720 }} /> : null}
      </Card>

      {searchedIP && region ? (
        <IPRegionDetails region={region} ip={searchedIP} />
      ) : searchedIP ? (
        <Card style={{ marginTop: 16 }}>
          <Empty description={intl.formatMessage({ id: "ipLibrary.notFound" })} />
        </Card>
      ) : null}
    </PageContainer>
  );
}
