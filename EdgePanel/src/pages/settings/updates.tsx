import { CloudDownloadOutlined, ReloadOutlined } from "@ant-design/icons";
import { PageContainer } from "@ant-design/pro-components";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, Card, Descriptions, Popconfirm, Progress, Space, Switch, Typography } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useRef, useState } from "react";
import { useIntl, useLocation, useNavigate } from "@umijs/max";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import type { ReadSystemUpdateResponse, SystemUpdateCandidate } from "@/pb/service_system_update_pb";
import { settingQueryKeys } from "@/queries/keys";
import { checkSystemUpdate, installSystemUpdate, readSystemUpdate, updateSystemUpdateConfig } from "@/services/settings";
import { formatErrorMessage } from "@/utils";
import { buildPageBreadcrumb } from "@/runtime/breadcrumbs";

import { useSettingTabs } from "./_shared/useSettingTabs";

const releaseNotePlugins = [remarkGfm];
const pendingUpdateKey = "edgepanel.pending-system-update";
const updateStages: Record<string, string> = {
  preparing: "update.preparing",
  downloading: "update.downloading",
  verifying: "update.verifying",
  extracting: "update.extracting",
  installing: "update.installing",
  migrating: "update.migrating",
  restarting: "update.restarting",
  waiting_for_exit: "update.waiting",
};
const releaseNoteComponents: Components = {
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
};

const formatSize = (size: bigint) => {
  const bytes = Number(size);
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "-";
  }
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
};

export default function SystemUpdates() {
  const intl = useIntl();
  const intlRef = useRef(intl);
  intlRef.current = intl;
  const settingTabList = useSettingTabs();
  const { message } = App.useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [pendingVersion, setPendingVersion] = useState(() => sessionStorage.getItem(pendingUpdateKey) ?? "");
  const query = useQuery({
    queryKey: settingQueryKeys.updates(),
    queryFn: readSystemUpdate,
    refetchInterval: (query) => (pendingVersion || query.state.data?.isInstalling ? 1000 : 5000),
    retry: false,
  });
  const hasAutomaticallyChecked = useRef(false);
  const [candidate, setCandidate] = useState<SystemUpdateCandidate>();
  const [hasChecked, setHasChecked] = useState(false);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [completedVersion, setCompletedVersion] = useState("");
  const progress = query.data?.progress;
  const updateInProgress = Boolean(installing || query.data?.isInstalling || pendingVersion);

  useEffect(() => {
    if (!query.isSuccess) {
      return;
    }
    if (query.data.installError) {
      sessionStorage.removeItem(pendingUpdateKey);
      setPendingVersion("");
      return;
    }
    if (pendingVersion && !query.data.isInstalling && query.data.currentVersion === pendingVersion) {
      setCompletedVersion(pendingVersion);
      sessionStorage.removeItem(pendingUpdateKey);
      setPendingVersion("");
      setCandidate(undefined);
      return;
    }
    if (query.data.isInstalling && progress?.version && !pendingVersion) {
      setCompletedVersion("");
      sessionStorage.setItem(pendingUpdateKey, progress.version);
      setPendingVersion(progress.version);
    }
  }, [pendingVersion, progress?.version, query.data, query.isSuccess]);

  const saveAutoCheck = async (autoCheck: boolean) => {
    setSaving(true);
    try {
      await updateSystemUpdateConfig({
        autoCheck,
        ignoredVersion: query.data?.config?.ignoredVersion ?? "",
      });
      await queryClient.invalidateQueries({ queryKey: settingQueryKeys.updates() });
      message.success(intl.formatMessage({ id: "update.saveCheck" }));
    } catch (error) {
      message.error(formatErrorMessage("保存失败", error));
    } finally {
      setSaving(false);
    }
  };

  const handleCheck = useCallback(
    async (notify = true) => {
      setChecking(true);
      try {
        const result = await checkSystemUpdate();
        setCandidate(result.candidate);
        setHasChecked(true);
        if (notify && result.hasUpdate && result.candidate) {
          message.success(intlRef.current.formatMessage({ id: "update.found" }, { version: result.candidate.version }));
        } else if (notify) {
          message.info(intlRef.current.formatMessage({ id: "update.latest" }));
        }
      } catch (error) {
        message.error(formatErrorMessage(intlRef.current.formatMessage({ id: "update.checkFailed" }), error));
      } finally {
        setChecking(false);
      }
    },
    [message],
  );

  useEffect(() => {
    if (!query.isSuccess || hasAutomaticallyChecked.current) {
      return;
    }
    hasAutomaticallyChecked.current = true;
    void handleCheck(false);
  }, [handleCheck, query.isSuccess]);

  const handleInstall = async () => {
    if (!candidate) {
      return;
    }
    setInstalling(true);
    try {
      await installSystemUpdate(candidate.version);
      queryClient.setQueryData<ReadSystemUpdateResponse>(settingQueryKeys.updates(), (previous) =>
        previous ? { ...previous, isInstalling: true, installError: "", progress: undefined } : previous,
      );
      sessionStorage.setItem(pendingUpdateKey, candidate.version);
      setPendingVersion(candidate.version);
      setCompletedVersion("");
      await queryClient.invalidateQueries({ queryKey: settingQueryKeys.updates() });
      message.info(intl.formatMessage({ id: "update.started" }));
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "update.startFailed" }), error));
    } finally {
      setInstalling(false);
    }
  };

  const config = query.data?.config;

  return (
    <PageContainer
      breadcrumb={buildPageBreadcrumb({ pathname: location.pathname, tabList: settingTabList })}
      header={{ title: intl.formatMessage({ id: "settings.system" }) }}
      loading={query.isPending && !query.data}
      tabList={settingTabList}
      tabActiveKey={location.pathname}
      onTabChange={(key) => navigate(key)}
    >
      {query.data?.installError ? (
        <Alert
          type="error"
          showIcon
          message={intl.formatMessage({ id: "update.previousFailed" })}
          description={query.data.installError}
          style={{ marginBottom: 16 }}
        />
      ) : null}
      {completedVersion ? (
        <Alert type="success" showIcon title={intl.formatMessage({ id: "update.success" }, { version: completedVersion })} className="mb-4" />
      ) : null}
      {updateInProgress ? (
        <Alert
          type="info"
          showIcon
          className="mb-4"
          title={intl.formatMessage({ id: query.isError ? "update.unreachable" : (updateStages[progress?.stage ?? ""] ?? "update.startedTitle") })}
          description={
            <div aria-live="polite">
              <div>{intl.formatMessage({ id: "update.target" }, { version: pendingVersion || progress?.version || candidate?.version || "-" })}</div>
              {progress?.stage === "downloading" ? (
                <>
                  {Number(progress.totalBytes) > 0 ? (
                    <Progress
                      percent={Math.min(100, Math.round((Number(progress.downloadedBytes ?? 0) / Number(progress.totalBytes)) * 1000) / 10)}
                      status="active"
                    />
                  ) : null}
                  <div>
                    {intl.formatMessage({ id: "update.downloaded" }, { downloaded: formatSize(progress.downloadedBytes ?? 0n) })}
                    {Number(progress.totalBytes) > 0 ? ` / ${formatSize(progress.totalBytes)}` : intl.formatMessage({ id: "update.totalUnknown" })}
                  </div>
                </>
              ) : null}
              {progress?.stage === "restarting" || progress?.stage === "waiting_for_exit" ? (
                <div>{intl.formatMessage({ id: "update.restartHint" })}</div>
              ) : null}
            </div>
          }
        />
      ) : null}
      {query.isError && !updateInProgress ? (
        <Alert type="error" showIcon title={intl.formatMessage({ id: "update.readFailed" })} className="mb-4" />
      ) : null}

      <Card title={intl.formatMessage({ id: "update.current" })} style={{ marginBottom: 16 }}>
        <Descriptions column={1}>
          <Descriptions.Item label={intl.formatMessage({ id: "update.apiVersion" })}>v{query.data?.currentVersion ?? "-"}</Descriptions.Item>
          <Descriptions.Item label={intl.formatMessage({ id: "update.autoCheck" })}>
            <Switch checked={config?.autoCheck ?? true} loading={saving} onChange={saveAutoCheck} />
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card
        title={intl.formatMessage({ id: "update.check" })}
        extra={
          <Button icon={<ReloadOutlined />} loading={checking} onClick={() => void handleCheck()}>
            {intl.formatMessage({ id: "update.check" })}
          </Button>
        }
      >
        {!candidate ? (
          <Typography.Text type="secondary">
            {intl.formatMessage({ id: checking ? "update.checking" : hasChecked ? "update.latest" : "update.preparingCheck" })}
          </Typography.Text>
        ) : null}
        {candidate ? (
          <Space direction="vertical" size="middle" style={{ width: "100%" }}>
            <Descriptions column={{ xs: 1, sm: 2 }}>
              <Descriptions.Item label={intl.formatMessage({ id: "update.source" })}>{candidate.source}</Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "update.version" })}>v{candidate.version}</Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "update.published" })}>
                {candidate.publishedAt ? dayjs(candidate.publishedAt).format("YYYY-MM-DD HH:mm:ss") : "-"}
              </Descriptions.Item>
              <Descriptions.Item label={intl.formatMessage({ id: "update.asset" })}>
                {candidate.assetName} ({formatSize(candidate.size)})
              </Descriptions.Item>
              <Descriptions.Item label="SHA-256" span={2}>
                <Typography.Text code>{candidate.sha256 || intl.formatMessage({ id: "update.releaseMissing" })}</Typography.Text>
              </Descriptions.Item>
            </Descriptions>
            {candidate.releaseURL ? (
              <Typography.Link href={candidate.releaseURL} target="_blank">
                {intl.formatMessage({ id: "update.viewRelease" })}
              </Typography.Link>
            ) : null}
            {candidate.downloadURL ? (
              <Typography.Link href={candidate.downloadURL} target="_blank">
                {intl.formatMessage({ id: "update.download" })}
              </Typography.Link>
            ) : null}
            {candidate.description ? (
              <Typography className="min-w-0 wrap-anywhere [&>:first-child]:mt-0 [&>:last-child]:mb-0 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:whitespace-pre [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_table]:border-collapse [&_th]:border [&_th]:border-(--ant-color-border-secondary) [&_th]:px-3 [&_th]:py-2 [&_td]:border [&_td]:border-(--ant-color-border-secondary) [&_td]:px-3 [&_td]:py-2 [&_img]:max-w-full [&_img]:h-auto">
                <ReactMarkdown remarkPlugins={releaseNotePlugins} components={releaseNoteComponents}>
                  {candidate.description}
                </ReactMarkdown>
              </Typography>
            ) : null}
            {query.data?.isPrimary ? (
              <Popconfirm
                title={intl.formatMessage({ id: "update.confirm" }, { version: candidate.version })}
                description={intl.formatMessage({ id: "update.restartAfterMigration" })}
                okText={intl.formatMessage({ id: "update.start" })}
                cancelText={intl.formatMessage({ id: "common.cancel" })}
                onConfirm={handleInstall}
              >
                <Button type="primary" icon={<CloudDownloadOutlined />} loading={updateInProgress}>
                  {intl.formatMessage({ id: "update.oneClick" })}
                </Button>
              </Popconfirm>
            ) : (
              <Alert
                type="info"
                showIcon
                message={intl.formatMessage({ id: "update.notPrimary" })}
                description={<Typography.Text code>goedge2-api update</Typography.Text>}
              />
            )}
          </Space>
        ) : null}
      </Card>
    </PageContainer>
  );
}
