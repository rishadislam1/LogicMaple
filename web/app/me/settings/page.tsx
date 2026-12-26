import Account from '../../account'
import { pick } from '../../discovery/locale'

export default async function Settings() {
  return <><Account action="settings" /><p className="row"><a href="/me/settings/privacy">{await pick('Your data: request a copy or deletion', 'আপনার তথ্য: কপি বা মুছে ফেলার অনুরোধ')}</a></p></>
}
