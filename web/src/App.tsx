import { useRoute } from './lib/useRoute'
import { RunPage } from './pages/RunPage'
import { AboutPage } from './pages/AboutPage'

// the app shell: switches pages, defaulting unknown paths to the run page
function App() {
  const { route, navigate } = useRoute()

  return (
    <main
      style={{
        fontFamily: 'ui-monospace, monospace',
        display: 'flex',
        flexDirection: 'column',
        height: '100dvh',
        overflow: 'hidden',
      }}
    >
      {route.path === '/about' ? (
        <AboutPage />
      ) : (
        <RunPage params={route.params} navigate={navigate} />
      )}
    </main>
  )
}

export default App
