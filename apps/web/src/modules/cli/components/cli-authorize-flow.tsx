import type { CliAuthRequestView } from "@runelay/shared";
import { AnimatePresence } from "motion/react";
import { useState } from "react";
import { CliAuthorizeCard } from "@/modules/cli/components/cli-authorize-card";
import { CliCodeForm } from "@/modules/cli/components/cli-code-form";

export function CliAuthorizeFlow() {
  const [request, setRequest] = useState<CliAuthRequestView | null>(null);

  return (
    <AnimatePresence mode="wait" initial={false}>
      {request ? <CliAuthorizeCard key="ask" request={request} /> : <CliCodeForm key="code" onFound={setRequest} />}
    </AnimatePresence>
  );
}
