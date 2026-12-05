import { useLocation } from "@tanstack/react-router";

export const useActiveMemoryFolder = () => {
  const pathname = useLocation({ select: (location) => location.pathname.replace(/\/$/, "") });
  const folder = useLocation({ select: (location) => (location.search as { folder?: string }).folder });
  const onMemory = pathname === "/memory";
  return { onMemory, folder: onMemory ? folder : undefined };
};
