import React, { useMemo, useState } from "react";
import { useIntl } from "@umijs/max";
import { Chart } from "../Chart";
import { EChartsOption, SeriesOption } from "echarts";
import { DashboardChartCard, dashboardChartHeight } from "./DashboardChartCard";

export interface RequestTrendChartProps {
  hourlyTrafficStats?: Array<{
    hour: string;
    countRequests: bigint | number;
    countAttackRequests: bigint | number;
  }>;
  dailyTrafficStats?: Array<{
    day: string;
    countRequests: bigint | number;
    countIPs?: bigint | number;
    countAttackRequests: bigint | number;
  }>;
  showDailyIPs?: boolean;
}

export const RequestTrendChart: React.FC<RequestTrendChartProps> = ({ hourlyTrafficStats, dailyTrafficStats, showDailyIPs }) => {
  const intl = useIntl();
  const [visitTab, setVisitTab] = useState("24h");

  const hourlyRequestChartOption: EChartsOption = useMemo(
    () => ({
      tooltip: { trigger: "axis" },
      grid: { left: 60, right: 20, top: 40, bottom: 20 },
      xAxis: {
        type: "category",
        data: hourlyTrafficStats?.map((s) => intl.formatMessage({ id: "dashboard.hour" }, { hour: s.hour.substring(8, 10) })) || [],
      },
      yAxis: { type: "value" },
      series: [
        {
          name: intl.formatMessage({ id: "dashboard.requests" }),
          type: "bar",
          data: hourlyTrafficStats?.map((s) => Number(s.countRequests)) || [],
        },
        {
          name: intl.formatMessage({ id: "dashboard.attacks" }),
          type: "bar",
          data: hourlyTrafficStats?.map((s) => Number(s.countAttackRequests)) || [],
        },
      ],
      legend: {
        data: [intl.formatMessage({ id: "dashboard.requests" }), intl.formatMessage({ id: "dashboard.attacks" })],
        top: 0,
        right: 10,
      },
    }),
    [hourlyTrafficStats, intl],
  );

  const requestChartOption: EChartsOption = useMemo(() => {
    const series: SeriesOption[] = [
      {
        name: intl.formatMessage({ id: "dashboard.requests" }),
        type: "bar",
        data: dailyTrafficStats?.map((s) => Number(s.countRequests)) || [],
      },
    ];

    const legendData = [intl.formatMessage({ id: "dashboard.requests" })];

    if (showDailyIPs) {
      series.push({
        name: intl.formatMessage({ id: "dashboard.uniqueIps" }),
        type: "bar",
        data: dailyTrafficStats?.map((s) => Number(s.countIPs || 0)) || [],
      });
      legendData.push(intl.formatMessage({ id: "dashboard.uniqueIps" }));
    }

    series.push({
      name: intl.formatMessage({ id: "dashboard.attacks" }),
      type: "bar",
      data: dailyTrafficStats?.map((s) => Number(s.countAttackRequests)) || [],
    });
    legendData.push(intl.formatMessage({ id: "dashboard.attacks" }));

    return {
      tooltip: { trigger: "axis" },
      grid: { left: 60, right: 20, top: 40, bottom: 20 },
      xAxis: {
        type: "category",
        data: dailyTrafficStats?.map((s) => s.day.substring(4, 6) + "-" + s.day.substring(6)) || [],
      },
      yAxis: { type: "value" },
      series,
      legend: {
        data: legendData,
        top: 0,
        right: 10,
      },
    };
  }, [dailyTrafficStats, showDailyIPs, intl]);

  return (
    <DashboardChartCard
      title={intl.formatMessage({ id: "dashboard.requestTrend" })}
      headerBordered
      tabs={{
        activeKey: visitTab,
        onChange: setVisitTab,
        items: [
          {
            label: intl.formatMessage({ id: "dashboard.hour24" }),
            key: "24h",
            children: <Chart option={hourlyRequestChartOption} style={{ height: dashboardChartHeight }} />,
          },
          {
            label: intl.formatMessage({ id: "dashboard.days15" }),
            key: "15d",
            children: <Chart option={requestChartOption} style={{ height: dashboardChartHeight }} />,
          },
        ],
      }}
    />
  );
};
