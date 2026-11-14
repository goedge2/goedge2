import React, { useMemo, useState } from "react";
import { useIntl } from "@umijs/max";
import { Chart } from "../Chart";
import { EChartsOption } from "echarts";
import { formatBytesSimple } from "../../utils";
import { DashboardChartCard, dashboardChartHeight } from "./DashboardChartCard";
export interface TrafficTrendChartProps {
  hourlyTrafficStats?: Array<{
    hour: string;
    bytes: bigint | number;
    cachedBytes: bigint | number;
  }>;
  dailyTrafficStats?: Array<{
    day: string;
    bytes: bigint | number;
    cachedBytes: bigint | number;
  }>;
}

export const TrafficTrendChart: React.FC<TrafficTrendChartProps> = ({ hourlyTrafficStats, dailyTrafficStats }) => {
  const intl = useIntl();
  const [trafficTab, setTrafficTab] = useState("24h");

  const hourlyTrafficChartOption: EChartsOption = useMemo(
    () => ({
      tooltip: {
        trigger: "axis",
        valueFormatter: (value) => formatBytesSimple(Number(value)),
      },
      grid: { left: 60, right: 20, top: 40, bottom: 20 },
      xAxis: {
        type: "category",
        data: hourlyTrafficStats?.map((s) => intl.formatMessage({ id: "dashboard.hour" }, { hour: s.hour.substring(8, 10) })) || [],
      },
      yAxis: {
        type: "value",
        axisLabel: {
          formatter: (value: number) => formatBytesSimple(value),
        },
      },
      series: [
        {
          name: intl.formatMessage({ id: "dashboard.traffic" }),
          type: "line",
          smooth: true,
          areaStyle: { opacity: 0.1 },
          data: hourlyTrafficStats?.map((s) => Number(s.bytes)) || [],
        },
        {
          name: intl.formatMessage({ id: "dashboard.cachedTraffic" }),
          type: "line",
          smooth: true,
          areaStyle: { opacity: 0.1 },
          data: hourlyTrafficStats?.map((s) => Number(s.cachedBytes)) || [],
        },
      ],
      legend: {
        data: [intl.formatMessage({ id: "dashboard.traffic" }), intl.formatMessage({ id: "dashboard.cachedTraffic" })],
        top: 0,
        right: 10,
      },
    }),
    [hourlyTrafficStats, intl],
  );

  const trafficChartOption: EChartsOption = useMemo(
    () => ({
      tooltip: {
        trigger: "axis",
        valueFormatter: (value) => formatBytesSimple(Number(value)),
      },
      grid: { left: 60, right: 20, top: 40, bottom: 20 },
      xAxis: {
        type: "category",
        data: dailyTrafficStats?.map((s) => s.day.substring(4, 6) + "-" + s.day.substring(6)) || [],
      },
      yAxis: {
        type: "value",
        axisLabel: {
          formatter: (value: number) => formatBytesSimple(value),
        },
      },
      series: [
        {
          name: intl.formatMessage({ id: "dashboard.traffic" }),
          type: "line",
          smooth: true,
          areaStyle: { opacity: 0.1 },
          data: dailyTrafficStats?.map((s) => Number(s.bytes)) || [],
        },
        {
          name: intl.formatMessage({ id: "dashboard.cachedTraffic" }),
          type: "line",
          smooth: true,
          areaStyle: { opacity: 0.1 },
          data: dailyTrafficStats?.map((s) => Number(s.cachedBytes)) || [],
        },
      ],
      legend: {
        data: [intl.formatMessage({ id: "dashboard.traffic" }), intl.formatMessage({ id: "dashboard.cachedTraffic" })],
        top: 0,
        right: 10,
      },
    }),
    [dailyTrafficStats, intl],
  );

  return (
    <DashboardChartCard
      title={intl.formatMessage({ id: "dashboard.trafficTrend" })}
      headerBordered
      tabs={{
        activeKey: trafficTab,
        onChange: setTrafficTab,
        items: [
          {
            label: intl.formatMessage({ id: "dashboard.hour24" }),
            key: "24h",
            children: <Chart option={hourlyTrafficChartOption} style={{ height: dashboardChartHeight }} />,
          },
          {
            label: intl.formatMessage({ id: "dashboard.days15" }),
            key: "15d",
            children: <Chart option={trafficChartOption} style={{ height: dashboardChartHeight }} />,
          },
        ],
      }}
    />
  );
};
