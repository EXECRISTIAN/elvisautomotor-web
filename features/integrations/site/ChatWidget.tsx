'use client'

// Chat de terceros (Tawk.to, Crisp, Tidio). Se carga después de que la página está lista.
import Script from 'next/script'

export function ChatWidget({ provider, id }: { provider: 'tawk' | 'crisp' | 'tidio'; id: string }) {
  if (provider === 'tawk') {
    const [property, widget = 'default'] = id.split('/')
    return <Script src={`https://embed.tawk.to/${encodeURIComponent(property)}/${encodeURIComponent(widget)}`} strategy="lazyOnload" crossOrigin="anonymous" />
  }
  if (provider === 'crisp') {
    return (
      <Script id="site-crisp" strategy="lazyOnload">
        {`window.$crisp=[];window.CRISP_WEBSITE_ID=${JSON.stringify(id)};(function(){var d=document,s=d.createElement('script');s.src='https://client.crisp.chat/l.js';s.async=1;d.getElementsByTagName('head')[0].appendChild(s);})();`}
      </Script>
    )
  }
  return <Script src={`https://code.tidio.co/${encodeURIComponent(id)}.js`} strategy="lazyOnload" />
}
