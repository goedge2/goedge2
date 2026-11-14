import { Flex, Spin, Typography } from "antd";
import { useIntl } from "@umijs/max";

export default function Loading() {
  const intl = useIntl();
  return (
    <Flex vertical align="center" justify="center" gap={12} style={{ minHeight: 240 }}>
      <Spin size="large" />
      <Typography.Text type="secondary">{intl.formatMessage({ id: "common.loading" })}</Typography.Text>
    </Flex>
  );
}
