import { useIntl } from "@umijs/max";
import { advSettingTabList } from "./advSettingTabList";

const tabMessages: Record<string, string> = {
  "/settings/api-nodes": "page.apiNodes",
  "/settings/ip-library": "page.ipLibrary",
  "/settings/access-log-nodes": "page.logDatabase",
  "/settings/db-cleanup": "page.databaseCleanup",
  "/settings/ai-agent": "page.aiAgent",
};

export function useAdvancedSettingTabs() {
  const intl = useIntl();
  return advSettingTabList.map((tab) => ({ ...tab, tab: intl.formatMessage({ id: tabMessages[tab.key] }) }));
}
