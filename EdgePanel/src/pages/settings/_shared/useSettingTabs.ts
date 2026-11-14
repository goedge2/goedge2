import { useIntl } from "@umijs/max";
import { settingTabList } from "./settingTabList";

const tabMessages: Record<string, string> = {
  "/settings/ui": "settings.adminUi",
  "/settings/security": "settings.security",
  "/settings/updates": "settings.updates",
};

export function useSettingTabs() {
  const intl = useIntl();
  return settingTabList.map((tab) => ({
    ...tab,
    tab: intl.formatMessage({ id: tabMessages[tab.key] }),
  }));
}
