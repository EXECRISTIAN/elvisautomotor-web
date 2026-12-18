import { useRef } from 'react'
import { GraphQLClient } from 'graphql-request'
import { startOnboarding, completeOnboarding, getStoreSetupState } from '../actions/onboarding'
import { seedItemLabel, type SectionType } from '../config/templates'
import { requestSeedRecord, runSeedPhases, validateDealershipSeed, type SeedEntity } from '../utils/seedRecords'
import { DEFAULT_STORE_LOGO_COLOR, DEFAULT_STORE_LOGO_ICON, normalizeStoreLogoColor } from '@/features/lib/store-logo'
import type { OnboardingStep, TemplateType } from './useOnboardingState'

const GRAPHQL_ENDPOINT = '/api/graphql'

interface OnboardingApiProps {
  selectedTemplate: TemplateType
  currentJsonData: any
  completedItems: Record<string, string[]>
  setProgress: (message: string) => void
  setItemLoading: (type: string, item: string) => void
  setItemCompleted: (type: string, item: string) => void
  setItemError: (type: string, item: string, errorMessage: string) => void
  setStep: (step: OnboardingStep) => void
  setError: (error: string | null) => void
  setIsLoading: (loading: boolean) => void
  resetOnboardingState: () => void
}

function errorMessage(error: any) {
  if (error?.response?.errors?.length) {
    return error.response.errors.map((item: any) => item.message || 'Error desconocido').join('\n')
  }
  return error?.message || 'Error desconocido'
}

export function useOnboardingApi({
  currentJsonData,
  setProgress,
  setItemLoading,
  setItemCompleted,
  setItemError,
  setStep,
  setError,
  setIsLoading,
  resetOnboardingState,
}: OnboardingApiProps) {
  const running = useRef(false)
  // Set once this dialog has passed the setup check, so a retry of the same run is never refused.
  const startedRun = useRef(false)

  const runOnboarding = async () => {
    if (running.current) return
    running.current = true
    setIsLoading(true)
    setError(null)
    resetOnboardingState()
    setStep('progress')
    setProgress('Starting onboarding...')

    try {
      validateDealershipSeed(currentJsonData)
      const setup = await getStoreSetupState()
      if (!setup.success) throw new Error('No se pudo comprobar el estado de la configuración')
      if (setup.configured && !setup.resumable && !startedRun.current) throw new Error('Este negocio ya está configurado')
      startedRun.current = true
      const client = new GraphQLClient(GRAPHQL_ENDPOINT, { headers: { 'Content-Type': 'application/json' } })
      const data = currentJsonData
      let rooftopId = ''

      // Each record is saved on its own; a retry reuses records that were already saved.
      const createSection = async (
        type: SectionType,
        entity: SeedEntity,
        message: string,
        records: any[],
        toInput: (record: any) => any
      ) => {
        setProgress(message)
        for (const record of records) {
          const label = seedItemLabel(type, record)
          setItemLoading(type, label)
          try {
            const saved = await requestSeedRecord(client, entity, toInput(record))
            setItemCompleted(type, label)
            if (saved.rooftopId) rooftopId = saved.rooftopId
          } catch (itemError) {
            setItemError(type, label, errorMessage(itemError))
            throw itemError
          }
        }
      }
      const atRooftop = (record: any) => ({ ...record, rooftopId })

      await runSeedPhases(startOnboarding, [
        () => createSection('dealership', 'Dealership', 'Creando el negocio...', [data.dealership], dealership => ({
          ...dealership,
          logoIcon: dealership.logoIcon || DEFAULT_STORE_LOGO_ICON,
          logoColor: normalizeStoreLogoColor(dealership.logoColor || DEFAULT_STORE_LOGO_COLOR),
        })),
        () => createSection('vehicleMakes', 'Make', 'Creando marcas...', data.vehicleMakes, make => ({ name: make.name })),
        () => createSection('vehicleModels', 'Model', 'Creando modelos...', data.vehicleModels, model => model),
        () => createSection('vehicles', 'Vehicle', 'Cargando inventario...', data.vehicles, atRooftop),
        () => createSection('services', 'ServicePackage', 'Creando servicios de taller...', data.services, atRooftop),
        () => createSection('parts', 'Part', 'Cargando repuestos...', data.parts, atRooftop),
        () => createSection('financeProducts', 'FinanceProduct', 'Creando productos financieros...', data.financeProducts, atRooftop),
        () => createSection('leadRoutingRules', 'LeadRoutingRule', 'Creando reglas de asignación...', data.leadRoutingRules, atRooftop),
        () => createSection('accountingMappings', 'AccountingMapping', 'Creando cuentas contables...', data.accountingMappings, atRooftop),
        () => createSection('paymentProviders', 'PaymentProvider', 'Instalando medios de pago...', data.paymentProviders, provider => provider),
        () => createSection('staff', 'Role', 'Creando roles del personal...', data.staff, role => role),
      ], completeOnboarding)

      setProgress('¡Configuración lista!')
      setStep('done')
    } catch (error) {
      const message = errorMessage(error)
      setError(message)
      console.error('Error during onboarding:', message)
    } finally {
      running.current = false
      setIsLoading(false)
    }
  }

  return { runOnboarding }
}
