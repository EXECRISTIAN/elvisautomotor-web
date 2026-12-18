// Integraciones del sitio público. Cada una se monta por separado, aislada en su propio
// ModuleBoundary: si una falla o está apagada, las demás y la página siguen funcionando.
import { Analytics } from './Analytics'
import { Assistant } from './Assistant'
import { Captcha } from './Captcha'
import { ChatWidget } from './ChatWidget'
import { CustomHead } from './CustomHead'
import { ModuleBoundary } from './ModuleBoundary'
import { analyticsIds, assistantPublicConfig, captchaPublicConfig, chatWidgetConfig, customHeadHtml, needsCookieConsent } from './config'
import './integrations.css'

export function SiteIntegrations() {
  const ids = analyticsIds()
  const captcha = captchaPublicConfig()
  const chat = chatWidgetConfig()
  const head = customHeadHtml()
  const assistant = assistantPublicConfig()
  return (
    <>
      {head && <ModuleBoundary name="customScripts"><CustomHead html={head} /></ModuleBoundary>}
      {ids && <ModuleBoundary name="analytics"><Analytics ids={ids} askConsent={needsCookieConsent()} /></ModuleBoundary>}
      {captcha && <ModuleBoundary name="captcha"><Captcha provider={captcha.provider} siteKey={captcha.siteKey} /></ModuleBoundary>}
      {chat && <ModuleBoundary name="chatWidget"><ChatWidget provider={chat.provider} id={chat.id} /></ModuleBoundary>}
      {assistant && <ModuleBoundary name="aiAssistant"><Assistant name={assistant.name} greeting={assistant.greeting} /></ModuleBoundary>}
    </>
  )
}
