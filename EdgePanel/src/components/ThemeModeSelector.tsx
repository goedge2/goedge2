import { DesktopOutlined, MoonOutlined, SunOutlined } from "@ant-design/icons";
import { Button, Dropdown, Tooltip } from "antd";
import type { MenuProps } from "antd";
import type { ReactNode } from "react";
import { useIntl } from "@umijs/max";

import useThemeStore from "@/stores/themeStore";
import type { ThemeMode } from "@/stores/themeStore";

const themeModeIcons: Record<ThemeMode, ReactNode> = {
  light: <SunOutlined />,
  dark: <MoonOutlined />,
  auto: <DesktopOutlined />,
};

export default function ThemeModeSelector() {
  const intl = useIntl();
  const themeMode = useThemeStore((state) => state.themeMode);
  const setThemeMode = useThemeStore((state) => state.setThemeMode);
  const themeModeLabel = (mode: ThemeMode) => intl.formatMessage({ id: `theme.${mode}` });
  const currentLabel = intl.formatMessage({ id: "theme.current" }, { mode: themeModeLabel(themeMode) });

  const menuItems: MenuProps["items"] = (["light", "dark", "auto"] as const).map((mode) => ({
    key: mode,
    icon: themeModeIcons[mode],
    label: themeModeLabel(mode),
  }));

  return (
    <Dropdown
      trigger={["click"]}
      menu={{
        selectable: true,
        selectedKeys: [themeMode],
        items: menuItems,
        onClick: ({ key }) => setThemeMode(key as ThemeMode),
      }}
    >
      <Tooltip title={currentLabel}>
        <Button type="text" icon={themeModeIcons[themeMode]} aria-label={currentLabel} />
      </Tooltip>
    </Dropdown>
  );
}
