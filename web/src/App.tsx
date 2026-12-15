import { exampleById } from './examples'
import { useRoute } from './useRoute'
import { TopBar } from './components/TopBar'
import { RunPage } from './pages/RunPage'
import { AboutPage } from './pages/AboutPage'

// the app shell: switches pages, defaulting unknown paths to the run page
function App() {
  const { route, navigate } = useRoute()

  const page = route.path === '/about' ? 'about' : 'run'
  // the bar's summary is the picked preset, not a recomputed trace
  const model = page === 'run' ? exampleById(route.params.ex).model : undefined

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
      <TopBar model={model} page={page} />

      {page === 'about' ? (
        <AboutPage />
      ) : (
        <RunPage params={route.params} navigate={navigate} />
      )}
    </main>
  )
}

export default App
