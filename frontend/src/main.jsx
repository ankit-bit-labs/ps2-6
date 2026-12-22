import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import App from './App.jsx';

// Design tokens first so every later stylesheet can reference the vars.
import './styles/tokens.css';
import './styles/global.css';
import './styles/pages.css';
import './styles/embedded.css';
import './styles/responsive.css';
import './components/ui/ui.css';

createRoot(document.getElementById('root')).render(<App />);
