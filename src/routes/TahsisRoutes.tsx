import { CreditMemo } from '../pages/tahsis/CreditMemo'
import { Evaluation } from '../pages/tahsis/Evaluation'
import { NewApplication } from '../pages/tahsis/NewApplication'
import { Queue } from '../pages/tahsis/Queue'

/** Tahsis Yöneticisi ekranları (ayrı paket, R27). */
export default function TahsisRoutes({ segments }: { segments: string[] }) {
  if (segments[1] === 'yeni') return <NewApplication />
  if (segments[1] === 'firma' && segments[2] && segments[3] === 'ozet') return <CreditMemo key={segments[2]} firmId={segments[2]} />
  if (segments[1] === 'firma' && segments[2]) return <Evaluation key={segments[2]} firmId={segments[2]} initialTab={segments[3]} />
  return <Queue />
}
