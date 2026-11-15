import { PortfolioFirmDetail } from '../pages/portfoy/FirmDetail'
import { PortfolioFirmList } from '../pages/portfoy/FirmList'
import { PortfolioSummary } from '../pages/portfoy/Summary'

/** Portföy Yöneticisi ekranları (ayrı paket, R27). */
export default function PortfoyRoutes({ segments }: { segments: string[] }) {
  if (segments[1] === 'firma' && segments[2]) return <PortfolioFirmDetail key={segments[2]} firmId={segments[2]} />
  if (segments[1] === 'firmalar') return <PortfolioFirmList />
  return <PortfolioSummary />
}
