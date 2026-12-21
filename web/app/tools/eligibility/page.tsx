import { programmeId } from '../../eligibility/model'
import { EligibilityWorkspace } from '../../eligibility/workspace'

export default async function Page({ searchParams }: { searchParams: Promise<{ programme?: string | string[] }> }) {
  const { programme } = await searchParams
  const selected = programmeId(programme) ? programme : undefined
  return <><title>Check programme eligibility | LogicMaple</title><EligibilityWorkspace key={selected ?? 'catalogue'} selected={selected}/></>
}
