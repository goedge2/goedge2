import { translatePanelText } from "../../../runtime/i18n.ts";

export const getNodeTabList = (nodeId: string) => [
  { tab: translatePanelText("节点看板"), key: `/clusters/nodes/${nodeId}/dashboard` },
  { tab: translatePanelText("节点详情"), key: `/clusters/nodes/${nodeId}/details` },
  { tab: translatePanelText("运行日志"), key: `/clusters/nodes/${nodeId}/logs` },
  { tab: translatePanelText("安装节点"), key: `/clusters/nodes/${nodeId}/install` },
  { tab: translatePanelText("节点设置"), key: `/clusters/nodes/${nodeId}/settings` },
];
