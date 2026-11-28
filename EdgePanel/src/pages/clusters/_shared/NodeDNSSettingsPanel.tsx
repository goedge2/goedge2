import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useIntl } from "@umijs/max";
import { Button, Form, message } from "antd";

import { clusterQueryKeys } from "@/queries/keys";
import { updateNodeDNS } from "@/services/nodeDNS";
import type { NodeDNSClusterOption, NodeDNSDraft } from "@/services/nodeDNSForm";
import { formatErrorMessage } from "@/utils";
import { NodeDNSSettingsFields } from "./NodeDNSSettingsFields";

type Props = {
  nodeId: string;
  clusters: NodeDNSClusterOption[];
  initialClusterId?: string;
  onSaved?: () => void;
};

export function NodeDNSSettingsPanel({ nodeId, clusters, initialClusterId, onSaved }: Props) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [drafts, setDrafts] = useState<NodeDNSDraft>({});
  const hasChanges = Object.values(drafts).some((draft) => Object.keys(draft.addresses).length > 0);

  const handleSave = async () => {
    if (!hasChanges || submitting) return;
    try {
      setSubmitting(true);
      await updateNodeDNS(
        nodeId,
        drafts,
        clusters.map((cluster) => cluster.value),
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodeSettings(nodeId) }),
        queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodeDetail(nodeId) }),
        queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodesBase() }),
        queryClient.invalidateQueries({ queryKey: clusterQueryKeys.clusterNodesBase() }),
        ...Object.keys(drafts).map((clusterId) => queryClient.invalidateQueries({ queryKey: clusterQueryKeys.nodeDNS(nodeId, clusterId) })),
      ]);
      setDrafts({});
      message.success(intl.formatMessage({ id: "common.saveSucceeded" }));
      onSaved?.();
    } catch (error) {
      message.error(formatErrorMessage(intl.formatMessage({ id: "common.saveFailed" }), error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form layout="vertical" onFinish={() => void handleSave()}>
      <NodeDNSSettingsFields nodeId={nodeId} clusters={clusters} initialClusterId={initialClusterId} drafts={drafts} onChange={setDrafts} />
      <Form.Item style={{ marginBottom: 0 }}>
        <Button type="primary" htmlType="submit" disabled={!hasChanges} loading={submitting}>
          {intl.formatMessage({ id: "common.save" })}
        </Button>
      </Form.Item>
    </Form>
  );
}
