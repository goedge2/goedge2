import { TranslationOutlined } from "@ant-design/icons";
import { setLocale, useIntl } from "@umijs/max";
import { Button, Dropdown, Tooltip } from "antd";

import { applyDayjsLocale, getLocaleLabel, normalizePanelLocale, SUPPORTED_PANEL_LOCALES } from "@/runtime/i18n";

export default function LocaleSelector() {
  const intl = useIntl();
  const currentLocale = normalizePanelLocale(intl.locale);
  const label = intl.formatMessage({ id: "common.language" });

  return (
    <Dropdown
      trigger={["click"]}
      menu={{
        selectable: true,
        selectedKeys: [currentLocale],
        items: SUPPORTED_PANEL_LOCALES.map((locale) => ({ key: locale, label: getLocaleLabel(locale) })),
        onClick: ({ key }) => {
          const nextLocale = normalizePanelLocale(String(key));
          if (nextLocale !== currentLocale) {
            applyDayjsLocale(nextLocale);
            setLocale(nextLocale, false);
          }
        },
      }}
    >
      <Tooltip title={label}>
        <Button type="text" icon={<TranslationOutlined />} aria-label={label} />
      </Tooltip>
    </Dropdown>
  );
}
