import { useMutation, useQueryClient } from "@tanstack/react-query";
import { translate } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { activateLicense, licenseQuery } from "@/modules/system/api/system.api";

export const useActivateLicense = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: activateLicense,
    onSuccess: (view) => {
      queryClient.setQueryData(licenseQuery.queryKey, view);
      toast(translate("settings.license.activated"));
    },
  });
};
