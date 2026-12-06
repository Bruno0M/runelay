import {
  ArrowLeft02Icon,
  Delete02Icon,
  MoreHorizontalIcon,
  PencilEdit02Icon,
  RefreshIcon,
  UserAdd01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { SourceView } from "@runelay/shared";
import { Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { DropdownMenuSeparator } from "@/components/ui/overlay/dropdown-menu-separator";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AddAccountDialog } from "@/modules/catalog/components/add-account-dialog";
import { ConnectorIcon } from "@/modules/catalog/components/connector-icon";
import { addSourceAccount } from "@/modules/sources/api/sources.api";
import { KIND_LABEL, STATUS_LABEL } from "@/modules/sources/constants/source.constants";
import { useBulkSourceActions } from "@/modules/sources/hooks/use-bulk-source-actions";
import { useSourceActions } from "@/modules/sources/hooks/use-source-actions";
import { isAgentLocal } from "@/modules/sources/utils/agent-local";
import { PrivateBadge } from "@/modules/teams/components/private-badge";
import { VisibilityRow } from "@/modules/teams/components/visibility-row";
import { useCan } from "@/modules/teams/hooks/use-can";
import { GoogleOAuthClientForm } from "./google-oauth-client-form";
import { GoogleSourcePanel } from "./google-source-panel";
import { RenameSourceDialog } from "./rename-source-dialog";
import { SourceConnectButton } from "./source-connect-button";
import { SourceContextSection } from "./source-context-section";
import { SourceEditor } from "./source-editor";
import { SourceStatusDot } from "./source-status-dot";

interface SourceDetailProps {
  source: SourceView;
  oauthError?: string;
}

export function SourceDetail({ source, oauthError }: SourceDetailProps) {
  const t = useT();
  const { name, config, status, error, toolCount, enabled, connectedAt } = source;
  const { test, remove } = useSourceActions(name);
  const { visibility } = useBulkSourceActions();
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const confirmAfterCloseRef = useRef(false);
  const canEdit = useCan("connections.edit");
  const canDelete = useCan("connections.delete");
  const canCreate = useCan("connections.create");
  const canAddAccount =
    config.kind === "google" ||
    (config.kind === "mcp" &&
      Object.keys(config.headers).length === 0 &&
      (source.auth === "oauth" || Boolean(source.oauthClientId) || status === "needs_auth"));
  const loginError = status === "ok" ? undefined : oauthError;
  const local = isAgentLocal(source);

  return (
    <div className="flex flex-col gap-4">
      <Link
        to="/connectors"
        search={{ tab: "installed" }}
        className="flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors duration-200 hover:text-foreground"
      >
        <HugeiconsIcon icon={ArrowLeft02Icon} size={16} strokeWidth={1.6} />
        {t("sources.back")}
      </Link>

      <header className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <ConnectorIcon name={name} icon={source.icon} />
          <div className="flex min-w-0 flex-col">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-lg font-semibold">{name}</h1>
              <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                {t(KIND_LABEL[config.kind])}
              </span>
              {source.visibility === "private" && <PrivateBadge />}
            </div>
            <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
              <SourceStatusDot status={status} enabled={enabled} local={local} />
              {!enabled ? t("sources.status.paused") : local ? t("sources.status.agentLocal") : t(STATUS_LABEL[status])}{" "}
              · {t.plural("sources.tools", toolCount)}
              {connectedAt && <> · {t("sources.loginOn", { date: formatDate(connectedAt) })}</>}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <SourceConnectButton source={source} />
          <DropdownMenu
            open={menuOpen}
            onOpenChange={setMenuOpen}
            className="w-52"
            onCloseAutoFocus={(event) => {
              if (!confirmAfterCloseRef.current) return;
              confirmAfterCloseRef.current = false;
              event.preventDefault();
              setRemoving(true);
            }}
            trigger={
              <Button ref={menuButtonRef} variant="ghost" size="icon-sm" aria-label={t("catalog.options", { name })}>
                <HugeiconsIcon icon={MoreHorizontalIcon} size={17} strokeWidth={1.6} />
              </Button>
            }
          >
            <DropdownMenuItem icon={RefreshIcon} disabled={test.isPending} onSelect={() => test.mutate()}>
              {t("sources.test")}
            </DropdownMenuItem>
            {canEdit && (
              <DropdownMenuItem icon={PencilEdit02Icon} onSelect={() => setRenaming(true)}>
                {t("sources.rename.action")}
              </DropdownMenuItem>
            )}
            {canCreate && canAddAccount && (
              <DropdownMenuItem icon={UserAdd01Icon} onSelect={() => setAdding(true)}>
                {t("catalog.addAccount.action")}
              </DropdownMenuItem>
            )}
            {canDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  icon={Delete02Icon}
                  destructive
                  onSelect={() => {
                    confirmAfterCloseRef.current = true;
                    setMenuOpen(false);
                  }}
                >
                  {t("sources.remove")}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenu>
          {canDelete && (
            <ConfirmPopover
              open={removing}
              onOpenChange={setRemoving}
              anchorRef={menuButtonRef}
              title={t("sources.removeTitle", { name })}
              description={t.plural("sources.removeDescription", toolCount)}
              confirmLabel={t("sources.remove")}
              onConfirm={() => {
                remove.mutate();
                navigate({ to: "/connectors", search: { tab: "installed" } });
              }}
            />
          )}
          {canCreate && canAddAccount && (
            <AddAccountDialog
              key={name}
              name={name}
              sourceName={name}
              createAccount={(accountName) => addSourceAccount(name, accountName)}
              open={adding}
              onOpenChange={setAdding}
            />
          )}
        </div>
      </header>

      {local && !loginError ? (
        <p className="rounded-lg bg-muted px-3 py-2 text-[13px] text-pretty text-muted-foreground">
          {t("sources.agentLocalHint")}
        </p>
      ) : (
        (loginError ?? (status === "needs_auth" ? undefined : error)) && (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[13px] break-words text-destructive">
            {loginError ? t("sources.loginFailed", { error: loginError }) : error}
          </p>
        )
      )}

      <VisibilityRow
        area="sources"
        value={source.visibility}
        onChange={(next) => visibility.mutate({ names: [name], visibility: next })}
      />
      <SourceContextSection source={source} />

      {config.kind === "google" ? (
        <>
          <GoogleSourcePanel source={source} config={config} />
          <GoogleOAuthClientForm key={source.updatedAt} source={source} />
        </>
      ) : (
        <SourceEditor key={source.updatedAt} source={source} config={config} />
      )}
      <RenameSourceDialog key={name} name={name} open={renaming} onOpenChange={setRenaming} />
    </div>
  );
}
