import { useQuery } from "@tanstack/react-query";
import { Card, Collapse, Divider, Form, Select, Switch } from "antd";
import { useIntl } from "@umijs/max";
import type { ReactNode } from "react";
import type { HTTPCompression, HTTPPageOptimization, WebPImage, HLS } from "@/pb/models/model_http_web_pb";
import type { FindEnabledNodeClusterResponse } from "@/pb/service_node_cluster_pb";
import type { CustomFormItemProps } from "@/utils";
import { MultiTagsInput } from "@/components/MultiListenPortInput";
import { SizeCapacityInput, URLPatternsList } from "@/components/SharedInput";
import { RequestConditionsInput } from "@/components/RequestConditionsInput";
import { clusterQueryKeys } from "@/queries/keys";
import { getClusterSettings } from "@/services/clusters";
import { createCompressionDefaults, createPageOptimizationDefaults, createWebPDefaults, createHLSDefaults } from "../_shared/contentOptimization";
import { CompressionTypesInput } from "./CompressionTypesInput";

const cardStyles = { header: { borderBottom: 0 } };

function MoreOptions({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const intl = useIntl();
  return (
    <Form.Item hidden={!enabled} label={null}>
      <Collapse
        size="small"
        bordered={false}
        items={[{ key: "more", label: intl.formatMessage({ id: "forms.more" }), forceRender: true, children }]}
      />
    </Form.Item>
  );
}

function CompressionInput({ value = createCompressionDefaults(), onChange }: CustomFormItemProps<HTTPCompression>) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `content.${id}` });
  const update = <Key extends keyof HTTPCompression>(key: Key, next: HTTPCompression[Key]) => onChange?.({ ...value, [key]: next });
  return (
    <Card title={text("compression")} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item label={text("enableCompression")}>
        <Switch checked={value.isOn} onChange={(checked) => update("isOn", checked)} />
      </Form.Item>
      <div hidden={!value.isOn}>
        <Form.Item label={text("level")} help={text("levelHelp")}>
          <Select
            style={{ maxWidth: 100 }}
            value={value.level}
            onChange={(level) => update("level", level)}
            options={Array.from({ length: 10 }, (_, index) => ({ value: index + 1, label: `${index + 1}` }))}
          />
        </Form.Item>
        <Form.Item label={text("extensions")} help={text("extensionsHelp")}>
          <MultiTagsInput
            value={value.extensions}
            onChange={(extensions) => update("extensions", extensions ?? [])}
            addTag={text("addExtension")}
            splitTags={/[, ]+/}
          />
        </Form.Item>
        <Form.Item label={text("exceptExtensions")} help={text("exceptExtensionsHelp")}>
          <MultiTagsInput
            value={value.exceptExtensions}
            onChange={(extensions) => update("exceptExtensions", extensions ?? [])}
            addTag={text("addExtension")}
            splitTags={/[, ]+/}
          />
        </Form.Item>
        <Form.Item label={text("mimeTypes")} help={text("compressionMimeHelp")}>
          <MultiTagsInput
            value={value.mimeTypes}
            onChange={(types) => update("mimeTypes", types ?? [])}
            addTag={text("addMime")}
            splitTags={/[, ]+/}
          />
        </Form.Item>
        <Form.Item label={text("defaultAlgorithms")} help={text("defaultAlgorithmsHelp")}>
          <Switch checked={value.useDefaultTypes} onChange={(checked) => update("useDefaultTypes", checked)} />
        </Form.Item>
        {!value.useDefaultTypes && (
          <Form.Item label={text("algorithms")} help={text("algorithmsHelp")}>
            <CompressionTypesInput value={value.types} onChange={(types) => update("types", types ?? [])} />
          </Form.Item>
        )}
        <Form.Item label={text("decompress")} help={text("decompressHelp")}>
          <Switch checked={value.decompressData} onChange={(checked) => update("decompressData", checked)} />
        </Form.Item>
        <Form.Item label={text("minLength")} help={text("lengthHelp")}>
          <SizeCapacityInput value={value.minLength} onChange={(length) => update("minLength", length)} />
        </Form.Item>
        <Form.Item label={text("maxLength")} help={text("lengthHelp")}>
          <SizeCapacityInput value={value.maxLength} onChange={(length) => update("maxLength", length)} />
        </Form.Item>
      </div>
    </Card>
  );
}

const pageOptimizationSections = [
  { key: "html", label: "HTML" },
  { key: "javascript", label: "Javascript" },
  { key: "css", label: "CSS" },
] as const;

function PageOptimizationInput({ value = createPageOptimizationDefaults(), onChange }: CustomFormItemProps<HTTPPageOptimization>) {
  const intl = useIntl();
  const text = (id: string, values?: Record<string, string>) => intl.formatMessage({ id: `content.${id}` }, values);
  return (
    <Card title={text("optimization")} variant="borderless" size="small" styles={cardStyles}>
      {pageOptimizationSections.map(({ key, label }) => {
        const section = value[key];
        const update = (next: Partial<NonNullable<typeof section>>) => onChange?.({ ...value, [key]: { ...section, ...next } });
        return (
          <div key={key}>
            <Form.Item label={text("optimizeLabel", { name: label })} help={text(`${key}Help`)}>
              <Switch checked={section?.isOn ?? false} onChange={(checked) => update({ isOn: checked })} />
            </Form.Item>
            <MoreOptions enabled={section?.isOn ?? false}>
              <Form.Item label={text("exceptLabel", { name: label })} labelCol={{ span: 3 }} help={text("exceptHelp")}>
                <URLPatternsList value={section?.exceptURLPatterns} onChange={(patterns) => update({ exceptURLPatterns: patterns ?? [] })} />
              </Form.Item>
              <Form.Item label={text("onlyLabel", { name: label })} labelCol={{ span: 3 }} help={text("onlyOptimizeHelp")}>
                <URLPatternsList value={section?.onlyURLPatterns} onChange={(patterns) => update({ onlyURLPatterns: patterns ?? [] })} />
              </Form.Item>
            </MoreOptions>
          </div>
        );
      })}
    </Card>
  );
}

function WebPInput({ value = createWebPDefaults(), onChange, requireCache }: CustomFormItemProps<WebPImage> & { requireCache?: boolean }) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `content.${id}` });
  const update = <Key extends keyof WebPImage>(key: Key, next: WebPImage[Key]) => onChange?.({ ...value, [key]: next });
  return (
    <Card title="WebP" variant="borderless" size="small" styles={cardStyles}>
      <Form.Item
        label={text("enableWebp")}
        help={
          <>
            {text("webpHelp")} {requireCache ? text("webpRequireCache") : ""} {requireCache === undefined ? text("webpClusterCache") : ""}
          </>
        }
      >
        <Switch checked={value.isOn} onChange={(checked) => update("isOn", checked)} />
      </Form.Item>
      <div hidden={!value.isOn}>
        <Form.Item label={text("extensions")} help={text("webpExtensionsHelp")}>
          <MultiTagsInput
            value={value.extensions}
            onChange={(extensions) =>
              update(
                "extensions",
                (extensions ?? []).map((extension) => (extension && !extension.startsWith(".") ? `.${extension}` : extension)),
              )
            }
            addTag={text("addExtension")}
            splitTags={/[, ]+/}
          />
        </Form.Item>
        <Form.Item label={text("mimeTypes")} help={text("webpMimeHelp")}>
          <MultiTagsInput
            value={value.mimeTypes}
            onChange={(types) => update("mimeTypes", types ?? [])}
            addTag={text("addMime")}
            splitTags={/[, ]+/}
          />
        </Form.Item>
        <Form.Item label={text("minLength")} help={text("lengthHelp")}>
          <SizeCapacityInput value={value.minLength} onChange={(length) => update("minLength", length)} />
        </Form.Item>
        <Form.Item label={text("maxLength")} help={text("lengthHelp")}>
          <SizeCapacityInput value={value.maxLength} onChange={(length) => update("maxLength", length)} />
        </Form.Item>
        <Form.Item label={text("conditions")}>
          <RequestConditionsInput value={value.conds} onChange={(conds) => update("conds", conds)} />
        </Form.Item>
      </div>
    </Card>
  );
}

function HLSInput({ value = createHLSDefaults(), onChange }: CustomFormItemProps<HLS>) {
  const intl = useIntl();
  const text = (id: string) => intl.formatMessage({ id: `content.${id}` });
  const encrypting = value.encrypting ?? createHLSDefaults().encrypting!;
  const update = (next: Partial<typeof encrypting>) => onChange?.({ ...value, encrypting: { ...encrypting, ...next } });
  return (
    <Card title={text("hls")} variant="borderless" size="small" styles={cardStyles}>
      <Form.Item
        label={text("enableHls")}
        help={intl.formatMessage({ id: "content.hlsHelp" }, { playlist: ".m3u8", key: "#EXT-X-KEY:METHOD=AES-128...", segment: ".ts" })}
      >
        <Switch checked={encrypting.isOn} onChange={(checked) => update({ isOn: checked })} />
      </Form.Item>
      <MoreOptions enabled={encrypting.isOn}>
        <Form.Item label={text("exceptUrl")} labelCol={{ span: 3 }} help={text("exceptHelp")}>
          <URLPatternsList value={encrypting.exceptURLPatterns} onChange={(patterns) => update({ exceptURLPatterns: patterns ?? [] })} />
        </Form.Item>
        <Form.Item label={text("onlyUrl")} labelCol={{ span: 3 }} help={text("onlyEncryptHelp")}>
          <URLPatternsList value={encrypting.onlyURLPatterns} onChange={(patterns) => update({ onlyURLPatterns: patterns ?? [] })} />
        </Form.Item>
      </MoreOptions>
    </Card>
  );
}

export function ContentOptimizationSettings({ clusterId }: { clusterId?: string }) {
  const cluster = useQuery<FindEnabledNodeClusterResponse>({
    queryKey: clusterQueryKeys.settings(clusterId),
    queryFn: () => getClusterSettings(clusterId),
    enabled: Boolean(clusterId),
  });
  const requireCache = cluster.data?.nodeCluster?.webpPolicy?.requireCache;
  return (
    <>
      <Form.Item name={["web", "compression"]} noStyle>
        <CompressionInput />
      </Form.Item>
      <Divider />
      <Form.Item name={["web", "optimization"]} noStyle>
        <PageOptimizationInput />
      </Form.Item>
      <Divider />
      <Form.Item name={["web", "webp"]} noStyle>
        <WebPInput requireCache={requireCache} />
      </Form.Item>
      <Divider />
      <Form.Item name={["web", "hls"]} noStyle>
        <HLSInput />
      </Form.Item>
    </>
  );
}
