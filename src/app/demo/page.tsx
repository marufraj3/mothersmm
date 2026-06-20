/**
 * Demo page — shows the chatbot widget in action.
 * This page is reachable only on the dev sandbox; in production
 * users embed widget.js on their own site.
 */
import Script from 'next/script';

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
        <h1
          className="text-5xl font-bold mb-4"
          style={{ background: 'linear-gradient(135deg, #6c5ce7 0%, #a8d8ff 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}
        >
          MotherSMM AI Assistant
        </h1>
        <p className="text-lg text-slate-400 max-w-2xl mb-8">
          Look at the bottom-right corner — that's the chatbot widget. Click it to start chatting. Try the suggestion chips!
        </p>
        <div className="flex flex-wrap gap-2 justify-center mb-12">
          {['🤖 Powered by Gemini', '⚡ Real-time API', '🌍 25+ languages', '🎨 Customizable'].map((b) => (
            <span key={b} className="px-4 py-1.5 rounded-full text-sm border" style={{ background: 'rgba(108,92,231,0.15)', color: '#a8d8ff', borderColor: 'rgba(108,92,231,0.3)' }}>
              {b}
            </span>
          ))}
        </div>
        <div className="text-sm text-slate-500 max-w-2xl">
          <p>Embed on any website:</p>
          <code className="block mt-2 p-3 rounded bg-slate-950 text-slate-300 text-left overflow-x-auto">
            &lt;script src=&quot;/chatbot/widget.js&quot; data-key=&quot;mothersmm2026&quot; async&gt;&lt;/script&gt;
          </code>
        </div>
        <div className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl text-left">
          <div className="p-5 rounded-xl bg-slate-800/50 border border-slate-700">
            <div className="text-2xl mb-2">📦</div>
            <h3 className="font-semibold mb-1">Orders &amp; Status</h3>
            <p className="text-sm text-slate-400">Ask &quot;order #255 status&quot; or &quot;my recent pending orders&quot;</p>
          </div>
          <div className="p-5 rounded-xl bg-slate-800/50 border border-slate-700">
            <div className="text-2xl mb-2">💰</div>
            <h3 className="font-semibold mb-1">Pricing</h3>
            <p className="text-sm text-slate-400">Ask &quot;best TikTok likes&quot; or &quot;how much for Instagram followers&quot;</p>
          </div>
          <div className="p-5 rounded-xl bg-slate-800/50 border border-slate-700">
            <div className="text-2xl mb-2">🎫</div>
            <h3 className="font-semibold mb-1">Tickets</h3>
            <p className="text-sm text-slate-400">Open new tickets or check existing ones — all from the chat.</p>
          </div>
        </div>
      </main>
      <Script src="/chatbot/widget.js" data-key="mothersmm2026" strategy="afterInteractive" />
    </div>
  );
}
