import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { packagesApi } from '@/lib/api'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'

/** Tier 2 #8 «Абонементы» — master-side manual issue. Gated by NEXT_PUBLIC_PACKAGE_ISSUE_ENABLED (FE)
 *  + app.packages.manual-issue.enabled (BE 404). */

export function useMyMasterPackages(enabled = true) {
  return useQuery({
    queryKey: ['master', 'packages', 'mine'],
    queryFn: () => packagesApi.myMasterPackages().then((r) => r.data.data),
    staleTime: 60_000,
    enabled,
  })
}

export function useIssuePackage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ packageId, clientId }: { packageId: string; clientId: string }) =>
      packagesApi.issue(packageId, clientId).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['crm'] }) // the client's card/visit data may reflect the abonement
      toast.success('Абонемент выдан')
    },
    onError: (err) => handleMutationError(err),
  })
}
