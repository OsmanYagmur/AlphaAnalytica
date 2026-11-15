import { ModelAlternative } from '../pages/model/AlternativeParams'
import { ModelBalance } from '../pages/model/Balance'
import { ModelCollateral } from '../pages/model/CollateralPricing'
import { ModelImpact } from '../pages/model/ImpactSimulation'
import { ModelKkb } from '../pages/model/KkbParams'
import { ModelMarketIntel } from '../pages/model/MarketIntelEditor'
import { ModelOverview } from '../pages/model/Overview'
import { ModelRatingLimit } from '../pages/model/RatingLimit'
import { ModelSectors } from '../pages/model/SectorSettings'
import { ModelTraditional } from '../pages/model/TraditionalParams'
import { ModelValidation } from '../pages/model/Validation'
import { ModelVersions } from '../pages/model/Versions'

/** Model Yöneticisi ekranları (ayrı paket, R27). */
export default function ModelRoutes({ segments }: { segments: string[] }) {
  switch (segments[1]) {
    case 'denge':
      return <ModelBalance />
    case 'geleneksel':
      return <ModelTraditional />
    case 'alternatif':
      return <ModelAlternative />
    case 'sektorler':
      return <ModelSectors />
    case 'not-limit':
      return <ModelRatingLimit />
    case 'teminat':
      return <ModelCollateral />
    case 'kkb':
      return <ModelKkb />
    case 'etki':
      return <ModelImpact />
    case 'dogrulama':
      return <ModelValidation />
    case 'piyasa':
      return <ModelMarketIntel />
    case 'surumler':
      return <ModelVersions />
    default:
      return <ModelOverview />
  }
}
