import { translatePanelText } from "../../../runtime/i18n.ts";

export const getClusterTabList = (clusterId: string) => [
  { tab: translatePanelText("集群看板"), key: `/clusters/${clusterId}/dashboard` },
  { tab: translatePanelText("节点列表"), key: `/clusters/${clusterId}/nodes` },
  { tab: translatePanelText("集群设置"), key: `/clusters/${clusterId}/settings` },
];
