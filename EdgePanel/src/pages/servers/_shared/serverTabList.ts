import { translatePanelText } from "../../../runtime/i18n.ts";

export const getServerTabList = (serverId: string) => [
  { tab: translatePanelText("网站看板"), key: `/servers/${serverId}/dashboard` },
  { tab: translatePanelText("访问日志"), key: `/servers/${serverId}/accesslogs` },
  { tab: translatePanelText("网站设置"), key: `/servers/${serverId}/settings` },
];
