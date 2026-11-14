import { Button, Result } from "antd";
import { history, useIntl } from "@umijs/max";

export default function NotFoundPage() {
  const intl = useIntl();
  return (
    <Result
      status="404"
      title={intl.formatMessage({ id: "common.notFound" })}
      subTitle={intl.formatMessage({ id: "common.notFoundDescription" })}
      extra={
        <Button type="primary" onClick={() => history.push("/")}>
          {intl.formatMessage({ id: "common.backHome" })}
        </Button>
      }
    />
  );
}
