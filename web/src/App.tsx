import { exampleById } from './model/examples'
import { useRoute } from './lib/useRoute'
import { parseAgent } from './runState'
import { TopBar } from './components/TopBar'
import { RunPage } from './pages/RunPage'
import { AboutPage } from './pages/AboutPage'

// the app shell: switches pages, defaulting unknown paths to the run page
function App() {
  const { route, navigate } = useRoute()

  const page = route.path === '/about' ? 'about' : 'run'
  // the bar's summary is the picked preset, not a recomputed trace
  const example = page === 'run' ? exampleById(route.params.ex) : undefined
  // the focused agent, so the bar drops ω* under the perspective lens
  const focus = example ? parseAgent(route.params.agent, example.model.partitions.length) : null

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
      <TopBar model={example?.model} safety={example?.safety} focus={focus} page={page} />

      {page === 'about' ? (
        <AboutPage />
      ) : (
        <RunPage params={route.params} navigate={navigate} />
      )}
    </main>
  )
}

export default App
