import {
  AssistantRuntimeProvider,
  AuiIf,
  AuiConfig,
  ComposerPrimitive,
  MessagePartPrimitive,
  MessagePrimitive,
  Tools,
  ThreadPrimitive,
  type ChatModelAdapter,
  type ToolCallMessagePartProps,
  type ThreadMessage,
  type ThreadMessageLike,
  defineToolkit,
  groupPartByType,
  useInlineRender,
  useAuiState,
  useLocalRuntime,
} from "@assistant-ui/react";
import { MarkdownTextPrimitive } from "@assistant-ui/react-markdown";
import "@assistant-ui/react-markdown/styles/dot.css";
import {
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  HistoryOutlined,
  LinkOutlined,
  MenuOutlined,
  PlusOutlined,
  RobotOutlined,
  SendOutlined,
  StopOutlined,
} from "@ant-design/icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntl } from "@umijs/max";
import { App, Button, Drawer, Dropdown, Empty, Input, Modal, Popconfirm, Space, Spin, Tag, Tooltip, Typography } from "antd";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";

import {
  applyActionEvent,
  attachAIAgentActionsToMessages,
  formatAIAgentActionArguments,
  decodeStoredMessages,
  collectActionResourceLinks,
  shouldReloadConversationAfterRun,
  getAIAgentConfirmationParentID,
  type AIAgentAction,
  type AIAgentStreamEvent,
} from "./model";
import {
  aiAgentQueryKeys,
  cancelAIAgentAction,
  clearAIAgentSession,
  confirmAIAgentAction,
  createAIAgentSession,
  deleteAIAgentSession,
  listAIAgentSessions,
  readAIAgentConfig,
  readAIAgentConversation,
  renameAIAgentSession,
  createTelegramBinding,
  deleteTelegramBinding,
  readTelegramBinding,
  streamAIAgentChat,
  type AIAgentSession,
} from "@/services/aiAgent";
import { formatErrorMessage } from "@/utils";

type AIAgentPanelProps = {
  onClose: () => void;
};

type AIAgentThreadProps = {
  sessionId: string;
  initialMessages: ThreadMessageLike[];
  actions: AIAgentAction[];
  busyActionId: string;
  onActionEvent: (event: AIAgentStreamEvent) => void;
  onRunningChange: (running: boolean) => void;
  onRunComplete: (hasPendingAction: boolean) => Promise<void>;
  onBusyActionChange: (actionId: string) => void;
  onCancelAction: (action: AIAgentAction) => void;
};

const toolLabels: Record<string, string> = {
  request_automatic_certificate: "aiAgent.tool.requestCertificate",
  create_server: "aiAgent.tool.createServer",
  update_site_config: "aiAgent.tool.updateSite",
  purge_site_cache: "aiAgent.tool.purgeCache",
  create_node_grant: "aiAgent.tool.createGrant",
  create_node: "aiAgent.tool.createNode",
  install_node: "aiAgent.tool.installNode",
};

function getLastUserText(messages: readonly ThreadMessage[]): string {
  const message = [...messages].reverse().find((item) => item.role === "user");
  if (!message || message.role !== "user") {
    return "";
  }
  return message.content
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n")
    .trim();
}

const groupedMessageParts = groupPartByType({
  reasoning: ["group-reasoning"],
  "standalone-tool-call": [],
});

function AIAgentMessageText() {
  return <MarkdownTextPrimitive className="edge-ai-message-text edge-ai-markdown" remarkPlugins={[remarkGfm, remarkBreaks]} defer />;
}

function UserMessageText() {
  return <MessagePartPrimitive.Text component="div" className="edge-ai-message-text" />;
}

function ThinkingIndicator() {
  const intl = useIntl();
  return (
    <div className="edge-ai-thinking" role="status" aria-label={intl.formatMessage({ id: "aiAgent.thinking" })}>
      <Spin size="small" />
      <span>{intl.formatMessage({ id: "aiAgent.thinking" })}</span>
      <span className="edge-ai-thinking-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}

function AIAgentReasoningSection({ children, running }: { children: React.ReactNode; running: boolean }) {
  const intl = useIntl();
  return (
    <details className={`edge-ai-reasoning${running ? " edge-ai-reasoning-running" : ""}`} open={running}>
      <summary>{intl.formatMessage({ id: running ? "aiAgent.analyzing" : "aiAgent.reasoningSummary" })}</summary>
      <div className="edge-ai-reasoning-content">{children}</div>
    </details>
  );
}

function AIAgentReasoningText() {
  const text = useAuiState((state) => (state.part.type === "reasoning" ? state.part.text : ""));
  return <div className="edge-ai-reasoning-text">{text}</div>;
}

function AIAgentThreadMessage() {
  const role = useAuiState((state) => state.message.role);
  return (
    <MessagePrimitive.Root className={`edge-ai-message edge-ai-message-${role}`}>
      <div className="edge-ai-message-content">
        {role === "assistant" ? (
          <MessagePrimitive.GroupedParts groupBy={groupedMessageParts} indicator="empty">
            {({ part, children }) => {
              switch (part.type) {
                case "group-reasoning":
                  return <AIAgentReasoningSection running={part.status.type === "running"}>{children}</AIAgentReasoningSection>;
                case "reasoning":
                  return <AIAgentReasoningText />;
                case "text":
                  return (
                    <div className="edge-ai-message-bubble">
                      <AIAgentMessageText />
                    </div>
                  );
                case "tool-call":
                  return part.toolUI ?? null;
                case "indicator":
                  return <ThinkingIndicator />;
                default:
                  return null;
              }
            }}
          </MessagePrimitive.GroupedParts>
        ) : (
          <div className="edge-ai-message-bubble">
            <MessagePrimitive.Parts components={{ Text: UserMessageText }} />
          </div>
        )}
      </div>
    </MessagePrimitive.Root>
  );
}

function AIAgentThread({
  sessionId,
  initialMessages,
  actions,
  busyActionId,
  onActionEvent,
  onRunningChange,
  onRunComplete,
  onBusyActionChange,
  onCancelAction,
}: AIAgentThreadProps) {
  const intl = useIntl();
  const intlRef = useRef(intl);
  intlRef.current = intl;
  const confirmationActionRef = useRef<AIAgentAction | null>(null);
  const chatModel = useMemo<ChatModelAdapter>(
    () => ({
      async *run({ messages, abortSignal }) {
        const confirmationAction = confirmationActionRef.current;
        confirmationActionRef.current = null;
        const userText = getLastUserText(messages);
        let responseText = "";
        let reasoningText = "";
        let emittedActionPlaceholder = false;
        const events: AIAgentStreamEvent[] = [];
        onRunningChange(true);
        try {
          const stream = confirmationAction
            ? confirmAIAgentAction(sessionId, confirmationAction.id, abortSignal)
            : streamAIAgentChat(sessionId, userText, abortSignal);
          for await (const event of stream) {
            events.push(event);
            if (event.type.startsWith("action")) {
              onActionEvent(event);
            }
            if (event.type === "textDelta" && event.text) {
              responseText += event.text;
              yield {
                content: [
                  ...(reasoningText ? [{ type: "reasoning" as const, text: reasoningText }] : []),
                  { type: "text" as const, text: responseText },
                ],
              };
            }
            if (event.type === "reasoningDelta" && event.text) {
              reasoningText += event.text;
              yield {
                content: [
                  { type: "reasoning" as const, text: reasoningText },
                  ...(responseText ? [{ type: "text" as const, text: responseText }] : []),
                ],
              };
            }
            if (event.type === "actionPending") {
              emittedActionPlaceholder = true;
              yield {
                content: [
                  ...(reasoningText ? [{ type: "reasoning" as const, text: reasoningText }] : []),
                  { type: "text" as const, text: responseText || intlRef.current.formatMessage({ id: "aiAgent.confirmPrompt" }) },
                  {
                    type: "tool-call" as const,
                    toolCallId: event.actionId ?? event.messageId ?? "pending-action",
                    toolName: event.toolName ?? "action",
                    args: (event.argumentsJSON ?? {}) as never,
                    argsText: JSON.stringify(event.argumentsJSON ?? {}),
                  },
                ],
                status: { type: "requires-action" as const, reason: "tool-calls" as const },
              };
            }
          }
          if (responseText.length === 0 && !emittedActionPlaceholder) {
            yield { content: [{ type: "text", text: intlRef.current.formatMessage({ id: "aiAgent.processed" }) }] };
          }
        } catch (error) {
          yield { content: [{ type: "text", text: formatErrorMessage(intlRef.current.formatMessage({ id: "aiAgent.requestFailed" }), error) }] };
        } finally {
          await onRunComplete(shouldReloadConversationAfterRun(events, Boolean(confirmationAction)));
          if (confirmationAction) {
            onBusyActionChange("");
          }
          onRunningChange(false);
        }
      },
    }),
    [onActionEvent, onBusyActionChange, onRunComplete, onRunningChange, sessionId],
  );
  const runtime = useLocalRuntime(chatModel, { initialMessages });
  const handleConfirmAction = useCallback(
    (action: AIAgentAction) => {
      if (confirmationActionRef.current || busyActionId) {
        return;
      }
      confirmationActionRef.current = action;
      onBusyActionChange(action.id);
      onRunningChange(true);
      const messages = runtime.thread.getState().messages;
      runtime.thread.startRun({ parentId: getAIAgentConfirmationParentID(action.messageId, messages[messages.length - 1]?.id) });
    },
    [busyActionId, onBusyActionChange, onRunningChange, runtime],
  );
  const toolkit = useAIAgentToolkit({ actions, busyActionId, onConfirmAction: handleConfirmAction, onCancelAction });
  const runtimeConfig = useMemo(() => AuiConfig({ tools: Tools({ toolkit }) }), [toolkit]);
  return (
    <AssistantRuntimeProvider runtime={runtime} config={runtimeConfig}>
      <ThreadPrimitive.Root className="edge-ai-thread">
        <ThreadPrimitive.Viewport className="edge-ai-thread-viewport" autoScroll turnAnchor="top">
          <AuiIf condition={(state) => state.thread.isEmpty}>
            <div className="edge-ai-empty">
              <div className="edge-ai-empty-icon">
                <RobotOutlined />
              </div>
              <Typography.Title level={5}>{intl.formatMessage({ id: "aiAgent.startTitle" })}</Typography.Title>
              <Typography.Text type="secondary">{intl.formatMessage({ id: "aiAgent.startDescription" })}</Typography.Text>
            </div>
          </AuiIf>
          <ThreadPrimitive.Messages>{() => <AIAgentThreadMessage />}</ThreadPrimitive.Messages>
          <ThreadPrimitive.ViewportFooter className="edge-ai-thread-footer">
            <ComposerPrimitive.Root className="edge-ai-composer" compact>
              <ComposerPrimitive.Input
                cancelOnEscape
                className="edge-ai-composer-input"
                placeholder={intl.formatMessage({ id: "aiAgent.inputPlaceholder" })}
                rows={1}
                submitMode="enter"
              />
              <AuiIf condition={(state) => !state.thread.isRunning}>
                <ComposerPrimitive.Send
                  render={<Button type="primary" shape="circle" icon={<SendOutlined />} aria-label={intl.formatMessage({ id: "aiAgent.send" })} />}
                />
              </AuiIf>
              <AuiIf condition={(state) => state.thread.isRunning}>
                <ComposerPrimitive.Cancel
                  render={<Button danger shape="circle" icon={<StopOutlined />} aria-label={intl.formatMessage({ id: "aiAgent.stop" })} />}
                />
              </AuiIf>
            </ComposerPrimitive.Root>
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

function ResourceLinks({ result }: { result?: Record<string, unknown> }) {
  const intl = useIntl();
  if (!result) {
    return null;
  }
  const links = collectActionResourceLinks(result);
  if (links.length === 0) {
    return null;
  }
  return (
    <Space wrap size={4}>
      {links.map((link) =>
        link.type === "server" ? (
          <Button key={`server-${link.id}`} type="link" size="small" icon={<LinkOutlined />} href={`#/servers/${link.id}/dashboard`}>
            {intl.formatMessage({ id: "aiAgent.viewServer" }, { id: link.id })}
          </Button>
        ) : (
          <Button key={`certificate-${link.id}`} type="link" size="small" icon={<LinkOutlined />} href="#/servers/certs">
            {intl.formatMessage({ id: "aiAgent.viewCertificate" }, { id: link.id })}
          </Button>
        ),
      )}
    </Space>
  );
}

type AIAgentToolUIProps = ToolCallMessagePartProps & {
  action?: AIAgentAction;
  busy: boolean;
  onConfirmAction: (action: AIAgentAction) => void;
  onCancelAction: (action: AIAgentAction) => void;
};

function AIAgentToolUI({ action, args, isError, result, status, toolCallId, toolName, busy, onConfirmAction, onCancelAction }: AIAgentToolUIProps) {
  const intl = useIntl();
  const actionStatus =
    action?.status ??
    (status.type === "requires-action" ? "pending" : status.type === "running" ? "running" : isError ? "failed" : result ? "succeeded" : "running");
  const statusDisplay = {
    pending: { color: "warning", text: intl.formatMessage({ id: "aiAgent.status.pending" }) },
    running: { color: "processing", text: intl.formatMessage({ id: "aiAgent.status.running" }) },
    succeeded: { color: "success", text: intl.formatMessage({ id: "aiAgent.status.succeeded" }) },
    failed: { color: "error", text: intl.formatMessage({ id: "aiAgent.status.failed" }) },
    cancelled: { color: "default", text: intl.formatMessage({ id: "aiAgent.status.cancelled" }) },
  }[actionStatus] ?? { color: "default", text: actionStatus };
  const error = action?.error ?? (typeof result === "object" && result && "error" in result && typeof result.error === "string" ? result.error : "");
  const displayArguments = useMemo(() => formatAIAgentActionArguments(toolName, args as Record<string, unknown>), [args, toolName]);
  const renderedAction: AIAgentAction = action ?? {
    id: toolCallId,
    messageId: "",
    toolName,
    argumentsJSON: args as Record<string, unknown>,
    status: actionStatus,
  };
  const toolLabel = toolLabels[toolName] ? intl.formatMessage({ id: toolLabels[toolName] }) : toolName;
  return (
    <section className={`edge-ai-tool edge-ai-tool-${actionStatus}`} aria-label={`${toolLabel}: ${statusDisplay.text}`}>
      <div className="edge-ai-tool-heading">
        <Typography.Text strong>{toolLabel}</Typography.Text>
        <Tag color={statusDisplay.color}>{statusDisplay.text}</Tag>
      </div>
      <pre className="edge-ai-tool-arguments">{JSON.stringify(displayArguments, null, 2)}</pre>
      {error ? <Typography.Text type="danger">{error}</Typography.Text> : null}
      <ResourceLinks result={result && typeof result === "object" ? (result as Record<string, unknown>) : undefined} />
      {busy && actionStatus !== "pending" ? (
        <div className="edge-ai-tool-replying" role="status">
          <Spin size="small" />
          <span>{intl.formatMessage({ id: "aiAgent.replying" })}</span>
        </div>
      ) : null}
      {actionStatus === "pending" ? (
        <Space className="edge-ai-tool-actions">
          <Button type="primary" size="small" onClick={() => onConfirmAction(renderedAction)} loading={busy}>
            {intl.formatMessage({ id: "aiAgent.approve" })}
          </Button>
          <Button size="small" onClick={() => onCancelAction(renderedAction)} disabled={busy}>
            {intl.formatMessage({ id: "aiAgent.reject" })}
          </Button>
        </Space>
      ) : null}
    </section>
  );
}

function useAIAgentToolkit({
  actions,
  busyActionId,
  onConfirmAction,
  onCancelAction,
}: Pick<AIAgentThreadProps, "actions" | "busyActionId" | "onCancelAction"> & { onConfirmAction: (action: AIAgentAction) => void }) {
  const render = useInlineRender((props) => {
    const action = actions.find((item) => item.id === props.toolCallId);
    return (
      <AIAgentToolUI
        {...props}
        action={action}
        busy={busyActionId === props.toolCallId}
        onConfirmAction={onConfirmAction}
        onCancelAction={onCancelAction}
      />
    );
  });
  return useMemo(
    () =>
      defineToolkit({
        request_automatic_certificate: { type: "backend", display: "standalone", render },
        create_server: { type: "backend", display: "standalone", render },
        update_site_config: { type: "backend", display: "standalone", render },
        purge_site_cache: { type: "backend", display: "standalone", render },
        create_node_grant: { type: "backend", display: "standalone", render },
        create_node: { type: "backend", display: "standalone", render },
        install_node: { type: "backend", display: "standalone", render },
      }),
    [render],
  );
}

export default function AIAgentPanel({ onClose }: AIAgentPanelProps) {
  const intl = useIntl();
  const intlRef = useRef(intl);
  intlRef.current = intl;
  const text = (id: string) => intl.formatMessage({ id });
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [actions, setActions] = useState<AIAgentAction[]>([]);
  const [running, setRunning] = useState(false);
  const [busyActionId, setBusyActionId] = useState("");
  const [telegramBindingOpen, setTelegramBindingOpen] = useState(false);
  const [telegramBindingLink, setTelegramBindingLink] = useState("");
  const [telegramBindingBusy, setTelegramBindingBusy] = useState(false);
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const configQuery = useQuery({ queryKey: aiAgentQueryKeys.config, queryFn: readAIAgentConfig });
  const sessionsQuery = useQuery({ queryKey: aiAgentQueryKeys.sessions, queryFn: listAIAgentSessions });
  const conversationQuery = useQuery({
    queryKey: aiAgentQueryKeys.conversation(selectedSessionId),
    queryFn: () => readAIAgentConversation(selectedSessionId),
    enabled: Boolean(selectedSessionId),
  });
  const telegramBindingQuery = useQuery({
    queryKey: aiAgentQueryKeys.telegramBinding,
    queryFn: readTelegramBinding,
    enabled:
      telegramBindingOpen && Boolean(configQuery.data?.telegramEnabled && configQuery.data.hasTelegramToken && configQuery.data.telegramBotUsername),
  });

  const selectSession = useCallback((sessionId: string) => {
    setSelectedSessionId(sessionId);
    setRevision((value) => value + 1);
    setSessionsOpen(false);
  }, []);

  useEffect(() => {
    const sessions = sessionsQuery.data;
    if (!sessions) {
      return;
    }
    if (sessions.length === 0) {
      void createAIAgentSession()
        .then(async (session) => {
          await queryClient.invalidateQueries({ queryKey: aiAgentQueryKeys.sessions });
          selectSession(session.id);
        })
        .catch((error) => message.error(formatErrorMessage(intlRef.current.formatMessage({ id: "aiAgent.createSessionFailed" }), error)));
      return;
    }
    if (!selectedSessionId || !sessions.some((session) => session.id === selectedSessionId)) {
      setSelectedSessionId(sessions[0].id);
    }
  }, [message, queryClient, selectSession, selectedSessionId, sessionsQuery.data]);

  useEffect(() => {
    setActions(conversationQuery.data?.actions ?? []);
  }, [conversationQuery.data?.actions]);

  const currentSession = sessionsQuery.data?.find((session) => session.id === selectedSessionId);
  const telegramReady = Boolean(configQuery.data?.telegramEnabled && configQuery.data.hasTelegramToken && configQuery.data.telegramBotUsername);
  const initialMessages = useMemo(
    () =>
      attachAIAgentActionsToMessages(
        decodeStoredMessages(conversationQuery.data?.messages ?? [], intlRef.current.formatMessage({ id: "aiAgent.generationFailed" })),
        conversationQuery.data?.actions ?? [],
      ),
    [conversationQuery.data?.actions, conversationQuery.data?.messages],
  );

  const handleNewSession = async () => {
    try {
      const session = await createAIAgentSession();
      await queryClient.invalidateQueries({ queryKey: aiAgentQueryKeys.sessions });
      selectSession(session.id);
    } catch (error) {
      message.error(formatErrorMessage(text("aiAgent.createSessionFailed"), error));
    }
  };

  const handleRename = (session: AIAgentSession) => {
    let title = session.title;
    modal.confirm({
      title: text("aiAgent.renameSession"),
      content: <Input defaultValue={session.title} maxLength={255} autoFocus onChange={(event) => (title = event.target.value)} />,
      okText: text("aiAgent.save"),
      cancelText: text("aiAgent.cancel"),
      onOk: async () => {
        if (!title.trim()) {
          throw new Error(intlRef.current.formatMessage({ id: "aiAgent.sessionNameRequired" }));
        }
        await renameAIAgentSession(session.id, title.trim());
        await queryClient.invalidateQueries({ queryKey: aiAgentQueryKeys.sessions });
      },
    });
  };

  const handleDelete = async (session: AIAgentSession) => {
    try {
      await deleteAIAgentSession(session.id);
      if (session.id === selectedSessionId) {
        setSelectedSessionId("");
      }
      await queryClient.invalidateQueries({ queryKey: aiAgentQueryKeys.sessions });
    } catch (error) {
      message.error(formatErrorMessage(text("aiAgent.deleteSessionFailed"), error));
    }
  };

  const handleClear = async () => {
    if (!selectedSessionId) {
      return;
    }
    try {
      await clearAIAgentSession(selectedSessionId);
      setActions([]);
      await queryClient.invalidateQueries({ queryKey: aiAgentQueryKeys.conversation(selectedSessionId) });
      setRevision((value) => value + 1);
      message.success(text("aiAgent.clearSuccess"));
    } catch (error) {
      message.error(formatErrorMessage(text("aiAgent.clearFailed"), error));
    }
  };

  const handleCreateTelegramBinding = async () => {
    if (!selectedSessionId) return;
    setTelegramBindingBusy(true);
    try {
      const result = await createTelegramBinding(selectedSessionId);
      setTelegramBindingLink(result.bindURL);
      await queryClient.invalidateQueries({ queryKey: aiAgentQueryKeys.telegramBinding });
      message.success(text("aiAgent.bindingCreated"));
    } catch (error) {
      message.error(formatErrorMessage(text("aiAgent.bindingCreateFailed"), error));
    } finally {
      setTelegramBindingBusy(false);
    }
  };

  const handleDeleteTelegramBinding = async () => {
    setTelegramBindingBusy(true);
    try {
      await deleteTelegramBinding();
      setTelegramBindingLink("");
      await queryClient.invalidateQueries({ queryKey: aiAgentQueryKeys.telegramBinding });
      message.success(text("aiAgent.bindingRemoved"));
    } catch (error) {
      message.error(formatErrorMessage(text("aiAgent.bindingRemoveFailed"), error));
    } finally {
      setTelegramBindingBusy(false);
    }
  };

  const handleActionEvent = useCallback((event: AIAgentStreamEvent) => {
    setActions((current) => applyActionEvent(current, event));
  }, []);

  const refreshConversation = useCallback(
    async (hasPendingAction: boolean) => {
      await queryClient.invalidateQueries({ queryKey: aiAgentQueryKeys.sessions });
      if (!hasPendingAction || !selectedSessionId) {
        return;
      }
      await queryClient.invalidateQueries({ queryKey: aiAgentQueryKeys.conversation(selectedSessionId) });
      setRevision((value) => value + 1);
    },
    [queryClient, selectedSessionId],
  );

  const handleCancelAction = async (action: AIAgentAction) => {
    if (!selectedSessionId) {
      return;
    }
    try {
      await cancelAIAgentAction(selectedSessionId, action.id);
      setActions((current) => current.map((item) => (item.id === action.id ? { ...item, status: "cancelled" } : item)));
    } catch (error) {
      message.error(formatErrorMessage(text("aiAgent.cancelActionFailed"), error));
    }
  };

  return (
    <div className="edge-ai-panel">
      <header className="edge-ai-panel-header edge-ai-drag-handle">
        <Space size={10}>
          <button
            type="button"
            className="edge-ai-header-icon edge-ai-no-drag"
            onClick={() => setSessionsOpen(true)}
            aria-label={text("aiAgent.openSessions")}
          >
            <MenuOutlined />
          </button>
          <div>
            <Typography.Text strong className="edge-ai-panel-title">
              AI Agent
            </Typography.Text>
            <div className="edge-ai-panel-subtitle">{currentSession?.title || text("aiAgent.prepareSession")}</div>
          </div>
        </Space>
        <Space size={2} className="edge-ai-no-drag">
          {telegramReady ? (
            <Tooltip title={text("aiAgent.bindTelegramTip")}>
              <Dropdown
                menu={{
                  items: [{ key: "telegram", label: text("aiAgent.bindTelegram") }],
                  onClick: () => {
                    setTelegramBindingOpen(true);
                    setTelegramBindingLink("");
                  },
                }}
                trigger={["click"]}
              >
                <Button type="text" size="small" icon={<LinkOutlined />} aria-label={text("aiAgent.bindTelegram")} />
              </Dropdown>
            </Tooltip>
          ) : null}
          <Tooltip title={text("aiAgent.newSession")}>
            <Button type="text" size="small" icon={<PlusOutlined />} onClick={() => void handleNewSession()} disabled={running} />
          </Tooltip>
          <Popconfirm
            title={text("aiAgent.clearSessionTitle")}
            description={text("aiAgent.clearSessionDescription")}
            onConfirm={() => void handleClear()}
            disabled={!selectedSessionId || running}
          >
            <Tooltip title={text("aiAgent.clearSession")}>
              <Button type="text" size="small" icon={<DeleteOutlined />} disabled={!selectedSessionId || running} />
            </Tooltip>
          </Popconfirm>
          <Button type="text" size="small" icon={<CloseOutlined />} onClick={onClose} aria-label={text("aiAgent.close")} />
        </Space>
      </header>

      <main className="edge-ai-panel-body">
        {sessionsQuery.isPending || (selectedSessionId && conversationQuery.isPending) ? (
          <div className="edge-ai-loading">
            <Spin />
          </div>
        ) : selectedSessionId ? (
          <>
            <AIAgentThread
              key={`${selectedSessionId}:${revision}`}
              sessionId={selectedSessionId}
              initialMessages={initialMessages}
              actions={actions}
              busyActionId={busyActionId}
              onActionEvent={handleActionEvent}
              onRunningChange={setRunning}
              onRunComplete={refreshConversation}
              onBusyActionChange={setBusyActionId}
              onCancelAction={(action) => void handleCancelAction(action)}
            />
          </>
        ) : (
          <Empty description={text("aiAgent.noSessions")} />
        )}
      </main>

      <Drawer
        title={
          <Space>
            <HistoryOutlined />
            {text("aiAgent.sessionHistory")}
          </Space>
        }
        open={sessionsOpen}
        onClose={() => setSessionsOpen(false)}
        getContainer={false}
        size="86%"
        rootStyle={{ position: "absolute" }}
        extra={<Button type="text" icon={<PlusOutlined />} onClick={() => void handleNewSession()} disabled={running} />}
      >
        <div className="edge-ai-session-list">
          {(sessionsQuery.data ?? []).map((session) => (
            <div key={session.id} className={`edge-ai-session-item${session.id === selectedSessionId ? " edge-ai-session-active" : ""}`}>
              <button type="button" className="edge-ai-session-copy" onClick={() => selectSession(session.id)}>
                <Typography.Text strong ellipsis>
                  {session.title}
                </Typography.Text>
                <Typography.Text type="secondary" ellipsis className="edge-ai-session-description">
                  {session.provider} · {session.model}
                </Typography.Text>
              </button>
              <Space size={0}>
                <Button type="text" size="small" icon={<EditOutlined />} onClick={() => handleRename(session)} disabled={running} />
                <Popconfirm title={text("aiAgent.deleteSession")} onConfirm={() => void handleDelete(session)} disabled={running}>
                  <Button type="text" danger size="small" icon={<DeleteOutlined />} disabled={running} />
                </Popconfirm>
              </Space>
            </div>
          ))}
          {(sessionsQuery.data?.length ?? 0) === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text("aiAgent.noConversation")} />
          ) : null}
        </div>
      </Drawer>
      <Modal
        title={text("aiAgent.telegramTitle")}
        open={telegramBindingOpen}
        zIndex={1100}
        onCancel={() => setTelegramBindingOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <Space orientation="vertical" style={{ width: "100%" }} size={12}>
          <Typography.Paragraph type="secondary">{text("aiAgent.telegramDescription")}</Typography.Paragraph>
          {telegramBindingQuery.data?.binding?.bound ? (
            <Typography.Text>
              {intl.formatMessage(
                { id: "aiAgent.currentBinding" },
                { user: telegramBindingQuery.data.binding.telegramUsername || telegramBindingQuery.data.binding.telegramUserId },
              )}
            </Typography.Text>
          ) : (
            <Typography.Text type="secondary">{text("aiAgent.noBinding")}</Typography.Text>
          )}
          {telegramBindingLink ? (
            <Space.Compact block>
              <Input value={telegramBindingLink} readOnly />
              <Button onClick={() => void navigator.clipboard?.writeText(telegramBindingLink)}>{text("aiAgent.copy")}</Button>
            </Space.Compact>
          ) : null}
          <Space>
            <Button type="primary" onClick={() => void handleCreateTelegramBinding()} loading={telegramBindingBusy} disabled={!selectedSessionId}>
              {text(telegramBindingLink ? "aiAgent.regenerateLink" : "aiAgent.generateLink")}
            </Button>
            {telegramBindingQuery.data?.binding?.bound ? (
              <Popconfirm title={text("aiAgent.removeBindingConfirm")} onConfirm={() => void handleDeleteTelegramBinding()}>
                <Button danger loading={telegramBindingBusy}>
                  {text("aiAgent.removeBinding")}
                </Button>
              </Popconfirm>
            ) : null}
          </Space>
        </Space>
      </Modal>
    </div>
  );
}
